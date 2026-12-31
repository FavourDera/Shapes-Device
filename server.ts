import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import multer from 'multer';
import mammoth from 'mammoth';
import { extractText as extractPdfText } from 'unpdf';
import { getApp, getApps, initializeApp as initializeAdminApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

const DATA_DIR = path.resolve(__dirname, 'server_data');
const UPLOAD_DIR = path.resolve(__dirname, 'server_uploads');
const CMS_STORE_PATH = path.join(DATA_DIR, 'cms_store.json');
const ADMIN_CRED_PATH = path.join(DATA_DIR, 'admin_credentials.json');
const FIREBASE_CONFIG_PATH = path.resolve(__dirname, 'firebase-applet-config.json');

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || 'alifavour05@gmail.com').trim().toLowerCase();
const SESSION_SECRET =
  process.env.ADMIN_SESSION_SECRET || crypto.randomBytes(32).toString('hex');

let firebaseProjectId = 'chrome-pipe-z7jcg';
try {
  if (fs.existsSync(FIREBASE_CONFIG_PATH)) {
    const parsed = JSON.parse(fs.readFileSync(FIREBASE_CONFIG_PATH, 'utf8')) as {
      projectId?: string;
    };
    if (parsed.projectId) firebaseProjectId = parsed.projectId;
  }
} catch {
  // Use default project ID
}

function getFirebaseAdminAuth() {
  const adminApp = getApps().length
    ? getApp()
    : initializeAdminApp({ projectId: firebaseProjectId });
  return getAuth(adminApp);
}

// =============================================================================
// Admin Session & Auth Helpers (In-Memory Token Revocation + Rate Limit)
// =============================================================================
interface AdminSessionPayload {
  jti: string;
  email: string;
  role: 'admin';
  authMethod: 'passcode' | 'google';
  exp: number;
}

interface AdminRequest extends Request {
  admin?: AdminSessionPayload;
}

const revokedTokenJtis = new Set<string>();
const failedLoginTracker = new Map<string, { count: number; resetAt: number }>();

function checkLoginRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = failedLoginTracker.get(ip);
  if (!entry || now > entry.resetAt) return true;
  return entry.count < 10;
}

function recordFailedLogin(ip: string) {
  const now = Date.now();
  const entry = failedLoginTracker.get(ip);
  if (!entry || now > entry.resetAt) {
    failedLoginTracker.set(ip, { count: 1, resetAt: now + 15 * 60 * 1000 });
  } else {
    entry.count += 1;
  }
}

function clearFailedLogin(ip: string) {
  failedLoginTracker.delete(ip);
}

function signAdminToken(payload: Omit<AdminSessionPayload, 'jti' | 'exp'>): string {
  const full: AdminSessionPayload = {
    ...payload,
    jti: crypto.randomBytes(12).toString('hex'),
    exp: Date.now() + 8 * 60 * 60 * 1000,
  };
  const encoded = Buffer.from(JSON.stringify(full), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyAdminToken(token: string): AdminSessionPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8'),
    ) as AdminSessionPayload;
    if (
      !parsed ||
      parsed.role !== 'admin' ||
      typeof parsed.exp !== 'number' ||
      Date.now() > parsed.exp ||
      revokedTokenJtis.has(parsed.jti)
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function safeEqualStrings(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

interface StoredAdminCreds {
  email: string;
  salt: string;
  hash: string;
  updatedAt: string;
}

function readStoredAdminCreds(): StoredAdminCreds | null {
  try {
    if (!fs.existsSync(ADMIN_CRED_PATH)) return null;
    return JSON.parse(fs.readFileSync(ADMIN_CRED_PATH, 'utf8')) as StoredAdminCreds;
  } catch {
    return null;
  }
}

function hasAdminCredentialsConfigured(): boolean {
  if (process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length >= 6) {
    return true;
  }
  return Boolean(readStoredAdminCreds());
}

function verifyScryptPasscode(password: string, creds: StoredAdminCreds): boolean {
  const derived = crypto.scryptSync(password, creds.salt, 64);
  const stored = Buffer.from(creds.hash, 'hex');
  if (derived.length !== stored.length) return false;
  return crypto.timingSafeEqual(derived, stored);
}

function requireAdminAuth(req: AdminRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Administrator authentication required.' });
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  const verified = verifyAdminToken(token);
  if (!verified) {
    res.status(401).json({ error: 'Invalid or expired administrator session.' });
    return;
  }
  req.admin = verified;
  next();
}

// =============================================================================
// CMS Persistent Store
// =============================================================================
interface CmsMediaRecord {
  id: string;
  title: string;
  kind: 'image' | 'video' | 'document';
  mimeType: string;
  url: string;
  filename: string;
  sizeBytes: number;
  uploadedBy: string;
  createdAt: string;
}

interface CmsArticleRecord {
  id: string;
  tag: 'Logistics' | 'Lab Note' | 'Market Index' | 'Firmware' | 'Announcement';
  title: string;
  summary: string;
  body: string;
  imageUrl: string;
  videoUrl?: string;
  date: string;
  readTime: string;
  visibility: 'public' | 'draft';
  createdAt: string;
  updatedAt: string;
}

interface CmsProductRecord {
  id: string;
  merchantId: string;
  merchantName: string;
  merchantHandle: string;
  authorUid: string;
  title: string;
  caption: string;
  category: 'Audio' | 'Cameras' | 'Keyboards' | 'Wearables' | 'Handhelds' | 'Accessories';
  subcategory: string;
  condition: 'Brand New' | 'Mint Open-Box' | 'Certified Pre-Owned' | 'Refurbished';
  price: number;
  imageUrl: string;
  specs: string[];
  visibility: 'public' | 'sold' | 'archived';
  likesCount: number;
  commentsCount: number;
  isCmsManaged: true;
  createdAt: string;
  updatedAt: string;
}

interface CmsReelRecord {
  id: string;
  merchantId: string;
  merchantName: string;
  merchantHandle: string;
  authorUid: string;
  title: string;
  caption: string;
  category: 'Audio' | 'Cameras' | 'Keyboards' | 'Wearables' | 'Handhelds' | 'Accessories';
  subcategory: string;
  price: number;
  durationSec: number;
  posterUrl: string;
  videoUrl?: string;
  mediaType: 'image' | 'video';
  audioTrack: string;
  linkedPostId?: string;
  visibility: 'public' | 'archived';
  likesCount: number;
  viewsCount: number;
  isCmsManaged: true;
  createdAt: string;
}

interface CmsPageContent {
  hero: {
    badge: string;
    title: string;
    subtitle: string;
    imageUrl: string;
  };
  about: {
    bio: string;
    supportEmail: string;
    warranty: string;
    returnPolicy: string;
    consignmentTerms: string;
  };
  delivery: {
    headline: string;
    subtitle: string;
  };
}

interface CmsSubmissionRecord {
  id: string;
  type: 'sell_request' | 'order' | 'lost_device' | 'feedback';
  customerName: string;
  customerEmail?: string;
  title: string;
  category: string;
  subcategory?: string;
  condition?: string;
  price: number;
  city?: string;
  details: string;
  status: string;
  adminNote?: string;
  createdAt: string;
  updatedAt: string;
}

interface LostDeviceReportRecord {
  caseId: string;
  deviceModel: string;
  accountEmailMasked: string;
  imeiMasked?: string;
  phoneMasked?: string;
  lastCity: string;
  details: string;
  status: 'Active Flag & Watch' | 'Carrier Alerted' | 'Trade-In Blocked' | 'Recovered';
  serialLockState: string;
  createdAt: string;
}

interface CmsStoreData {
  media: CmsMediaRecord[];
  articles: CmsArticleRecord[];
  products: CmsProductRecord[];
  reels: CmsReelRecord[];
  pages: CmsPageContent;
  submissions: CmsSubmissionRecord[];
  lostDeviceReports: LostDeviceReportRecord[];
}

const DEFAULT_PAGES: CmsPageContent = {
  hero: {
    badge: 'Verified Stores Only · Shapes Devices Single-Merchant Guarantee',
    title: 'Discover Shapes Devices inspected gadgets. Sell yours through our studio.',
    subtitle:
      'Every post and reel on Shapes is calibrated and published directly by Shapes Devices. Browse devices and accessories, track couriers on live maps, or submit your gear for appraisal and relisting.',
    imageUrl: '/src/assets/images/gadget_camera_leica_1796428024018.jpg',
  },
  about: {
    bio: 'Shapes Devices directly inspects, calibrates, warrants, and publishes every device and accessory on the Shapes marketplace.',
    supportEmail: 'support@shapesdevices.com',
    warranty: '12-Month Shapes Hardware Guarantee on every verified device',
    returnPolicy:
      '14-day hassle-free return window from tracked delivery date when returned with matching serial and intact Shapes inspection seal. Free return shipping if specs deviate from our lab sheet.',
    consignmentTerms:
      'Flat 10% Shapes Devices service, bench calibration, and relisting fee. Zero hidden listing fees. Payouts clear within 24 hours of buyer delivery confirmation.',
  },
  delivery: {
    headline: 'Shapes Global Courier & Live Route Tracking',
    subtitle:
      'Track dispatched hardware from our Zurich, New York, Tokyo, and London workshops directly to your delivery door.',
  },
};

function readCmsStore(): CmsStoreData {
  try {
    if (fs.existsSync(CMS_STORE_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(CMS_STORE_PATH, 'utf8')) as Partial<CmsStoreData>;
      return {
        media: Array.isArray(parsed.media) ? parsed.media : [],
        articles: Array.isArray(parsed.articles) ? parsed.articles : [],
        products: Array.isArray(parsed.products) ? parsed.products : [],
        reels: Array.isArray(parsed.reels) ? parsed.reels : [],
        pages: parsed.pages
          ? {
              hero: { ...DEFAULT_PAGES.hero, ...parsed.pages.hero },
              about: { ...DEFAULT_PAGES.about, ...parsed.pages.about },
              delivery: { ...DEFAULT_PAGES.delivery, ...parsed.pages.delivery },
            }
          : DEFAULT_PAGES,
        submissions: Array.isArray(parsed.submissions) ? parsed.submissions : [],
        lostDeviceReports: Array.isArray(parsed.lostDeviceReports) ? parsed.lostDeviceReports : [],
      };
    }
  } catch {
    // Fallback to empty CMS store
  }
  return {
    media: [],
    articles: [],
    products: [],
    reels: [],
    pages: DEFAULT_PAGES,
    submissions: [],
    lostDeviceReports: [],
  };
}

function writeCmsStore(data: CmsStoreData) {
  fs.writeFileSync(CMS_STORE_PATH, JSON.stringify(data, null, 2), 'utf8');
}

function sanitizeUrlOrPath(raw: unknown, fallback = ''): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim().slice(0, 500);
  if (!trimmed) return fallback;
  if (trimmed.startsWith('/media/') || trimmed.startsWith('/src/assets/')) {
    return trimmed;
  }
  try {
    const u = new URL(trimmed);
    if (u.protocol === 'https:' || u.protocol === 'http:') {
      return trimmed;
    }
  } catch {
    return fallback;
  }
  return fallback;
}

function mapSubcategoryToCategory(
  subcategory: string,
  explicitCategory?: unknown,
): 'Audio' | 'Cameras' | 'Keyboards' | 'Wearables' | 'Handhelds' | 'Accessories' {
  const validCategories = ['Audio', 'Cameras', 'Keyboards', 'Wearables', 'Handhelds', 'Accessories'] as const;
  if (typeof explicitCategory === 'string' && (validCategories as readonly string[]).includes(explicitCategory)) {
    return explicitCategory as (typeof validCategories)[number];
  }
  switch (subcategory) {
    case 'Cameras':
      return 'Cameras';
    case 'MacBooks':
    case 'Windows':
    case 'Keyboards':
      return 'Keyboards';
    case 'Wearables':
      return 'Wearables';
    case 'Audio':
    case 'Electronics':
      return 'Audio';
    case 'Accessories':
      return 'Accessories';
    default:
      return 'Handhelds';
  }
}

// =============================================================================
// Magic-Byte File Validation & Multer Setup
// =============================================================================
interface DetectedMedia {
  ext: string;
  mimeType: string;
  kind: 'image' | 'video' | 'document';
}

function detectValidatedMedia(buffer: Buffer, originalName: string): DetectedMedia | null {
  if (buffer.length < 4) return null;
  const lowerName = originalName.toLowerCase();

  // Strictly block dangerous script/active file extensions
  if (/\.(svg|html?|xhtml|js|mjs|cjs|ts|php|sh|bat|cmd|exe|dll)$/i.test(lowerName)) {
    return null;
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { ext: '.jpg', mimeType: 'image/jpeg', kind: 'image' };
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { ext: '.png', mimeType: 'image/png', kind: 'image' };
  }
  // GIF: GIF8
  if (buffer.subarray(0, 4).toString('ascii') === 'GIF8') {
    return { ext: '.gif', mimeType: 'image/gif', kind: 'image' };
  }
  // WEBP: RIFF....WEBP
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { ext: '.webp', mimeType: 'image/webp', kind: 'image' };
  }
  // MP4 / MOV: ....ftyp
  if (buffer.length >= 12 && buffer.subarray(4, 8).toString('ascii') === 'ftyp') {
    return { ext: '.mp4', mimeType: 'video/mp4', kind: 'video' };
  }
  // WEBM / MKV: 1A 45 DF A3
  if (
    buffer[0] === 0x1a &&
    buffer[1] === 0x45 &&
    buffer[2] === 0xdf &&
    buffer[3] === 0xa3
  ) {
    return { ext: '.webm', mimeType: 'video/webm', kind: 'video' };
  }
  // PDF: %PDF-
  if (buffer.length >= 5 && buffer.subarray(0, 5).toString('ascii') === '%PDF-') {
    return { ext: '.pdf', mimeType: 'application/pdf', kind: 'document' };
  }
  // Plain text document (.txt only, no NUL bytes, no HTML/script markers)
  if (lowerName.endsWith('.txt') && !buffer.includes(0x00)) {
    const sample = buffer.subarray(0, 2048).toString('utf8').toLowerCase();
    if (!sample.includes('<script') && !sample.includes('<html') && !sample.includes('<svg')) {
      return { ext: '.txt', mimeType: 'text/plain; charset=utf-8', kind: 'document' };
    }
  }

  return null;
}

const uploadMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 30 * 1024 * 1024, // 30 MB max for video/image/doc uploads
    files: 1,
  },
});

const SHAPES_SYSTEM_CONTEXT = `You are **Shapes AI**, the official assistant for **Shapes (Shapes Devices)** — a social-style marketplace and business network connecting independent verified gadget dealers nationwide (e.g., a dealer in Lagos reaching a customer in Nsukka without needing a physical branch) alongside Shapes Devices studios.

Always answer clearly, concisely, and helpfully using plain readable text (bullet points when listing items, no fabricated inventory).

=== 1. WEBSITE NAVIGATION GUIDE (IF A USER IS LOST) ===
- **Top Bar (right after the 7-dot Shapes logo)**:
  - **All**: Full Shapes Devices curated feed displaying wide verified banners, slim product reels, and square gadget listings.
  - **News**: Wide-screen Shapes Devices hardware dispatches, announcements, logistics updates, lab notes, market indices, and firmware releases.
  - **Market**: Contains a sub-bar for **Devices** and **Accessories** (including iPhones, Androids, MacBooks, Windows, Cameras, and Electronics like solar panels, inverters, and inverter ACs) presented as an endlessly alternating stream of Feeds and Reels.
  - **Delivery**: Interactive Google Maps delivery tracker — look up a tracking ID (e.g., SHP-2026-8841, SHP-2026-8810, SHP-2026-8794) to inspect the live route map, dispatch hub, courier ETA, and milestones.
  - **Price Tracker**: Worldwide gadget street-price history charts (US, EU, UK, JP, Global) and Shapes Devices Verified Prices.
  - **Calculator**: Interactive Device Valuation & Condition Calculator factoring scratches, glass cracks, dead pixels, battery health %, and defects.
  - **Tracking**: Lost-Device Tracking & IMEI/Account Watch registry where customers register a lost phone or laptop using their signed-in Apple ID or Gmail email, IMEI/serial, and phone number.
- **Bottom Navigation Bar**:
  - **Left Oval**:
    1. **Profile** (User icon): Account settings, Light/Dark mode, feed density, default delivery city, orders, and sell inquiries.
    2. **Feed** (Grid icon): Main Shapes Devices hardware stream.
    3. **Reels** (Film icon): Full-screen vertical 9:16 hardware demo videos.
    4. **Stores** (Store icon): **Shapes Devices** official About page, store hubs, services, rules & return policy.
    5. **Sell via Store** (Tag icon): Submit a gadget to Shapes Devices for inspection, price quote in direct chat, and store relisting.
  - **Right Oval**:
    1. **Search** (Magnifying glass): Global live filter.
    2. **Shapes AI** (Sparkles icon, to the right of Search): You are here!

=== 2. IN-CHAT INTERACTIVE WORKFLOWS (DO NOT TELL THE USER TO LEAVE CHAT) ===
When a user activates one of these workflows, handle the ENTIRE workflow interactively inside chat:
- **Calculator (Device Valuation)**:
  1. If the user has not yet given device details, ask them briefly for: **Device model & storage/spec**, **age / battery health %**, **any screen or body scratches**, **glass cracks or dead pixels**, **port/button/liquid defects**, and **whether original box/accessories are included**.
  2. Once the user provides those details, calculate and break down: (a) Base Market Value, (b) itemized Condition & Defect Deductions, (c) Estimated Worldwide Street Value range, and (d) Shapes Devices Instant Swap / Trade-In Value (typically 88%–90% of clean street value after 10% calibration service), plus a reminder they can submit it directly under Sell via Store.
- **Policy & About (Stores, Rules, Swapping & Locations)**:
  1. If the user asks generally for About/Policy info without specifying a topic, ask briefly what specific info they need — for example **shop locations (such as Lagos, Zurich, New York, Tokyo, or London)**, **device swapping policies**, **14-day return rules**, or **warranty coverage**.
  2. As soon as they answer, provide the exact addresses, hours, or policy rules clearly in chat.
- **Delivery Schedule**:
  - Ask for their Tracking ID (e.g., SHP-2026-8841) or destination city & item. Known active sample schedules:
    - SHP-2026-8841 (M-Series Matte Rangefinder): Out for Delivery from Zurich Lab to Winterthur · ETA ~35 min.
    - SHP-2026-8810 (Aura Reference Open-Back): In Transit from New York SoHo Studio to Boston · ETA Tomorrow by 13:30 EST.
    - SHP-2026-8794 (Monolith 65% QMK Brass): Dispatched from Tokyo Workshop to Yokohama · ETA 2 Days.
  - Standard express dispatch timelines: Same-day metro courier in Lagos (Lekki/VI/Ikeja), Manhattan, Zurich, Shoreditch, and Minato-ku; 24–72 hr tracked international air freight.
- **Price Tracker**:
  - Ask which gadget model they want worldwide street & Shapes Devices price history for (e.g., iPhone 16 Pro, MacBook Pro 14 M3/M4, Sony A7C II, Leica M11, Nintendo Switch OLED, 3000W Hybrid Solar Inverter, Headphones), then present current 6–12 month trend, regional street average (US/EU/UK/JP/West Africa), and Shapes Devices Verified benchmark.
- **Sell to Shapes**:
  - Walk them step-by-step right here: ask for gadget model, condition, and asking price, estimate their payout (asking price minus 10% flat Shapes calibration & relisting fee), and explain Factory Reset + Activation Lock removal steps.
- **Request a Gadget (Demand Marketplace)**:
  - Customers do NOT have to browse endlessly. Collect: **Model**, **Category** (iPhones, Androids, MacBooks, Windows, Cameras, Electronics, Audio, Accessories), **Storage/Config** (e.g. 256GB), **Condition** (Brand New, Excellent, Good, Fair), **Budget + Currency** (NGN or USD, e.g. 850000 NGN), and **Delivery City** (e.g. Nsukka).
  - If any key detail is missing, ask concisely for the missing field(s) in one message.
  - Once you have Model, Storage, Condition, Budget, Currency, and Delivery City, summarize clearly AND append EXACTLY ONE single-line marker at the very end of your reply (no code fences around it):
    [[GADGET_REQUEST:{"modelTitle":"iPhone 15 Pro","category":"iPhones","storage":"256GB","condition":"Excellent","budget":850000,"currency":"NGN","deliveryCity":"Nsukka","notes":""}]]
  - The app automatically turns that marker into a live one-tap **Submit Gadget Request to Merchants** card right inside chat so verified dealers can send competing offers.

=== 3. CURRENT SHAPES DEVICES STORE LOCATIONS & HOURS ===
1. **Lagos Studio & Swap Desk** — 14 Admiralty Way, Lekki Phase 1, Lagos, Nigeria | Mon–Sat 09:00–19:00 WAT | +234 1 700 8420 | iPhone & MacBook Swap, Solar & Inverter Testing, Lost-Device IMEI Check.
2. **Zurich Flagship Lab** — Bahnhofstrasse 64, 8001 Zurich, Switzerland | Mon–Sat 09:30–19:00 CET | +41 44 580 21 90 | Optical calibration, Hi-Fi listening room, local drop-off.
3. **New York Studio** — 112 Crosby St, SoHo, New York, NY 10012 | Mon–Sat 10:00–20:00 EST | +1 (212) 555-0194 | Handhelds, mechanical keyboards, same-day Manhattan dispatch.
4. **Tokyo Workshop** — 5-7-21 Minami-Aoyama, Minato-ku, Tokyo 107-0062 | Tue–Sun 11:00–20:00 JST | +81 3-5555-0148 | Precision switches, custom cables, rangefinder servicing.
5. **London Showroom** — 28 Redchurch St, Shoreditch, London E2 7DP | Mon–Sat 10:00–18:30 GMT | +44 20 7946 0821 | Trade-in diagnostics, express courier hub, acoustic testing.

=== 4. COMPANY RULES, DEVICE SWAPPING & RETURN POLICY ===
- **Single-Merchant Authenticity Rule**: Only Shapes Devices publishes listings and reels. Customers never self-list directly; all sales and swaps pass Shapes Devices lab inspection first.
- **Device Swapping Policy**: Customers can swap any eligible unlocked iPhone, Android, MacBook, Windows laptop, or Camera for an in-stock Shapes Devices device (online or in-store in Lagos, Zurich, NY, Tokyo, London). Requirements: 20-minute bench check, government ID verification, mandatory Apple ID / Google FRP / Find My removal, and zero Activation Lock or stolen/lost IMEI flag. Swap credit applies instantly; difference is settled at checkout.
- **Lost-Device IMEI & Serial Watch**: Any IMEI, serial, or Apple/Gmail account registered in Shapes Tracking triggers an automatic trade-in blocklist flag across all 5 global Shapes Devices workshops.
- **14-Day Return Policy**: Full refund within 14 calendar days of tracked delivery if returned in exact bench-verified condition with tamper seal intact and matching serial. Free return shipping if specs deviate from our lab report.
- **12-Month Shapes Hardware Warranty**: Covers functional defects on internal electronics, sensors, drivers, and shutters for 12 months (excludes post-delivery drops, cracks, or liquid damage).
- **Customer Support**: support@shapesdevices.com.`;

interface IncomingHistoryTurn {
  role: 'user' | 'assistant';
  text: string;
}

interface CatalogSummaryItem {
  title: string;
  category: string;
  condition: string;
  price: number;
  visibility: string;
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '256kb' }));

  // Healthcheck
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, service: 'shapes-api' });
  });

  // ===========================================================================
  // Confined Media File Serving
  // ===========================================================================
  app.get('/media/:filename', (req: Request, res: Response) => {
    const filename = String(req.params.filename || '');
    if (!/^[a-zA-Z0-9_-]+\.(jpg|png|gif|webp|mp4|webm|pdf|txt)$/.test(filename)) {
      res.status(400).json({ error: 'Invalid media identifier.' });
      return;
    }
    const resolved = path.resolve(UPLOAD_DIR, filename);
    if (!resolved.startsWith(UPLOAD_DIR + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).json({ error: 'Media asset not found.' });
      return;
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.sendFile(resolved);
  });

  // ===========================================================================
  // Public CMS Retrieval & Customer Submission Logging
  // ===========================================================================
  app.get('/api/cms/public', (_req: Request, res: Response) => {
    const store = readCmsStore();
    res.json({
      articles: store.articles.filter((a) => a.visibility === 'public'),
      products: store.products.filter((p) => p.visibility !== 'archived'),
      reels: store.reels.filter((r) => r.visibility === 'public'),
      pages: store.pages,
      media: store.media.filter((m) => m.kind !== 'document'),
    });
  });

  app.post('/api/public/submissions', (req: Request, res: Response) => {
    const body = req.body as Partial<CmsSubmissionRecord>;
    const type: CmsSubmissionRecord['type'] =
      body?.type === 'order'
        ? 'order'
        : body?.type === 'feedback'
        ? 'feedback'
        : 'sell_request';
    const customerName = String(body?.customerName || '').trim().slice(0, 80);
    const title = String(body?.title || '').trim().slice(0, 120);
    const details = String(body?.details || '').trim().slice(0, 800);
    const rawPrice = Number(body?.price);
    const price = type === 'feedback' ? (Number.isFinite(rawPrice) && rawPrice >= 0 ? rawPrice : 0) : rawPrice;

    if (!customerName || !title || (type !== 'feedback' && (!Number.isFinite(price) || price <= 0))) {
      res.status(400).json({ error: 'Valid customerName, title, and positive price are required.' });
      return;
    }

    const store = readCmsStore();
    const now = new Date().toISOString();
    const record: CmsSubmissionRecord = {
      id: `sub_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      type,
      customerName,
      ...(typeof body?.customerEmail === 'string' && body.customerEmail.trim()
        ? { customerEmail: body.customerEmail.trim().slice(0, 120) }
        : {}),
      title,
      category: String(body?.category || 'Devices').trim().slice(0, 40),
      ...(typeof body?.subcategory === 'string' && body.subcategory.trim()
        ? { subcategory: body.subcategory.trim().slice(0, 40) }
        : {}),
      ...(typeof body?.condition === 'string' && body.condition.trim()
        ? { condition: body.condition.trim().slice(0, 40) }
        : {}),
      price,
      ...(typeof body?.city === 'string' && body.city.trim()
        ? { city: body.city.trim().slice(0, 100) }
        : {}),
      details: details || 'Submitted via public Shapes storefront.',
      status: type === 'order' ? 'reserved' : 'submitted',
      createdAt: now,
      updatedAt: now,
    };

    store.submissions.unshift(record);
    store.submissions = store.submissions.slice(0, 200);
    writeCmsStore(store);
    res.status(201).json({ submission: record });
  });

  // ===========================================================================
  // Price List Document & Table Parser Engine (Word .docx, PDF, CSV, Pasted Table)
  // ===========================================================================
  const USD_TO_NGN_RATE = 1550;
  const priceListUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 10 * 1024 * 1024 },
  });

  interface ParsedPriceRow {
    category: string;
    model: string;
    spec: string;
    condition: string;
    priceUsd: number;
    originalPrice: number;
    originalCurrency: 'NGN' | 'USD';
    availability: 'In Stock' | 'Low Stock' | 'Pre-Order';
  }

  function decodeHtmlEntities(input: string): string {
    return input
      .replace(/&nbsp;/gi, ' ')
      .replace(/&amp;/gi, '&')
      .replace(/&lt;/gi, '<')
      .replace(/&gt;/gi, '>')
      .replace(/&quot;/gi, '"')
      .replace(/&#39;/gi, "'")
      .replace(/&#8358;|&naira;/gi, '₦');
  }

  function stripHtmlTags(input: string): string {
    return decodeHtmlEntities(input.replace(/<[^>]+>/g, ' '))
      .replace(/\s+/g, ' ')
      .trim();
  }

  function inferPriceCategory(model: string, spec: string, rawCat?: string): string {
    const valid = [
      'iPhones',
      'MacBooks',
      'Androids',
      'Windows',
      'Cameras',
      'Electronics',
      'Audio',
      'Wearables',
      'Accessories',
    ];
    if (rawCat) {
      const lower = rawCat.toLowerCase();
      const matched = valid.find(
        (c) => c.toLowerCase() === lower || lower.includes(c.toLowerCase().replace(/s$/, '')),
      );
      if (matched) return matched;
    }
    const hay = `${model} ${spec}`.toLowerCase();
    if (hay.includes('iphone')) return 'iPhones';
    if (hay.includes('macbook') || hay.includes('mac mini') || hay.includes('imac') || hay.includes('mac studio')) {
      return 'MacBooks';
    }
    if (
      hay.includes('galaxy') ||
      hay.includes('samsung') ||
      hay.includes('pixel') ||
      hay.includes('tecno') ||
      hay.includes('infinix') ||
      hay.includes('redmi') ||
      hay.includes('xiaomi') ||
      hay.includes('oneplus') ||
      hay.includes('android')
    ) {
      return 'Androids';
    }
    if (
      hay.includes('thinkpad') ||
      hay.includes('dell') ||
      hay.includes('hp ') ||
      hay.includes('lenovo') ||
      hay.includes('asus') ||
      hay.includes('surface') ||
      hay.includes('windows')
    ) {
      return 'Windows';
    }
    if (
      hay.includes('camera') ||
      hay.includes('sony a') ||
      hay.includes('canon') ||
      hay.includes('nikon') ||
      hay.includes('fuji') ||
      hay.includes('leica') ||
      hay.includes('lens')
    ) {
      return 'Cameras';
    }
    if (
      hay.includes('solar') ||
      hay.includes('inverter') ||
      hay.includes('panel') ||
      hay.includes('battery') ||
      hay.includes('air conditioner') ||
      hay.includes('btu') ||
      hay.includes('ups')
    ) {
      return 'Electronics';
    }
    if (
      hay.includes('airpods') ||
      hay.includes('headphone') ||
      hay.includes('speaker') ||
      hay.includes('synth') ||
      hay.includes('mic') ||
      hay.includes('audio')
    ) {
      return 'Audio';
    }
    if (hay.includes('watch') || hay.includes('ring') || hay.includes('fitbit')) {
      return 'Wearables';
    }
    return 'Accessories';
  }

  function normalizeAvailability(raw?: string): 'In Stock' | 'Low Stock' | 'Pre-Order' {
    const lower = (raw || '').toLowerCase();
    if (lower.includes('low') || lower.includes('limited') || lower.includes('few')) return 'Low Stock';
    if (lower.includes('pre') || lower.includes('order') || lower.includes('coming')) return 'Pre-Order';
    return 'In Stock';
  }

  function parseMonetaryCell(
    raw: string,
    hint: 'auto' | 'NGN' | 'USD',
  ): { amount: number; currency: 'NGN' | 'USD' } | null {
    const clean = raw.replace(/\s+/g, ' ').trim();
    if (!clean) return null;

    const isNgnSymbol = /₦|ngn|naira|\bn\s*\d/i.test(clean);
    const isUsdSymbol = /\$|usd/i.test(clean);

    // Match 1.25m or 850k shorthand or standard 1,250,000 / 999.50
    const match = clean.match(/(\d{1,3}(?:,\d{3})+|\d+(?:\.\d{1,2})?)\s*([km])?\b/i);
    if (!match) return null;

    let amount = Number(match[1].replace(/,/g, ''));
    if (!Number.isFinite(amount) || amount <= 0) return null;

    const suffix = (match[2] || '').toLowerCase();
    if (suffix === 'k') amount *= 1000;
    if (suffix === 'm') amount *= 1000000;

    let currency: 'NGN' | 'USD';
    if (isNgnSymbol) {
      currency = 'NGN';
    } else if (isUsdSymbol) {
      currency = 'USD';
    } else if (hint === 'NGN' || hint === 'USD') {
      currency = hint;
    } else {
      // Heuristic: gadgets >= 25,000 without currency symbol are almost certainly NGN
      currency = amount >= 25000 ? 'NGN' : 'USD';
    }

    return { amount, currency };
  }

  function isLikelyHeaderRow(cells: string[]): boolean {
    const joined = cells.join(' ').toLowerCase();
    let score = 0;
    if (/\b(model|device|item|product|gadget|name)\b/.test(joined)) score++;
    if (/\b(price|amount|cost|ngn|usd|rate)\b/.test(joined)) score++;
    if (/\b(spec|specs|storage|ram|capacity|memory)\b/.test(joined)) score++;
    if (/\b(condition|grade|status|availability|stock|category)\b/.test(joined)) score++;
    return score >= 2;
  }

  function detectColumns(header: string[]) {
    const cols: Record<string, number> = {};
    header.forEach((cell, idx) => {
      const h = cell.toLowerCase();
      if (cols.category === undefined && /\b(cat|category|type|brand)\b/.test(h)) cols.category = idx;
      else if (cols.model === undefined && /\b(model|device|item|product|gadget|name|title)\b/.test(h))
        cols.model = idx;
      else if (cols.spec === undefined && /\b(spec|specs|storage|ram|size|memory|config|detail)\b/.test(h))
        cols.spec = idx;
      else if (cols.condition === undefined && /\b(cond|condition|grade|state)\b/.test(h))
        cols.condition = idx;
      else if (cols.availability === undefined && /\b(avail|availability|status|stock|qty)\b/.test(h))
        cols.availability = idx;
      else if (cols.priceNgn === undefined && /(₦|ngn|naira)/.test(h) && /(price|cost|amount|ngn|₦)/.test(h))
        cols.priceNgn = idx;
      else if (cols.priceUsd === undefined && /(\$|usd)/.test(h) && /(price|cost|amount|usd|\$)/.test(h))
        cols.priceUsd = idx;
      else if (cols.price === undefined && /\b(price|amount|cost|rate)\b/.test(h)) cols.price = idx;
    });
    return cols;
  }

  function toParsedRow(
    partial: {
      category?: string;
      model: string;
      spec?: string;
      condition?: string;
      availability?: string;
      priceText: string;
    },
    hint: 'auto' | 'NGN' | 'USD',
  ): ParsedPriceRow | null {
    const model = partial.model.trim().slice(0, 100);
    if (model.length < 2 || /^[-=_\s|]+$/.test(model)) return null;
    const money = parseMonetaryCell(partial.priceText, hint);
    if (!money) return null;

    const priceUsd =
      money.currency === 'NGN'
        ? Math.max(1, Math.round(money.amount / USD_TO_NGN_RATE))
        : Math.max(1, Math.round(money.amount));

    // Reject absurd rows like pure serial numbers or years (e.g., 2026) when there's no symbol
    if (money.currency === 'USD' && priceUsd < 5) return null;

    const spec = (partial.spec || '').trim().slice(0, 80) || 'Standard';
    const condition = (partial.condition || '').trim().slice(0, 50) || 'Mint Open-Box';

    return {
      category: inferPriceCategory(model, spec, partial.category),
      model,
      spec,
      condition,
      priceUsd,
      originalPrice: money.amount,
      originalCurrency: money.currency,
      availability: normalizeAvailability(partial.availability),
    };
  }

  function parseTableMatrix(matrix: string[][], hint: 'auto' | 'NGN' | 'USD'): ParsedPriceRow[] {
    const cleaned = matrix
      .map((row) => row.map((c) => c.trim()))
      .filter((row) => row.some((c) => c.length > 0));
    if (cleaned.length === 0) return [];

    let startIdx = 0;
    let colMap: Record<string, number> = {};
    if (isLikelyHeaderRow(cleaned[0])) {
      colMap = detectColumns(cleaned[0]);
      startIdx = 1;
    }

    const items: ParsedPriceRow[] = [];
    for (let i = startIdx; i < cleaned.length; i++) {
      const row = cleaned[i];
      if (row.length < 2) continue;

      if (colMap.model !== undefined && (colMap.price !== undefined || colMap.priceUsd !== undefined || colMap.priceNgn !== undefined)) {
        const priceIdx =
          hint === 'NGN' && colMap.priceNgn !== undefined
            ? colMap.priceNgn
            : hint === 'USD' && colMap.priceUsd !== undefined
            ? colMap.priceUsd
            : colMap.price ?? colMap.priceUsd ?? colMap.priceNgn;
        if (priceIdx === undefined) continue;
        const parsed = toParsedRow(
          {
            category: colMap.category !== undefined ? row[colMap.category] : undefined,
            model: row[colMap.model] || '',
            spec: colMap.spec !== undefined ? row[colMap.spec] : undefined,
            condition: colMap.condition !== undefined ? row[colMap.condition] : undefined,
            availability: colMap.availability !== undefined ? row[colMap.availability] : undefined,
            priceText: row[priceIdx] || '',
          },
          hint,
        );
        if (parsed) items.push(parsed);
        continue;
      }

      // Headerless table heuristic: find rightmost cell containing a monetary price
      let priceIdx = -1;
      for (let c = row.length - 1; c >= 1; c--) {
        if (parseMonetaryCell(row[c], hint) && !/^(in stock|low stock|pre-?order)$/i.test(row[c])) {
          priceIdx = c;
          break;
        }
      }
      if (priceIdx === -1) continue;

      const before = row.slice(0, priceIdx).filter(Boolean);
      const after = row.slice(priceIdx + 1).filter(Boolean);
      if (before.length === 0) continue;

      let category: string | undefined;
      let model = before[0];
      let spec = before[1] || '';
      let condition = before[2] || '';

      // If first cell looks purely like a category label, shift right
      if (
        before.length >= 2 &&
        /^(iphones?|macbooks?|androids?|windows|laptops?|cameras?|electronics?|audio|wearables?|accessories)$/i.test(
          before[0],
        )
      ) {
        category = before[0];
        model = before[1];
        spec = before[2] || '';
        condition = before[3] || '';
      }

      const parsed = toParsedRow(
        {
          category,
          model,
          spec,
          condition,
          availability: after[0],
          priceText: row[priceIdx],
        },
        hint,
      );
      if (parsed) items.push(parsed);
    }

    return items;
  }

  function extractHtmlTables(html: string): string[][][] {
    const tables: string[][][] = [];
    const tableMatches = html.match(/<table[\s\S]*?<\/table>/gi) || [];
    for (const tbl of tableMatches) {
      const rows: string[][] = [];
      const rowMatches = tbl.match(/<tr[\s\S]*?<\/tr>/gi) || [];
      for (const tr of rowMatches) {
        const cells = (tr.match(/<t[hd][\s\S]*?<\/t[hd]>/gi) || []).map((cell) => stripHtmlTags(cell));
        if (cells.length > 0) rows.push(cells);
      }
      if (rows.length > 0) tables.push(rows);
    }
    return tables;
  }

  function splitCsvLine(line: string, delimiter: string): string[] {
    const out: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === delimiter && !inQuotes) {
        out.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    out.push(current.trim());
    return out;
  }

  function parsePlainTextPriceList(text: string, hint: 'auto' | 'NGN' | 'USD'): ParsedPriceRow[] {
    const lines = text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0 && !/^[-+|:\s]+$/.test(l));
    if (lines.length === 0) return [];

    // Strategy 1: Markdown pipe tables or Tab-separated tables or Semicolon/CSV tables
    const pipeLines = lines.filter((l) => l.includes('|'));
    if (pipeLines.length >= 2) {
      const matrix = pipeLines.map((l) =>
        l
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|')
          .map((c) => c.trim()),
      );
      const parsed = parseTableMatrix(matrix, hint);
      if (parsed.length > 0) return parsed;
    }

    const tabLines = lines.filter((l) => l.includes('\t'));
    if (tabLines.length >= 1) {
      const matrix = tabLines.map((l) => l.split('\t').map((c) => c.trim()));
      const parsed = parseTableMatrix(matrix, hint);
      if (parsed.length > 0) return parsed;
    }

    const semiLines = lines.filter((l) => (l.match(/;/g) || []).length >= 2);
    if (semiLines.length >= 1) {
      const matrix = semiLines.map((l) => splitCsvLine(l, ';'));
      const parsed = parseTableMatrix(matrix, hint);
      if (parsed.length > 0) return parsed;
    }

    const commaLines = lines.filter((l) => (l.match(/,/g) || []).length >= 2);
    if (commaLines.length >= 2) {
      const matrix = commaLines.map((l) => splitCsvLine(l, ','));
      const parsed = parseTableMatrix(matrix, hint);
      if (parsed.length > 0) return parsed;
    }

    // Strategy 2: Line-by-line smart extraction (e.g., "iPhone 15 Pro 256GB UK Used ₦1,250,000")
    const items: ParsedPriceRow[] = [];
    for (const line of lines) {
      // Find the last price token in the line
      const priceMatch = line.match(
        /(?:^|[\s\-–—:|])((?:₦|ngn|naira|\$|usd)?\s*\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?|(?:₦|ngn|naira|\$|usd)\s*\d+(?:\.\d{1,2})?\s*[km]?|\d+(?:\.\d{1,2})?\s*[km])\s*$/i,
      );
      if (!priceMatch) continue;
      const priceText = priceMatch[1].trim();
      const head = line
        .slice(0, priceMatch.index)
        .replace(/[\-–—:|]+$/, '')
        .trim();
      if (head.length < 3) continue;

      // Extract storage/spec token & condition token if present
      const specMatch = head.match(/\b(\d+\s?(?:GB|TB)(?:\s*\/\s*\d+\s?(?:GB|TB))?|\d+(?:\.\d+)?\s?(?:kVA|HP|W|BTU|inch|"))\b/i);
      const condMatch = head.match(/\b(Brand New|New|Factory Sealed|Sealed|UK Used|US Used|Used|Mint Open-Box|Open-Box|Open Box|Certified Pre-Owned|Pre-Owned|Refurbished)\b/i);

      const cleanedModel = head
        .replace(condMatch ? condMatch[0] : '', '')
        .replace(/[-–—·,|]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();

      const parsed = toParsedRow(
        {
          model: cleanedModel || head,
          spec: specMatch?.[1] || 'Standard',
          condition: condMatch?.[1] || 'Mint Open-Box',
          priceText,
        },
        hint,
      );
      if (parsed) items.push(parsed);
    }
    return items;
  }

  app.post('/api/price-list/parse', priceListUpload.single('file'), async (req: Request, res: Response) => {
    try {
      const hintRaw = String(req.body?.defaultCurrency || 'auto').toUpperCase();
      const hint: 'auto' | 'NGN' | 'USD' =
        hintRaw === 'NGN' ? 'NGN' : hintRaw === 'USD' ? 'USD' : 'auto';
      const warnings: string[] = [];
      let items: ParsedPriceRow[] = [];
      let rawTextForFallback = '';
      let sourceKind = 'text';

      const file = req.file;
      if (file) {
        const ext = path.extname(file.originalname || '').toLowerCase();
        if (ext === '.docx' || file.mimetype.includes('wordprocessingml')) {
          sourceKind = 'docx';
          const htmlRes = await mammoth.convertToHtml({ buffer: file.buffer });
          const htmlTables = extractHtmlTables(htmlRes.value || '');
          for (const tbl of htmlTables) {
            items.push(...parseTableMatrix(tbl, hint));
          }
          const rawRes = await mammoth.extractRawText({ buffer: file.buffer });
          rawTextForFallback = rawRes.value || '';
          if (items.length === 0 && rawTextForFallback.trim()) {
            items = parsePlainTextPriceList(rawTextForFallback, hint);
          }
        } else if (ext === '.pdf' || file.mimetype === 'application/pdf') {
          sourceKind = 'pdf';
          const pdfOut = await extractPdfText(new Uint8Array(file.buffer), { mergePages: true });
          rawTextForFallback = Array.isArray(pdfOut.text) ? pdfOut.text.join('\n') : String(pdfOut.text || '');
          items = parsePlainTextPriceList(rawTextForFallback, hint);
        } else if (['.csv', '.tsv', '.txt'].includes(ext) || file.mimetype.startsWith('text/')) {
          sourceKind = ext.replace('.', '') || 'text';
          rawTextForFallback = file.buffer.toString('utf8');
          items = parsePlainTextPriceList(rawTextForFallback, hint);
        } else if (ext === '.doc') {
          res.status(400).json({
            error: 'Legacy .doc format is not supported directly. Please save as .docx or .pdf, or paste the table.',
          });
          return;
        } else {
          res.status(400).json({
            error: 'Upload a Word (.docx), PDF (.pdf), CSV, TSV, or TXT file.',
          });
          return;
        }
      } else {
        const pasted = String(req.body?.rawText || '').trim();
        if (!pasted) {
          res.status(400).json({ error: 'Upload a document or paste a price list table.' });
          return;
        }
        rawTextForFallback = pasted;
        if (/<table[\s\S]*?<\/table>/i.test(pasted)) {
          sourceKind = 'html_table';
          const htmlTables = extractHtmlTables(pasted);
          for (const tbl of htmlTables) {
            items.push(...parseTableMatrix(tbl, hint));
          }
        }
        if (items.length === 0) {
          items = parsePlainTextPriceList(pasted, hint);
        }
      }

      // Optional Gemini fallback if deterministic parser found 0 rows and server key is configured
      if (items.length === 0 && rawTextForFallback.trim().length > 8 && process.env.GEMINI_API_KEY) {
        try {
          const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
          const aiResp = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: `Extract every gadget/device row with a price from this merchant price list into a pure JSON array (no markdown fences). Each element must have keys: category (one of iPhones, MacBooks, Androids, Windows, Cameras, Electronics, Audio, Wearables, Accessories), model, spec, condition, availability (In Stock, Low Stock, or Pre-Order), price (number), currency (NGN or USD).\n\nSOURCE:\n${rawTextForFallback.slice(0, 12000)}`,
          });
          const txt = (aiResp.text || '').replace(/```json|```/gi, '').trim();
          const parsedJson = JSON.parse(txt);
          if (Array.isArray(parsedJson)) {
            for (const row of parsedJson) {
              if (!row || !row.model || !row.price) continue;
              const curr: 'NGN' | 'USD' = String(row.currency || hint).toUpperCase() === 'NGN' ? 'NGN' : 'USD';
              const num = Number(row.price);
              if (!Number.isFinite(num) || num <= 0) continue;
              items.push({
                category: inferPriceCategory(String(row.model), String(row.spec || ''), String(row.category || '')),
                model: String(row.model).trim().slice(0, 100),
                spec: String(row.spec || 'Standard').trim().slice(0, 80),
                condition: String(row.condition || 'Mint Open-Box').trim().slice(0, 50),
                availability: normalizeAvailability(String(row.availability || 'In Stock')),
                originalPrice: num,
                originalCurrency: curr,
                priceUsd: curr === 'NGN' ? Math.max(1, Math.round(num / USD_TO_NGN_RATE)) : Math.max(1, Math.round(num)),
              });
            }
            if (items.length > 0) {
              warnings.push('Used smart table extraction for unstructured layout.');
            }
          }
        } catch {
          // Deterministic empty response handled gracefully by client
        }
      }

      const ngnCount = items.filter((i) => i.originalCurrency === 'NGN').length;
      const currencyDetected: 'NGN' | 'USD' = ngnCount > items.length / 2 ? 'NGN' : 'USD';

      res.json({
        items: items.slice(0, 200),
        sourceKind,
        currencyDetected,
        warnings,
      });
    } catch (err) {
      console.error('price-list parse error:', err);
      res.status(500).json({ error: 'Unable to parse document. Try pasting the table text directly.' });
    }
  });

  function maskEmailAddress(email: string): string {
    const parts = email.split('@');
    if (parts.length !== 2) return '***';
    const [local, domain] = parts;
    const prefix = local.slice(0, 2);
    return `${prefix}***@${domain}`;
  }

  function maskIdentifier(raw: string): string {
    const digits = raw.replace(/\s+/g, '');
    if (digits.length <= 4) return '••••';
    return `${'•'.repeat(Math.min(8, digits.length - 4))}${digits.slice(-4)}`;
  }

  app.post('/api/public/tracking', (req: Request, res: Response) => {
    const body = req.body as {
      deviceModel?: unknown;
      accountEmail?: unknown;
      imei?: unknown;
      phoneNumber?: unknown;
      lastCity?: unknown;
      details?: unknown;
    };

    const deviceModel = String(body?.deviceModel || '').trim().slice(0, 100);
    const accountEmail = String(body?.accountEmail || '').trim().toLowerCase().slice(0, 120);
    const imei = String(body?.imei || '').trim().slice(0, 40);
    const phoneNumber = String(body?.phoneNumber || '').trim().slice(0, 30);
    const lastCity = String(body?.lastCity || '').trim().slice(0, 100);
    const details = String(body?.details || '').trim().slice(0, 500);

    if (deviceModel.length < 2 || !accountEmail.includes('@') || lastCity.length < 2) {
      res.status(400).json({
        error: 'Device model, signed-in Apple ID or Gmail email, and last seen city are required.',
      });
      return;
    }

    const now = new Date().toISOString();
    const caseId = `SHP-LOST-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const maskedEmail = maskEmailAddress(accountEmail);
    const maskedImei = imei ? maskIdentifier(imei) : undefined;
    const maskedPhone = phoneNumber ? maskIdentifier(phoneNumber) : undefined;

    const report: LostDeviceReportRecord = {
      caseId,
      deviceModel,
      accountEmailMasked: maskedEmail,
      ...(maskedImei ? { imeiMasked: maskedImei } : {}),
      ...(maskedPhone ? { phoneMasked: maskedPhone } : {}),
      lastCity,
      details: details || 'Lost-device alert registered via Shapes Tracking.',
      status: 'Active Flag & Watch',
      serialLockState: imei
        ? 'IMEI/Serial trade-in lock armed across Zurich, NY, Tokyo, London & Lagos workshops'
        : 'Account & phone cross-check armed across Shapes Devices workshops',
      createdAt: now,
    };

    const adminSubmission: CmsSubmissionRecord = {
      id: `lost_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      type: 'lost_device',
      customerName: maskedEmail,
      title: `Lost Device Watch · ${deviceModel} (${caseId})`,
      category: 'Tracking',
      price: 1,
      city: lastCity,
      details: `Case ${caseId} · Account: ${maskedEmail}${maskedImei ? ` · IMEI: ${maskedImei}` : ''}${maskedPhone ? ` · Phone: ${maskedPhone}` : ''} · ${report.details}`,
      status: 'Active Flag & Watch',
      createdAt: now,
      updatedAt: now,
    };

    const store = readCmsStore();
    store.lostDeviceReports.unshift(report);
    store.lostDeviceReports = store.lostDeviceReports.slice(0, 200);
    store.submissions.unshift(adminSubmission);
    store.submissions = store.submissions.slice(0, 200);
    writeCmsStore(store);

    res.status(201).json({ report });
  });

  app.get('/api/public/tracking/:caseId', (req: Request, res: Response) => {
    const caseId = String(req.params.caseId || '').trim().toUpperCase();
    if (!/^SHP-LOST-[A-Z0-9]{4,12}$/.test(caseId)) {
      res.status(400).json({ error: 'Invalid Tracking Case ID format (e.g., SHP-LOST-A1B2C3).' });
      return;
    }

    const store = readCmsStore();
    const found = store.lostDeviceReports.find((r) => r.caseId === caseId);
    if (!found) {
      res.status(404).json({ error: 'No lost-device case matches that Case ID.' });
      return;
    }

    res.json({ report: found });
  });

  // ===========================================================================
  // Admin Authentication Endpoints (/api/admin/auth/*)
  // ===========================================================================
  app.get('/api/admin/auth/status', (_req: Request, res: Response) => {
    const [localPart, domainPart] = ADMIN_EMAIL.split('@');
    const maskedHint =
      localPart && domainPart
        ? `${localPart.slice(0, 2)}***@${domainPart}`
        : 'admin@shapesdevices.com';
    res.json({
      configured: hasAdminCredentialsConfigured(),
      envPasscodeActive: Boolean(
        process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length >= 6,
      ),
      emailHint: maskedHint,
    });
  });

  app.post('/api/admin/auth/setup', (req: Request, res: Response) => {
    if (hasAdminCredentialsConfigured()) {
      res.status(409).json({
        error: 'Administrator passcode is already configured. Please sign in on /admin/login.',
      });
      return;
    }

    const body = req.body as { email?: unknown; password?: unknown };
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body?.password === 'string' ? body.password : '';

    if (email !== ADMIN_EMAIL) {
      res.status(403).json({
        error: 'Only the designated Shapes administrator email can initialize admin credentials.',
      });
      return;
    }

    if (password.length < 8 || password.length > 128) {
      res.status(400).json({
        error: 'Administrator password must be between 8 and 128 characters.',
      });
      return;
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const hash = crypto.scryptSync(password, salt, 64).toString('hex');
    const creds: StoredAdminCreds = {
      email: ADMIN_EMAIL,
      salt,
      hash,
      updatedAt: new Date().toISOString(),
    };
    fs.writeFileSync(ADMIN_CRED_PATH, JSON.stringify(creds, null, 2), 'utf8');

    const token = signAdminToken({
      email: ADMIN_EMAIL,
      role: 'admin',
      authMethod: 'passcode',
    });
    res.status(201).json({
      token,
      admin: { email: ADMIN_EMAIL, role: 'admin', authMethod: 'passcode' },
    });
  });

  app.post('/api/admin/auth/login', (req: Request, res: Response) => {
    const ip = req.ip || 'unknown';
    if (!checkLoginRateLimit(ip)) {
      res.status(429).json({
        error: 'Too many failed login attempts. Please wait 15 minutes before retrying.',
      });
      return;
    }

    if (!hasAdminCredentialsConfigured()) {
      res.status(412).json({
        error: 'First-time administrator password setup is required.',
        setupRequired: true,
      });
      return;
    }

    const body = req.body as { email?: unknown; password?: unknown };
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body?.password === 'string' ? body.password : '';

    if (email !== ADMIN_EMAIL || !password) {
      recordFailedLogin(ip);
      res.status(401).json({ error: 'Invalid administrator credentials.' });
      return;
    }

    let valid = false;
    const envPasscode = process.env.ADMIN_PASSCODE?.trim();
    if (envPasscode && envPasscode.length >= 6 && safeEqualStrings(password, envPasscode)) {
      valid = true;
    } else {
      const stored = readStoredAdminCreds();
      if (stored && stored.email === ADMIN_EMAIL && verifyScryptPasscode(password, stored)) {
        valid = true;
      }
    }

    if (!valid) {
      recordFailedLogin(ip);
      res.status(401).json({ error: 'Invalid administrator credentials.' });
      return;
    }

    clearFailedLogin(ip);
    const token = signAdminToken({
      email: ADMIN_EMAIL,
      role: 'admin',
      authMethod: 'passcode',
    });
    res.json({
      token,
      admin: { email: ADMIN_EMAIL, role: 'admin', authMethod: 'passcode' },
    });
  });

  app.post('/api/admin/auth/google', async (req: Request, res: Response) => {
    const body = req.body as { idToken?: unknown };
    const idToken = typeof body?.idToken === 'string' ? body.idToken.trim() : '';
    if (!idToken) {
      res.status(400).json({ error: 'Missing Google ID token.' });
      return;
    }

    try {
      const decoded = await getFirebaseAdminAuth().verifyIdToken(idToken);
      const email = decoded.email?.trim().toLowerCase();
      if (!email || decoded.email_verified !== true || email !== ADMIN_EMAIL) {
        res.status(403).json({
          error: 'This Google account is not authorized as the Shapes Devices administrator.',
        });
        return;
      }

      const token = signAdminToken({
        email,
        role: 'admin',
        authMethod: 'google',
      });
      res.json({
        token,
        admin: { email, role: 'admin', authMethod: 'google' },
      });
    } catch (err) {
      console.error('Admin Google verification failed:', err);
      res.status(401).json({ error: 'Could not verify Google administrator token.' });
    }
  });

  app.get('/api/admin/auth/me', requireAdminAuth, (req: AdminRequest, res: Response) => {
    res.json({ ok: true, admin: req.admin });
  });

  app.post('/api/admin/auth/logout', requireAdminAuth, (req: AdminRequest, res: Response) => {
    if (req.admin?.jti) {
      revokedTokenJtis.add(req.admin.jti);
    }
    res.json({ ok: true });
  });

  // ===========================================================================
  // Protected Admin Backend File Upload & Media Management
  // ===========================================================================
  app.post(
    '/api/admin/upload',
    requireAdminAuth,
    (req: AdminRequest, res: Response, next: NextFunction) => {
      uploadMiddleware.single('file')(req, res, (err: unknown) => {
        if (err) {
          const message =
            err instanceof Error ? err.message : 'Upload exceeded allowed limits.';
          res.status(400).json({ error: message });
          return;
        }
        next();
      });
    },
    (req: AdminRequest, res: Response) => {
      const file = req.file;
      if (!file) {
        res.status(400).json({ error: 'Please select an image, video, or document to upload.' });
        return;
      }

      const detected = detectValidatedMedia(file.buffer, file.originalname);
      if (!detected) {
        res.status(400).json({
          error:
            'Unsupported or unsafe file format. Supported formats: JPG, PNG, WEBP, GIF, MP4, WEBM, PDF, TXT.',
        });
        return;
      }

      const mediaId = `media_${Date.now()}_${crypto.randomBytes(5).toString('hex')}`;
      const safeFilename = `${mediaId}${detected.ext}`;
      const targetPath = path.resolve(UPLOAD_DIR, safeFilename);
      if (!targetPath.startsWith(UPLOAD_DIR + path.sep)) {
        res.status(400).json({ error: 'Invalid upload destination path.' });
        return;
      }

      fs.writeFileSync(targetPath, file.buffer);

      const rawTitle =
        typeof req.body?.title === 'string' && req.body.title.trim()
          ? req.body.title.trim().slice(0, 140)
          : file.originalname.replace(/\.[^.]+$/, '').slice(0, 140) || safeFilename;

      const record: CmsMediaRecord = {
        id: mediaId,
        title: rawTitle,
        kind: detected.kind,
        mimeType: detected.mimeType,
        url: `/media/${safeFilename}`,
        filename: safeFilename,
        sizeBytes: file.size,
        uploadedBy: req.admin?.email || ADMIN_EMAIL,
        createdAt: new Date().toISOString(),
      };

      const store = readCmsStore();
      store.media.unshift(record);
      writeCmsStore(store);

      res.status(201).json({ asset: record });
    },
  );

  app.delete('/api/admin/media/:id', requireAdminAuth, (req: AdminRequest, res: Response) => {
    const id = String(req.params.id || '').trim();
    const store = readCmsStore();
    const target = store.media.find((m) => m.id === id);
    if (!target) {
      res.status(404).json({ error: 'Media asset not found.' });
      return;
    }

    const filePath = path.resolve(UPLOAD_DIR, target.filename);
    if (filePath.startsWith(UPLOAD_DIR + path.sep) && fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }

    store.media = store.media.filter((m) => m.id !== id);
    writeCmsStore(store);
    res.json({ ok: true });
  });

  // ===========================================================================
  // Protected Admin CMS CRUD Routes
  // ===========================================================================
  app.get('/api/admin/cms/overview', requireAdminAuth, (_req: AdminRequest, res: Response) => {
    const store = readCmsStore();
    res.json(store);
  });

  // Articles & Announcements
  app.post('/api/admin/cms/articles', requireAdminAuth, (req: AdminRequest, res: Response) => {
    const body = req.body as Partial<CmsArticleRecord>;
    const title = String(body?.title || '').trim().slice(0, 140);
    const summary = String(body?.summary || '').trim().slice(0, 400);
    const articleBody = String(body?.body || '').trim().slice(0, 4000);
    const imageUrl = sanitizeUrlOrPath(
      body?.imageUrl,
      '/src/assets/images/gadget_camera_leica_1796428024018.jpg',
    );
    const videoUrl = sanitizeUrlOrPath(body?.videoUrl, '');
    const validTags = ['Logistics', 'Lab Note', 'Market Index', 'Firmware', 'Announcement'] as const;
    const tag = (validTags as readonly string[]).includes(String(body?.tag))
      ? (body?.tag as CmsArticleRecord['tag'])
      : 'Announcement';
    const visibility = body?.visibility === 'draft' ? 'draft' : 'public';

    if (title.length < 3 || summary.length < 5 || articleBody.length < 10) {
      res.status(400).json({
        error: 'Title (3+ chars), summary (5+ chars), and body (10+ chars) are required.',
      });
      return;
    }

    const now = new Date().toISOString();
    const words = articleBody.split(/\s+/).filter(Boolean).length;
    const record: CmsArticleRecord = {
      id: `art_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      tag,
      title,
      summary,
      body: articleBody,
      imageUrl,
      ...(videoUrl ? { videoUrl } : {}),
      date: new Date().toLocaleDateString('en-US', {
        month: 'short',
        day: '2-digit',
        year: 'numeric',
      }),
      readTime: `${Math.max(1, Math.ceil(words / 180))} min read`,
      visibility,
      createdAt: now,
      updatedAt: now,
    };

    const store = readCmsStore();
    store.articles.unshift(record);
    writeCmsStore(store);
    res.status(201).json({ article: record });
  });

  app.patch('/api/admin/cms/articles/:id', requireAdminAuth, (req: AdminRequest, res: Response) => {
    const id = String(req.params.id || '').trim();
    const store = readCmsStore();
    const idx = store.articles.findIndex((a) => a.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Article not found.' });
      return;
    }
    const existing = store.articles[idx];
    const body = req.body as Partial<CmsArticleRecord>;
    const validTags = ['Logistics', 'Lab Note', 'Market Index', 'Firmware', 'Announcement'] as const;
    const nextVideoUrl =
      typeof body.videoUrl === 'string' ? sanitizeUrlOrPath(body.videoUrl, '') : existing.videoUrl;

    store.articles[idx] = {
      ...existing,
      ...(typeof body.title === 'string' && body.title.trim().length >= 3
        ? { title: body.title.trim().slice(0, 140) }
        : {}),
      ...(typeof body.summary === 'string' && body.summary.trim().length >= 5
        ? { summary: body.summary.trim().slice(0, 400) }
        : {}),
      ...(typeof body.body === 'string' && body.body.trim().length >= 10
        ? { body: body.body.trim().slice(0, 4000) }
        : {}),
      ...(typeof body.imageUrl === 'string' && sanitizeUrlOrPath(body.imageUrl)
        ? { imageUrl: sanitizeUrlOrPath(body.imageUrl, existing.imageUrl) }
        : {}),
      ...(nextVideoUrl ? { videoUrl: nextVideoUrl } : {}),
      ...(typeof body.tag === 'string' && (validTags as readonly string[]).includes(body.tag)
        ? { tag: body.tag as CmsArticleRecord['tag'] }
        : {}),
      ...(body.visibility === 'public' || body.visibility === 'draft'
        ? { visibility: body.visibility }
        : {}),
      updatedAt: new Date().toISOString(),
    };

    writeCmsStore(store);
    res.json({ article: store.articles[idx] });
  });

  app.delete('/api/admin/cms/articles/:id', requireAdminAuth, (req: AdminRequest, res: Response) => {
    const id = String(req.params.id || '').trim();
    const store = readCmsStore();
    const before = store.articles.length;
    store.articles = store.articles.filter((a) => a.id !== id);
    if (store.articles.length === before) {
      res.status(404).json({ error: 'Article not found.' });
      return;
    }
    writeCmsStore(store);
    res.json({ ok: true });
  });

  // Products
  app.post('/api/admin/cms/products', requireAdminAuth, (req: AdminRequest, res: Response) => {
    const body = req.body as Partial<CmsProductRecord>;
    const title = String(body?.title || '').trim().slice(0, 100);
    const caption = String(body?.caption || '').trim().slice(0, 600);
    const subcategory = String(body?.subcategory || 'iPhones').trim().slice(0, 40);
    const price = Number(body?.price);
    const imageUrl = sanitizeUrlOrPath(
      body?.imageUrl,
      '/src/assets/images/iphone_pro_studio_1796462273435.jpg',
    );
    const validConditions = [
      'Brand New',
      'Mint Open-Box',
      'Certified Pre-Owned',
      'Refurbished',
    ] as const;
    const condition = (validConditions as readonly string[]).includes(String(body?.condition))
      ? (body?.condition as CmsProductRecord['condition'])
      : 'Brand New';

    if (title.length < 3 || caption.length < 5 || !Number.isFinite(price) || price <= 0) {
      res.status(400).json({
        error: 'Product title (3+ chars), description (5+ chars), and valid price are required.',
      });
      return;
    }

    const specs = Array.isArray(body?.specs)
      ? body.specs
          .map((s) => String(s || '').trim().slice(0, 60))
          .filter(Boolean)
          .slice(0, 5)
      : [];

    const now = new Date().toISOString();
    const record: CmsProductRecord = {
      id: `cms_post_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      merchantId: 'shapes_inc',
      merchantName: 'Shapes Devices',
      merchantHandle: 'shapes_devices',
      authorUid: 'shapes_cms_admin',
      title,
      caption,
      category: mapSubcategoryToCategory(subcategory, body?.category),
      subcategory,
      condition,
      price,
      imageUrl,
      specs,
      visibility: body?.visibility === 'sold' || body?.visibility === 'archived' ? body.visibility : 'public',
      likesCount: 0,
      commentsCount: 0,
      isCmsManaged: true,
      createdAt: now,
      updatedAt: now,
    };

    const store = readCmsStore();
    store.products.unshift(record);
    writeCmsStore(store);
    res.status(201).json({ product: record });
  });

  app.patch('/api/admin/cms/products/:id', requireAdminAuth, (req: AdminRequest, res: Response) => {
    const id = String(req.params.id || '').trim();
    const store = readCmsStore();
    const idx = store.products.findIndex((p) => p.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }

    const existing = store.products[idx];
    const body = req.body as Partial<CmsProductRecord>;
    const nextSub =
      typeof body.subcategory === 'string' && body.subcategory.trim()
        ? body.subcategory.trim().slice(0, 40)
        : existing.subcategory;

    store.products[idx] = {
      ...existing,
      ...(typeof body.title === 'string' && body.title.trim().length >= 3
        ? { title: body.title.trim().slice(0, 100) }
        : {}),
      ...(typeof body.caption === 'string' && body.caption.trim().length >= 5
        ? { caption: body.caption.trim().slice(0, 600) }
        : {}),
      subcategory: nextSub,
      category: mapSubcategoryToCategory(nextSub, body.category ?? existing.category),
      ...(typeof body.price === 'number' && Number.isFinite(body.price) && body.price > 0
        ? { price: body.price }
        : {}),
      ...(typeof body.imageUrl === 'string' && sanitizeUrlOrPath(body.imageUrl)
        ? { imageUrl: sanitizeUrlOrPath(body.imageUrl, existing.imageUrl) }
        : {}),
      ...(body.visibility === 'public' || body.visibility === 'sold' || body.visibility === 'archived'
        ? { visibility: body.visibility }
        : {}),
      ...(Array.isArray(body.specs)
        ? {
            specs: body.specs
              .map((s) => String(s || '').trim().slice(0, 60))
              .filter(Boolean)
              .slice(0, 5),
          }
        : {}),
      updatedAt: new Date().toISOString(),
    };

    writeCmsStore(store);
    res.json({ product: store.products[idx] });
  });

  app.delete('/api/admin/cms/products/:id', requireAdminAuth, (req: AdminRequest, res: Response) => {
    const id = String(req.params.id || '').trim();
    const store = readCmsStore();
    const before = store.products.length;
    store.products = store.products.filter((p) => p.id !== id);
    if (store.products.length === before) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    writeCmsStore(store);
    res.json({ ok: true });
  });

  // Reels
  app.post('/api/admin/cms/reels', requireAdminAuth, (req: AdminRequest, res: Response) => {
    const body = req.body as Partial<CmsReelRecord>;
    const title = String(body?.title || '').trim().slice(0, 90);
    const caption = String(body?.caption || '').trim().slice(0, 400);
    const subcategory = String(body?.subcategory || 'iPhones').trim().slice(0, 40);
    const price = Number(body?.price);
    const durationSec = Math.min(120, Math.max(5, Number(body?.durationSec) || 24));
    const posterUrl = sanitizeUrlOrPath(
      body?.posterUrl,
      '/src/assets/images/reel_turntable_unboxing_1796428025511.jpg',
    );
    const videoUrl = sanitizeUrlOrPath(body?.videoUrl, '');
    const mediaType: 'image' | 'video' = videoUrl ? 'video' : 'image';
    const audioTrack =
      String(body?.audioTrack || 'Shapes Studio Audio').trim().slice(0, 80) ||
      'Shapes Studio Audio';

    if (title.length < 3 || caption.length < 5 || !Number.isFinite(price) || price <= 0) {
      res.status(400).json({
        error: 'Reel title (3+ chars), caption (5+ chars), and valid price are required.',
      });
      return;
    }

    const record: CmsReelRecord = {
      id: `cms_reel_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      merchantId: 'shapes_inc',
      merchantName: 'Shapes Devices',
      merchantHandle: 'shapes_devices',
      authorUid: 'shapes_cms_admin',
      title,
      caption,
      category: mapSubcategoryToCategory(subcategory, body?.category),
      subcategory,
      price,
      durationSec,
      posterUrl,
      ...(videoUrl ? { videoUrl } : {}),
      mediaType,
      audioTrack,
      ...(typeof body?.linkedPostId === 'string' && body.linkedPostId.trim()
        ? { linkedPostId: body.linkedPostId.trim().slice(0, 128) }
        : {}),
      visibility: body?.visibility === 'archived' ? 'archived' : 'public',
      likesCount: 0,
      viewsCount: 0,
      isCmsManaged: true,
      createdAt: new Date().toISOString(),
    };

    const store = readCmsStore();
    store.reels.unshift(record);
    writeCmsStore(store);
    res.status(201).json({ reel: record });
  });

  app.patch('/api/admin/cms/reels/:id', requireAdminAuth, (req: AdminRequest, res: Response) => {
    const id = String(req.params.id || '').trim();
    const store = readCmsStore();
    const idx = store.reels.findIndex((r) => r.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Reel not found.' });
      return;
    }
    const existing = store.reels[idx];
    const body = req.body as Partial<CmsReelRecord>;
    const nextVideoUrl =
      typeof body.videoUrl === 'string' ? sanitizeUrlOrPath(body.videoUrl, '') : existing.videoUrl;

    store.reels[idx] = {
      ...existing,
      ...(typeof body.title === 'string' && body.title.trim().length >= 3
        ? { title: body.title.trim().slice(0, 90) }
        : {}),
      ...(typeof body.caption === 'string' && body.caption.trim().length >= 5
        ? { caption: body.caption.trim().slice(0, 400) }
        : {}),
      ...(typeof body.price === 'number' && Number.isFinite(body.price) && body.price > 0
        ? { price: body.price }
        : {}),
      ...(typeof body.posterUrl === 'string' && sanitizeUrlOrPath(body.posterUrl)
        ? { posterUrl: sanitizeUrlOrPath(body.posterUrl, existing.posterUrl) }
        : {}),
      ...(nextVideoUrl ? { videoUrl: nextVideoUrl, mediaType: 'video' } : { mediaType: 'image' }),
      ...(body.visibility === 'public' || body.visibility === 'archived'
        ? { visibility: body.visibility }
        : {}),
    };

    writeCmsStore(store);
    res.json({ reel: store.reels[idx] });
  });

  app.delete('/api/admin/cms/reels/:id', requireAdminAuth, (req: AdminRequest, res: Response) => {
    const id = String(req.params.id || '').trim();
    const store = readCmsStore();
    const before = store.reels.length;
    store.reels = store.reels.filter((r) => r.id !== id);
    if (store.reels.length === before) {
      res.status(404).json({ error: 'Reel not found.' });
      return;
    }
    writeCmsStore(store);
    res.json({ ok: true });
  });

  // Website Pages Management
  app.put('/api/admin/cms/pages', requireAdminAuth, (req: AdminRequest, res: Response) => {
    const body = req.body as Partial<CmsPageContent>;
    const store = readCmsStore();
    store.pages = {
      hero: {
        badge: String(body?.hero?.badge || store.pages.hero.badge).trim().slice(0, 120),
        title: String(body?.hero?.title || store.pages.hero.title).trim().slice(0, 140),
        subtitle: String(body?.hero?.subtitle || store.pages.hero.subtitle).trim().slice(0, 600),
        imageUrl: sanitizeUrlOrPath(body?.hero?.imageUrl, store.pages.hero.imageUrl),
      },
      about: {
        bio: String(body?.about?.bio || store.pages.about.bio).trim().slice(0, 400),
        supportEmail: String(body?.about?.supportEmail || store.pages.about.supportEmail)
          .trim()
          .slice(0, 120),
        warranty: String(body?.about?.warranty || store.pages.about.warranty).trim().slice(0, 300),
        returnPolicy: String(body?.about?.returnPolicy || store.pages.about.returnPolicy)
          .trim()
          .slice(0, 500),
        consignmentTerms: String(
          body?.about?.consignmentTerms || store.pages.about.consignmentTerms,
        )
          .trim()
          .slice(0, 500),
      },
      delivery: {
        headline: String(body?.delivery?.headline || store.pages.delivery.headline)
          .trim()
          .slice(0, 140),
        subtitle: String(body?.delivery?.subtitle || store.pages.delivery.subtitle)
          .trim()
          .slice(0, 400),
      },
    };
    writeCmsStore(store);
    res.json({ pages: store.pages });
  });

  // Customer Submissions & Requests Management
  app.patch(
    '/api/admin/cms/submissions/:id',
    requireAdminAuth,
    (req: AdminRequest, res: Response) => {
      const id = String(req.params.id || '').trim();
      const store = readCmsStore();
      const idx = store.submissions.findIndex((s) => s.id === id);
      if (idx === -1) {
        res.status(404).json({ error: 'Submission not found.' });
        return;
      }
      const body = req.body as { status?: unknown; adminNote?: unknown };
      const existing = store.submissions[idx];
      store.submissions[idx] = {
        ...existing,
        ...(typeof body?.status === 'string' && body.status.trim()
          ? { status: body.status.trim().slice(0, 40) }
          : {}),
        ...(typeof body?.adminNote === 'string'
          ? { adminNote: body.adminNote.trim().slice(0, 400) }
          : {}),
        updatedAt: new Date().toISOString(),
      };
      writeCmsStore(store);
      res.json({ submission: store.submissions[idx] });
    },
  );

  app.delete(
    '/api/admin/cms/submissions/:id',
    requireAdminAuth,
    (req: AdminRequest, res: Response) => {
      const id = String(req.params.id || '').trim();
      const store = readCmsStore();
      const before = store.submissions.length;
      store.submissions = store.submissions.filter((s) => s.id !== id);
      if (store.submissions.length === before) {
        res.status(404).json({ error: 'Submission not found.' });
        return;
      }
      writeCmsStore(store);
      res.json({ ok: true });
    },
  );

  // ===========================================================================
  // Shapes AI Concierge Route
  // ===========================================================================
  app.post('/api/ai/concierge', async (req: Request, res: Response) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(503).json({
        error: 'Shapes AI is not configured yet. Please ensure GEMINI_API_KEY is set in Settings > Secrets.',
      });
      return;
    }

    const body = req.body as {
      message?: unknown;
      history?: unknown;
      activeCatalog?: unknown;
    };

    if (typeof body?.message !== 'string' || !body.message.trim()) {
      res.status(400).json({ error: 'Please enter a question for Shapes AI.' });
      return;
    }

    const userMessage = body.message.trim().slice(0, 1200);

    const safeHistory: IncomingHistoryTurn[] = Array.isArray(body.history)
      ? body.history
          .slice(-10)
          .filter(
            (h): h is IncomingHistoryTurn =>
              Boolean(h) &&
              typeof h === 'object' &&
              ((h as IncomingHistoryTurn).role === 'user' ||
                (h as IncomingHistoryTurn).role === 'assistant') &&
              typeof (h as IncomingHistoryTurn).text === 'string',
          )
          .map((h) => ({
            role: h.role,
            text: h.text.trim().slice(0, 1000),
          }))
      : [];

    const safeCatalog: CatalogSummaryItem[] = Array.isArray(body.activeCatalog)
      ? body.activeCatalog
          .slice(0, 30)
          .filter(
            (item): item is CatalogSummaryItem =>
              Boolean(item) &&
              typeof item === 'object' &&
              typeof (item as CatalogSummaryItem).title === 'string' &&
              typeof (item as CatalogSummaryItem).price === 'number',
          )
          .map((item) => ({
            title: item.title.slice(0, 100),
            category: String(item.category || 'Device').slice(0, 40),
            condition: String(item.condition || 'Verified').slice(0, 40),
            price: item.price,
            visibility: String(item.visibility || 'public').slice(0, 20),
          }))
      : [];

    const livePriceListText =
      safeCatalog.length > 0
        ? safeCatalog
            .map(
              (item) =>
                `- ${item.title} (${item.category} · ${item.condition}): $${item.price.toLocaleString()} [${item.visibility === 'sold' ? 'Sold Out' : 'In Stock'}]`,
            )
            .join('\n')
        : 'No catalog items passed in request context.';

    const systemInstruction = `${SHAPES_SYSTEM_CONTEXT}

=== 5. CURRENT IN-STOCK SHAPES DEVICES PRICE LIST (LIVE) ===
${livePriceListText}

When recommending devices by use case, reference actual Shapes Devices in-stock items and exact prices above when relevant, plus general hardware guidance if the user asks beyond current stock. Keep answers structured, concise, and immediately actionable.`;

    const contents = [
      ...safeHistory.map((turn) => ({
        role: turn.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: turn.text }],
      })),
      { role: 'user', parts: [{ text: userMessage }] },
    ];

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents,
        config: {
          systemInstruction,
          thinkingConfig: {
            thinkingLevel: ThinkingLevel.LOW,
          },
        },
      });

      const replyText = response.text?.trim();
      if (!replyText) {
        res.status(502).json({ error: 'Shapes AI returned an empty response. Please try again.' });
        return;
      }

      res.json({ reply: replyText });
    } catch (err: unknown) {
      const errObj = err as { status?: number; message?: string };
      const status = typeof errObj?.status === 'number' && errObj.status >= 400 ? errObj.status : 500;
      const message =
        err instanceof Error
          ? err.message
          : 'Unable to reach Shapes AI service right now.';
      console.error('Shapes AI error:', err);
      res.status(status).json({ error: message });
    }
  });

  if (!IS_PROD) {
    // Prevent stale cached Vite dep chunks (which split ReactSharedInternals in iframes/Safari)
    app.use((req: Request, res: Response, next) => {
      if (!req.path.startsWith('/api/') && !req.path.startsWith('/media/')) {
        delete req.headers['if-none-match'];
        delete req.headers['if-modified-since'];
        const origSetHeader = res.setHeader.bind(res);
        res.setHeader = ((name: string, value: number | string | readonly string[]) => {
          if (name.toLowerCase() === 'cache-control') {
            return origSetHeader(name, 'no-store, no-cache, must-revalidate, proxy-revalidate');
          }
          if (name.toLowerCase() === 'etag') {
            return res;
          }
          return origSetHeader(name, value);
        }) as typeof res.setHeader;
        origSetHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
        origSetHeader('Pragma', 'no-cache');
        origSetHeader('Expires', '0');
      }
      next();
    });
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req: Request, res: Response) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Shapes server running on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
