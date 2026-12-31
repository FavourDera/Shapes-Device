# SHAPES (`Shapes Devices`) — Project Handover

> Living engineering handover document tracking architecture, completed milestones, active work, verification status, and next steps. Update this file whenever major features, schema changes, or deployments land.

- **Last Updated**: 2026-12-31
- **Applet ID**: `873e0adb-230f-40e2-bfc0-d17ba2b740ec`
- **Admin Email**: `alifavour05@gmail.com`
- **Development URL**: `https://ais-dev-25q4tt4cmvj2aktcr3fffv-1030064177757.europe-west2.run.app`
- **Shared Preview URL**: `https://ais-pre-25q4tt4cmvj2aktcr3fffv-1030064177757.europe-west2.run.app`
- **Port**: `3000` (Express + Vite middlewares via `tsx server.ts`)

---

## 1. Product Vision & Current Direction

**SHAPES** (`Shapes Devices`) is a social-media-style **business infrastructure network for independent gadget dealers** (e.g., a verified dealer in Lagos reaching a customer in Nsukka without opening a physical branch there).

Core pillars:
- **Demand-Generation Marketplace (`Request a Gadget`)**: Buyers post structured requests (model, category, storage, condition, budget in `₦`/`$`, delivery city) both in the dedicated **Request** tab and inside **Shapes AI**; verified merchants respond with competing offers for side-by-side comparison.
- **Pricing Intelligence**: Live market benchmarks comparing new vs. used vs. Shapes index prices, storage tier selectors, clickable merchant price spreads, historical movement chart, and estimated resale values by grade (`₦ NGN` / `$ USD`, `1 USD = 1550 NGN`).
- **Independent Dealer Infrastructure**: Referral-only merchant onboarding with traceable verification codes, standardized verified storefronts (`Logo + Name + Cloud-Tick Badge`), categorized clickable **Price Lists** routing directly to merchant leads, **Ratings & Reviews**, **Enquiry / Lead Management**, **Consignment Relisting**, and a **Merchant Performance Dashboard**.
- **Public & Utility Ecosystem**: Alternating Market feed/reels stream, widescreen-only News hub, live Google Maps Delivery tracking, Condition Valuation Calculator, Lost-Device IMEI/Account Tracking, **Shapes AI** concierge with unread notification badge, and a private `/admin` CMS dashboard.
- **Minimal UI Copy**: Verbose explainer paragraphs have been stripped across views to keep the interface focused on media, specs, prices, metrics, and actions.

---

## 2. Tech Stack

- **Frontend**: React 19, Vite 8, TypeScript 7, Tailwind CSS 4 (`@tailwindcss/vite`), `lucide-react`, `motion`, `@vis.gl/react-google-maps`
- **Backend**: Node.js + Express 4 (`server.ts`), `multer` (media uploads), `@google/genai` (server-side Gemini AI concierge)
- **Persistence & Auth**: Firebase Authentication (Google Sign-In with session persistence) + Cloud Firestore (`firebase` / `firebase-admin`)
- **Validation**: `eslint` with `@firebase/eslint-plugin-security-rules`, `tsc --noEmit`

### NPM Scripts (`package.json`)
- `npm run dev` — starts Express + Vite middleware server (`tsx server.ts`)
- `npm run build` — compiles frontend (`vite build`)
- `npm run start` — production entry (`node server.ts`)
- `npm run lint` — TypeScript check (`tsc --noEmit`)

---

## 3. Project Structure

```text
/
├── HANDOVER.md                  # This living project handover
├── firebase-blueprint.json      # Firestore entity schemas & collection paths
├── firestore.rules              # Deployed Firestore security rules
├── firestore.rules.test.ts      # Security rules test file
├── security_spec.md             # Security notes
├── metadata.json                # Applet name, description & server Gemini capability
├── server.ts                    # Express API, CMS backend, media storage, AI concierge
├── index.html                   # HTML entry point & meta tags
├── vite.config.ts               # Vite configuration
└── src/
    ├── App.tsx                  # Route shell ('/', '/admin', '/admin/login') & view orchestration
    ├── index.css                # Tailwind v4 global stylesheet
    ├── main.tsx                 # React entry point
    ├── types/
    │   └── marketplace.ts       # Shared TypeScript types, limits, categories, views
    ├── data/
    │   ├── catalogSeeds.ts      # Seeded merchants, price lists, requests, offers, reviews, presets
    │   └── shapesData.ts        # FX rate, Price Tracker intelligence, hubs, news, calculator presets
    ├── hooks/
    │   ├── useMarketplace.ts    # Firebase Auth, Firestore listeners, CRUD, referrals, enquiries, reviews
    │   ├── useShapesAi.ts       # AI chat history, unread dot, [[GADGET_REQUEST:{...}]] parser
    │   └── useUserPreferences.ts# Theme (light/dark), density, default city (localStorage)
    └── components/
        ├── Header.tsx               # Top single-line nav (All, News, Market, Request, Delivery, Price Tracker, Calculator, Tracking)
        ├── FeedView.tsx             # Wide hero (image -> text -> buttons) + Reels strip + Square feed + Market alternating stream
        ├── ReelsView.tsx            # Full-screen vertical snap-scrolling reels with Buy pop-up
        ├── NewsView.tsx             # Widescreen-only (16:9) news hub with tag filters & modal reader
        ├── ProductViewerView.tsx    # YouTube-style product viewer, specs, comments, Buy/Swap options
        ├── RequestGadgetView.tsx    # Demand marketplace: new request form, filters, side-by-side offer comparison
        ├── PriceTrackerView.tsx     # Pricing Intelligence: NGN/USD toggle, storage tiers, chart, merchant spread, resale
        ├── DeliveryView.tsx         # Google Maps live courier routes & hub directory
        ├── CalculatorView.tsx       # Age, battery, scratch, crack & defect resale estimator
        ├── TrackingView.tsx         # Lost-device alert registration (masked IMEI/email/phone) & lookup
        ├── AiAssistantView.tsx      # Shapes AI chat, auto-sizing input, quick tips, in-chat Gadget Request card
        ├── StoresView.tsx           # Verified dealer storefronts: Price Lists, Videos, Reels, Posts, Reviews, Communities + sub-pages
        ├── SellViaStoreView.tsx     # Store-mediated consignment / trade-in intake & chat
        ├── MerchantStudioView.tsx   # Dealer workspace: Dashboard, Leads, Consign Inbox, Publish, Orders, Referrals
        ├── ReferralNetworkPanel.tsx # Traceable referral code generator & redemption/upgrade flow
        ├── ProfileView.tsx          # Mobile-style You hub: Accounts switcher, History carousel, Library stacks
        ├── SettingsView.tsx         # Full-screen grouped Settings modal with working sub-panels & feedback form
        ├── BagDrawer.tsx            # Shopping bag & checkout drawer
        ├── SignInModal.tsx          # Auth-gate prompt modal for likes, comments, shares, requests, reviews
        ├── ShareSheetModal.tsx      # Cross-platform share sheet
        ├── AdminLoginView.tsx       # Private /admin/login page
        ├── AdminDashboardView.tsx   # Private /admin CMS dashboard (articles, products, reels, pages, media, submissions)
        ├── MerchantAvatar.tsx       # Store logo/initial avatar
        ├── ShapesLogo.tsx           # 7-dot cube logo mark
        ├── SafeImage.tsx            # Resilient image component with fallback
        └── ErrorBoundary.tsx        # Top-level crash guard
```

---

## 4. Work Completed (Chronological Summary)

### Phase 1 — Core Marketplace, Layout & Branding
- Rebranded platform copy from `shapes.inc` to **Shapes Devices** (`SHAPES`).
- Restructured top **All** hero card order: image first, text second, `"Contact a Store to Sell"` button last.
- Added oval translucent pill backgrounds behind the floating bottom-left navigation icons and the bottom-right Search + AI icon group for visibility while scrolling.
- Implemented widescreen-only (`16:9`) **News** section across `All`, `Announcement`, `Logistics`, `Lab Note`, `Market Index`, and `Firmware` with no clutter above the filter bar.
- Built **Market** section with `All Market` / `Devices` / `Accessories` sub-bar, device sub-categories (`iPhones`, `Cameras`, `Electronics`, `MacBooks`, `Androids`, `Windows`, etc.), and an endlessly alternating square-feed + slim-reel stream.
- Restored full-screen vertical **Reels** with native snap scrolling (removed side counter/arrow buttons) and in-reel Buy pop-up.
- Built **ProductViewerView** (YouTube-style listing page) with specs, comments, merchant link, and integrated Buy / Swap options.

### Phase 2 — Maps, Utilities, AI & Private CMS
- Integrated **Google Maps** (`@vis.gl/react-google-maps`) into **Delivery** with live courier route polylines, shipment lookup, and hub markers.
- Added **Calculator** (device valuation adjusting for age, battery health, scratches, cracks, and hardware defects) feeding pre-filled consignment requests.
- Added **Tracking** section for lost devices (Apple ID/Gmail, IMEI, SIM number, last city) with masked public case lookup (`SHP-LOST-...`).
- Built **Shapes AI** concierge with compact auto-expanding chat bar, Quick Tip tab, unread notification dot on the bottom AI icon, and in-chat workflows (no forced redirects).
- Built private CMS routes **`/admin/login`** and **`/admin`** with separate server-side bearer auth (held in React memory), file uploads (`multer` → `/media/:filename`), articles, products, reels, page config overrides, and customer submission review.

### Phase 3 — Role-Based Access & Referral-Only Merchant Network
- Configured Google Sign-In session persistence and auth-gating for comments, likes, shares, purchases, requests, and reviews.
- Implemented **referral-only merchant onboarding**: verified merchants/admins generate single-use traceable verification codes (`referralCodes`), tracking `referredByUid` / `referredByMerchantId` / `referralChain` for accountability.
- Standardized merchant storefronts under **Stores** with logo, store name, cloud-tick badge, and dedicated sub-pages (**Public Information & Support** including Sell/Trade-In, **Store Rules & Regulations**, **Store Locations**).

### Phase 4 — Independent Dealer Infrastructure, Request a Gadget & Pricing Intelligence (Latest)
- **Firestore Blueprint, Types & Security Rules**:
  - Added `GadgetRequest`, `GadgetOffer`, `MerchantEnquiry`, and `MerchantReview` schemas to `firebase-blueprint.json`, `src/types/marketplace.ts`, and `firestore.rules`.
  - Verified rules with `npx eslint firestore.rules` (0 errors) and deployed via `deploy_firebase`.
- **Catalog & Pricing Intelligence Seeds**:
  - Categorized seed `CommunityPriceItem` rows (`iPhones`, `MacBooks`, `Androids`, `Windows`, `Cameras`, `Electronics`, `Audio`, `Wearables`, `Accessories`) and added `ratingAvg`, `reviewsCount`, and `shipsNationwide` on seed merchants.
  - Upgraded `WORLDWIDE_PRICE_TRACKER` in `src/data/shapesData.ts` with `USD_TO_NGN_RATE = 1550`, `newPriceUsd`, `usedPriceUsd`, `storageConfigs`, `merchantQuotes`, `resaleEstimates`, and dual-series `monthlyHistory`.
- **Request a Gadget (Demand Marketplace + Shapes AI)**:
  - Created `src/components/RequestGadgetView.tsx` and added **Request** to `Header.tsx` and footer.
  - Updated `server.ts` AI system context for nationwide dealer infrastructure (Lagos → Nsukka) and structured `[[GADGET_REQUEST:{...}]]` extraction.
  - Updated `src/hooks/useShapesAi.ts` and `src/components/AiAssistantView.tsx` with the **Request a Gadget** workflow button, quick tip, and one-tap **Broadcast Request to Merchants** confirmation card.
- **Pricing Intelligence (`src/components/PriceTrackerView.tsx`)**:
  - Added `₦ NGN` / `$ USD` toggle, `3M`/`6M`/`1Y` range, storage config buttons, New vs. Used vs. Shapes Index SVG chart, clickable **Merchant Price Spread** table linking straight to merchant storefronts, **Estimated Resale Value** cards, Regional Street Index, and **Request This Gadget** CTA.
- **Storefront Upgrades (`src/components/StoresView.tsx`)**:
  - Added live **Star Rating (`★ avg (count)`)** + **City · Nationwide Dispatch** header metadata.
  - Added dedicated **`Price Lists`** tab (category filter bar, `₦`/`$` display, every row clickable to open a pre-filled **Direct Request / Enquiry** modal routed to `merchantEnquiries`) and made `Communities` price-list rows clickable too.
  - Added `category` dropdown inside the merchant price-list composer.
  - Added dedicated **`Reviews`** tab with rating distribution bars, verified-buyer badges, and auth-gated 1–5 star review submission.
- **Merchant Studio Upgrades (`src/components/MerchantStudioView.tsx`)**:
  - Added **`Dashboard`** tab (default): live KPI cards (Active Listings, Open Leads, Offers Sent, Gross Revenue), Store Funnel bar breakdown, and merchant rating summary.
  - Added **`Leads`** tab: Direct Price-List Enquiries with status workflow (`new` → `contacted` → `offer_sent` → `won` → `closed`) and inline replies, plus Open Gadget Requests with inline **Send Offer** form.
- **Explainer-Text Cleanup Pass**:
  - Removed verbose helper/explainer paragraphs across `FeedView`, `DeliveryView`, `CalculatorView`, `TrackingView`, `ProfileView`, `SellViaStoreView`, `StoresView`, `MerchantStudioView`, `PriceTrackerView`, and `RequestGadgetView`.

### Phase 5 — Profile, Merchant User Page & Full-Screen Settings Redesign (Latest)
- **Extended Preferences (`src/hooks/useUserPreferences.ts`)**:
  - Added persisted `currency` (`NGN`/`USD`), `autoplayReels`, `privacyPublicActivity`, `notifyAiReplies`, `dismissedBanner`, and `recentPostIds` history tracking (`addRecentPost`, `removeRecentPost`, `clearRecentHistory`, `resetLocalCache`).
- **Redesigned Profile Hub (`src/components/ProfileView.tsx`)**:
  - Built cohesive layout for **Normal User**, **Verified Merchant**, and **Signed-out** states: top `Accounts ⌄` role/store switcher + Notifications Bell (with live unread badge & drawer), Search trigger, and Settings gear icon.
  - Circular avatar + display name + `@handle` + verified `BadgeCheck`, two rounded-full primary action buttons (`View orders`/`Become a merchant` or `View storefront`/`Merchant Studio`), dismissible highlight banner, horizontal `History >` carousel (3-slice Reels collage + recently viewed items), and `Library` filter tabs with stacked thumbnail rows and working drawers.
- **Redesigned Merchant Studio Header (`src/components/MerchantStudioView.tsx`)**:
  - Updated top card to match the same avatar + `@handle` + `BadgeCheck` + `View storefront`/`Publish listing` pill buttons + `Account view` switcher + Settings gear icon above all existing Studio tabs.
- **Full-Screen Grouped Settings (`src/components/SettingsView.tsx`)**:
  - Added full-screen `× Settings` overlay grouped into **Account**, **Display & preferences**, and **Help and policies** with live sub-panels for every row (General, Switch/manage account, Referral & merchant access, Currency, Notifications, Orders, History clearing, JSON Data export, Privacy, Connected apps, Playback, Offline cache reset, Help/Live Chat, Terms, About, and live **Send feedback**).
- **Backend Feedback Support (`server.ts`, `src/types/marketplace.ts`)**:
  - Extended `/api/public/submissions` and `CmsCustomerSubmission` to accept `type: 'feedback'` cleanly without requiring a positive price.

---

## 5. Data Model & API Reference

### Firestore Collections (`firebase-blueprint.json` & `firestore.rules`)
| Path | Purpose |
| --- | --- |
| `/users/{userId}` | Authenticated user profiles, PII, and protected role/referral lineage |
| `/merchants/{merchantId}` | Public verified dealer profiles |
| `/merchants/{merchantId}/reviews/{reviewId}` | Public customer star ratings and reviews |
| `/referralCodes/{codeId}` | Single-use merchant verification referral codes |
| `/posts/{postId}` | Listing posts (+ `/comments/{commentId}`, `/likes/{userId}`) |
| `/reels/{reelId}` | Vertical product reels (+ `/likes/{userId}`) |
| `/articles/{articleId}` | CMS news articles & announcements |
| `/pages/{pageId}` | CMS-managed public page copy/hero overrides |
| `/media/{mediaId}` | Metadata for backend-uploaded CMS media assets |
| `/sellRequests/{requestId}` | Customer-to-merchant consignment requests (+ `/messages/{messageId}`) |
| `/gadgetRequests/{requestId}` | Demand-marketplace requests (+ `/offers/{offerId}`) |
| `/merchantEnquiries/{enquiryId}` | Direct clickable price-list & storefront enquiries |
| `/orders/{orderId}` | Customer gadget orders & dispatch statuses |
| `/meta/{docId}` | Catalog seed initialization flag |

### Express API Routes (`server.ts`)
- **Public**: `GET /api/health`, `GET /media/:filename`, `GET /api/cms/public`, `POST /api/public/submissions`, `POST /api/public/tracking`, `GET /api/public/tracking/:caseId`, `POST /api/ai/concierge`
- **Admin Auth**: `GET /api/admin/auth/status`, `POST /api/admin/auth/setup`, `POST /api/admin/auth/login`, `POST /api/admin/auth/google`, `GET /api/admin/auth/me`, `POST /api/admin/auth/logout`
- **Admin CMS (Bearer protected)**: `GET /api/admin/cms/overview`, `POST`/`DELETE` media, `POST`/`PATCH`/`DELETE` articles, products, reels, submissions, `PUT /api/admin/cms/pages`

---

## 6. Verification Status

| Check | Status | Notes |
| --- | --- | --- |
| `npx eslint firestore.rules` | Passed | 0 errors |
| `deploy_firebase` | Passed | Live rules deployed and synced with `firebase-blueprint.json` |
| `compile_applet` (`vite build`) | Passed | Clean production bundle |
| `lint_applet` (`tsc --noEmit`) | Passed | 0 TypeScript errors |
| Live server restart & smoke test | Passed | `GET / -> 200`, `GET /api/cms/public -> 200` |

---

## 7. Security Notes & Known Caveats

- **Firestore Security Rules**: Review deployed rules in `firestore.rules` before inviting broad external merchants/customers (especially collection-group/list scopes and field invariants).
- **Local Fallback Behavior**: Demo/seed items (`isDemoLocal`) and environments where cloud writes are rejected gracefully keep `gadgetRequests`, `localOffers`, `merchantEnquiries`, and `localReviews` in client state so flows stay testable without crashing.
- **Currency Representation**: `CommunityPriceItem.price` in seed data is stored in USD and converted dynamically to `₦ NGN` using `USD_TO_NGN_RATE = 1550`. Live FX feed integration is not yet wired.
- **Admin Token Storage**: `/admin` bearer token lives strictly in React memory (never `localStorage`/`sessionStorage`), so refreshing `/admin` requires signing in again by design.
- **Merchant Community Posts**: Locally published community/price-list posts in `StoresView.tsx` currently persist in `localStorage` (`shapes_merchant_community_v1_*`) — promoting them to a Firestore subcollection is a recommended next step.

---

## 8. Ongoing & Recommended Next Steps

- [ ] Persist merchant-published `communityPosts` and `priceItems` in Firestore (currently `localStorage` per browser) so price lists sync across devices for all buyers.
- [ ] Connect `DeliveryView` directly to accepted `GadgetOffer` and `MerchantEnquiry` orders for end-to-end Lagos → Nsukka shipment tracking.
- [ ] Add optional real-time FX rate endpoint on `server.ts` to replace the static `USD_TO_NGN_RATE = 1550`.
- [ ] Run interactive end-to-end browser verification with a signed-in customer account and a signed-in referred merchant account (Request → Offer → Accept → Enquiry → Lead status → Review).
- [ ] Update `firestore.rules.test.ts` to cover `gadgetRequests`, `offers`, `merchantEnquiries`, and `reviews` rules.

---

## 9. Progress Log

| Date | Update |
| --- | --- |
| 2026-12-31 | Completed Phase 4: schemas/rules deployed, `RequestGadgetView`, upgraded `PriceTrackerView`, categorized clickable `Price Lists` & `Reviews` in `StoresView`, `Dashboard` & `Leads` in `MerchantStudioView`, Shapes AI Request a Gadget card, Header/App wiring, explainer-text cleanup pass, build/lint/smoke tests green. |
| 2026-12-31 | Added `HANDOVER.md` in project root documenting architecture, completed milestones, data/API contracts, verification status, security notes, and next steps. |
| 2026-12-31 | Completed Phase 5: redesigned `ProfileView` (normal user & merchant modes), `MerchantStudioView` identity header, and new full-screen grouped `SettingsView` matching reference layouts; added viewing history & feedback submission endpoint; build and `tsc --noEmit` passed. |
| 2026-12-31 | Added left-edge swipe-back gesture + `popstate` view history stack with visual edge arrow cue (`App.tsx`), universal outside-click/tap closing across all pop-ups (`BagDrawer`, `StoresView`, `NewsView`, `ReelsView`, `ProfileView`, `SignInModal`, `ShareSheetModal`, search bar), and hidden-description slide-up bar triggered by clicking reel titles (`ReelsView`). |
| 2026-12-31 | Completed Phase 6: added `/api/price-list/parse` engine (`mammoth` for Word `.docx` tables, `unpdf` for PDFs, CSV/TSV/pipe/smart pasted tables, optional Gemini fallback, `₦`/`$` normalization), reusable `PriceListImportModal` (in `StoresView` & `MerchantStudioView`), `storeLinks.ts` deep-link builders, `Share Profile` / `Share Price List` buttons (WhatsApp, Telegram, Copy Link), and `?store=<id>&tab=price_lists` routing in `App.tsx`. |
| 2026-12-31 | Completed Phase 7: fixed `resolveDispatcher().useState` crash by adding `resolve.dedupe: ['react', 'react-dom']` and `optimizeDeps.include` in `vite.config.ts`, clearing stale `.vite` pre-bundle cache, and upgrading `ErrorBoundary` to offer a full `Reload Shapes` recovery on stale-module errors; redesigned `AiAssistantView` into a full-height keyboard-safe chat experience (`isAiMode` in `App.tsx`) with minimal top bar (`menu` / `Shapes AI` / `New chat` / `Close`), open calm empty canvas, bottom-anchored quick actions, rounded-full auto-expanding pill composer (`+` sheet, Web Speech mic dictation, accent send/voice button), and preserved `Broadcast Request to Merchants` cards. |
