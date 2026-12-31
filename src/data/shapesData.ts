import { ASSET_IMAGES } from './catalogSeeds';
import type { GadgetCategory } from '../types/marketplace';

export interface ShapesHubLocation {
  id: string;
  name: string;
  city: string;
  address: string;
  hours: string;
  phone: string;
  services: string[];
  coords: { lat: number; lng: number };
}

export const SHAPES_HUBS: ShapesHubLocation[] = [
  {
    id: 'hub_zurich',
    name: 'Shapes Devices Zurich Flagship Lab',
    city: 'Zurich',
    address: 'Bahnhofstrasse 64, 8001 Zurich, Switzerland',
    hours: 'Mon–Sat · 09:30–19:00 CET',
    phone: '+41 44 580 21 90',
    services: ['Optical Calibration', 'Hi-Fi Listening Room', 'Direct Drop-Off'],
    coords: { lat: 47.3744, lng: 8.5389 },
  },
  {
    id: 'hub_ny',
    name: 'Shapes Devices New York Studio',
    city: 'New York',
    address: '112 Crosby St, SoHo, New York, NY 10012',
    hours: 'Mon–Sat · 10:00–20:00 EST',
    phone: '+1 (212) 555-0194',
    services: ['Same-Day Manhattan Dispatch', 'Keyboard Tuning', 'Trade-In Intake'],
    coords: { lat: 40.7243, lng: -73.9977 },
  },
  {
    id: 'hub_tokyo',
    name: 'Shapes Devices Tokyo Workshop',
    city: 'Tokyo',
    address: '5-7-21 Minami-Aoyama, Minato-ku, Tokyo 107-0062',
    hours: 'Tue–Sun · 11:00–20:00 JST',
    phone: '+81 3-5555-0148',
    services: ['Handheld Diagnostics', 'Custom OFC Cables', 'Rangefinder Check'],
    coords: { lat: 35.6634, lng: 139.7126 },
  },
  {
    id: 'hub_london',
    name: 'Shapes Devices London Showroom',
    city: 'London',
    address: '28 Redchurch St, Shoreditch, London E2 7DP',
    hours: 'Mon–Sat · 10:00–18:30 GMT',
    phone: '+44 20 7946 0821',
    services: ['Acoustic Bench Test', 'Tracked Courier Hub', 'Warranty Service'],
    coords: { lat: 51.5245, lng: -0.0757 },
  },
  {
    id: 'hub_lagos',
    name: 'Shapes Devices Lagos Studio & Swap Desk',
    city: 'Lagos',
    address: '14 Admiralty Way, Lekki Phase 1, Lagos, Nigeria',
    hours: 'Mon–Sat · 09:00–19:00 WAT',
    phone: '+234 1 700 8420',
    services: ['iPhone & MacBook Swap', 'Solar & Inverter Testing', 'Lost-Device IMEI Check'],
    coords: { lat: 6.4474, lng: 3.4723 },
  },
];

export const SHAPES_PUBLIC_INFO = {
  legalName: 'Shapes Devices Hardware & Services Ltd.',
  founded: '2022',
  headquarters: 'Zurich, Switzerland',
  supportEmail: 'support@shapesdevices.com',
  warranty: '12-Month Shapes Hardware Guarantee on every verified device',
  returnPolicy:
    '14-day hassle-free return window from tracked delivery date when returned with matching serial and intact Shapes inspection seal. Free return shipping if specs deviate from our lab sheet.',
  consignmentTerms:
    'Flat 10% Shapes Devices service, bench calibration, and relisting fee. Zero hidden listing fees. Payouts clear within 24 hours of buyer delivery confirmation.',
  rulesAndRegulations: [
    'Single-Merchant Platform: Only Shapes Devices publishes listings and reels so every item meets uniform optical, acoustic, and battery standards.',
    'Device Swapping & Trade-In Policy: Customers can swap verified iPhones, Androids, MacBooks, or Cameras in-store (including Zurich, NY, Tokyo, London, and Lagos) or via Sell via Store after a 20-minute diagnostic check and Activation Lock / Find My removal.',
    'Lost & Stolen Hardware Blocklist: Every serial and IMEI submitted via Shapes Tracking is automatically flagged across all global Shapes Devices hubs to block unauthorized resale or swapping.',
    'Zero Grey-Market Parts: All refurbished units use OEM or Shapes-certified matched components documented on the digital lab certificate.',
  ],
};

export interface ShapesNewsArticle {
  id: string;
  tag: 'Announcement' | 'Lab Note' | 'Logistics' | 'Firmware' | 'Market Index';
  date: string;
  readTime: string;
  title: string;
  summary: string;
  body: string;
  imageUrl: string;
  videoUrl?: string;
}

export const SHAPES_NEWS: ShapesNewsArticle[] = [
  {
    id: 'news_lagos_electronics_announcement',
    tag: 'Announcement',
    date: 'Dec 05, 2026',
    readTime: '2 min read',
    title: 'Shapes Devices Opens Lagos Studio & Launches Verified Solar & Inverter Electronics',
    summary:
      'Customers can now inspect iPhones, MacBooks, hybrid solar inverters, and inverter AC systems at our Lekki Phase 1 studio or swap devices on the spot.',
    body: 'Shapes Devices has expanded physical operations to 14 Admiralty Way, Lekki Phase 1, Lagos alongside our new Clean Energy & Electronics bench. Every 3000W hybrid inverter, monocrystalline solar kit, and solar-ready inverter air conditioner undergoes a 4-hour thermal and pure-sine load certification before listing.',
    imageUrl: ASSET_IMAGES.solarInverter,
  },
  {
    id: 'news_swap_protection_announcement',
    tag: 'Announcement',
    date: 'Dec 03, 2026',
    readTime: '2 min read',
    title: 'Instant Device Swapping & Global Lost-Device IMEI Watch Now Active',
    summary:
      'Upgrade your current phone or laptop cleanly with same-day diagnostic valuation, backed by Shapes Tracking serial protection.',
    body: 'With our updated Swap Policy, owners can trade in an unlocked device toward any in-stock Shapes Devices iPhone, Android, or MacBook in one session. Simultaneously, our new Tracking section records lost-device IMEIs and signed-in account identifiers so stolen hardware is automatically rejected across every workshop.',
    imageUrl: ASSET_IMAGES.iphonePro,
  },
  {
    id: 'news_same_day_hubs',
    tag: 'Logistics',
    date: 'Dec 04, 2026',
    readTime: '2 min read',
    title: 'Shapes Devices Launches Live Route Tracking Across Five Global Hubs',
    summary:
      'Real-time courier mapping now connects Zurich, New York, Tokyo, London, and Lagos dispatch benches directly to customer delivery doors.',
    body: 'Every Shapes Devices order now includes turn-by-turn dispatch telemetry in the Delivery tab. Customers can enter any tracking code or select an active order to monitor hub handoff, live route geometry, and calibrated arrival windows.',
    imageUrl: ASSET_IMAGES.camera,
  },
  {
    id: 'news_climate_crate_logistics',
    tag: 'Logistics',
    date: 'Nov 30, 2026',
    readTime: '3 min read',
    title: 'Shock-Isolated Optical & LiFePO4 Freight Packaging Rollout',
    summary:
      'New dual-density flight cases protect calibrated rangefinders, laptops, and solar battery modules across intercontinental routes.',
    body: 'Optical prisms and high-capacity lithium packs demand tighter vibration damping than standard parcel cartons. All international express dispatches now ship inside serialized tamper-evident flight inserts tracked directly in the Shapes Delivery map.',
    imageUrl: ASSET_IMAGES.macbookPro,
  },
  {
    id: 'news_berryllium_sweep',
    tag: 'Lab Note',
    date: 'Dec 02, 2026',
    readTime: '3 min read',
    title: 'Acoustic Bench Standard v2.4: Dual-Ear Matching Under 0.4 dB',
    summary:
      'How Shapes Devices validates open-box and pre-owned reference headphones before publishing to the catalog.',
    body: 'Before any Auras or studio headphone earns the Shapes Verified badge, our acoustic rig sweeps 10Hz–40kHz at 85dB SPL and archives the left/right channel delta onto the serial ledger.',
    imageUrl: ASSET_IMAGES.headphones,
  },
  {
    id: 'news_battery_xdr_labnote',
    tag: 'Lab Note',
    date: 'Nov 27, 2026',
    readTime: '3 min read',
    title: 'Inside Our 22-Point iPhone & MacBook Battery Cycle & XDR Calibration Check',
    summary:
      'Why Shapes Devices discloses exact battery cycle counts, True Tone sensor integrity, and thermal throttle scores on every listing.',
    body: 'Percentage estimates alone hide worn cells. Our Zurich and SoHo test rigs measure internal DC resistance, display Delta-E color accuracy, and SSD wear leveling before clearing any Apple or Windows workstation.',
    imageUrl: ASSET_IMAGES.macbookPro,
  },
  {
    id: 'news_valuation_matrix',
    tag: 'Market Index',
    date: 'Nov 29, 2026',
    readTime: '2 min read',
    title: 'Q4 Worldwide Price Index: Rangefinders Hold 91% Value While Handhelds Shift',
    summary:
      'Updated global street averages and automated defect depreciation curves are now live in the Shapes Calculator and Price Tracker.',
    body: 'Across US, European, UK, Japanese, and West African exchanges, precision optics gained 3.2% YoY while portable OLED gaming handhelds saw steeper early depreciation. Use the Shapes Calculator—or ask Shapes AI right in chat—to benchmark scratches, cracks, or battery wear.',
    imageUrl: ASSET_IMAGES.handheldReel,
  },
  {
    id: 'news_solar_index',
    tag: 'Market Index',
    date: 'Nov 25, 2026',
    readTime: '2 min read',
    title: 'Global Clean-Power Hardware Index: LiFePO4 Hybrid Inverters Drop 11% YoY',
    summary:
      'Monocrystalline panel and 3000W hybrid inverter street pricing stabilizes ahead of peak seasonal demand.',
    body: 'Improved cell supply lowered verified 3000W pure-sine inverter bundles by 11% compared to last year, making silent solar + inverter AC setups accessible for both studios and homes.',
    imageUrl: ASSET_IMAGES.solarInverter,
  },
  {
    id: 'news_firmware_qmk',
    tag: 'Firmware',
    date: 'Nov 24, 2026',
    readTime: '2 min read',
    title: 'Monolith 65% QMK Latency Patch 1.8 Reduces Debounce Jitter to 1.2ms',
    summary:
      'All Shapes Devices keyboard stock ships pre-flashed with eager per-key debounce and updated VIA keymaps.',
    body: 'Customers who purchased a Monolith 65% board can drop by any Shapes workshop for complimentary switch lubing or flash v1.8 over USB-C in under 30 seconds.',
    imageUrl: ASSET_IMAGES.keyboard,
  },
  {
    id: 'news_inverter_mppt_firmware',
    tag: 'Firmware',
    date: 'Nov 20, 2026',
    readTime: '2 min read',
    title: 'Hybrid Inverter MPPT Firmware 3.2 Adds Rapid Cloud-Transition Tracking',
    summary:
      'Faster voltage sweep tracking improves solar harvest efficiency by up to 7.4% under partial shade.',
    body: 'All Shapes Devices 3000W Hybrid Pure-Sine Inverter kits shipped in December include Firmware 3.2 out of the box with zero-downtime UPS switchover under 10ms.',
    imageUrl: ASSET_IMAGES.solarInverter,
  },
];

export interface DeliveryCheckpoint {
  label: string;
  location: string;
  time: string;
  done: boolean;
}

export interface DeliveryShipment {
  trackingId: string;
  itemTitle: string;
  status: 'Dispatched' | 'In Transit' | 'Out for Delivery' | 'Delivered';
  hubId: string;
  originName: string;
  originCoords: { lat: number; lng: number };
  destinationCity: string;
  destinationCoords: { lat: number; lng: number };
  courierCoords: { lat: number; lng: number };
  etaLabel: string;
  courierName: string;
  serviceTier: string;
  checkpoints: DeliveryCheckpoint[];
}

export const SAMPLE_DELIVERIES: DeliveryShipment[] = [
  {
    trackingId: 'SHP-2026-8841',
    itemTitle: 'M-Series Matte Rangefinder + 35mm f/2 ASPH',
    status: 'Out for Delivery',
    hubId: 'hub_zurich',
    originName: 'Shapes Devices Zurich Flagship Lab',
    originCoords: { lat: 47.3744, lng: 8.5389 },
    destinationCity: 'Winterthur, Switzerland',
    destinationCoords: { lat: 47.4988, lng: 8.7237 },
    courierCoords: { lat: 47.442, lng: 8.636 },
    etaLabel: 'Today · 35 min remaining',
    courierName: 'Shapes Armored Express #14',
    serviceTier: 'Optical Priority Courier',
    checkpoints: [
      { label: 'Optical Bench Certified', location: 'Zurich Lab', time: '08:15 CET', done: true },
      { label: 'Departed Shapes Dispatch', location: 'Bahnhofstrasse 64', time: '10:40 CET', done: true },
      { label: 'Final Mile Courier En Route', location: 'A1 Corridor', time: '13:10 CET', done: true },
      { label: 'Signature Handover', location: 'Winterthur', time: 'Est. 13:45 CET', done: false },
    ],
  },
  {
    trackingId: 'SHP-2026-8819',
    itemTitle: 'Monolith 65% CNC Aluminum Mechanical Board',
    status: 'In Transit',
    hubId: 'hub_ny',
    originName: 'Shapes Devices New York Studio',
    originCoords: { lat: 40.7243, lng: -73.9977 },
    destinationCity: 'Brooklyn Heights, NY',
    destinationCoords: { lat: 40.696, lng: -73.9933 },
    courierCoords: { lat: 40.7102, lng: -73.9958 },
    etaLabel: 'Today · 18 min remaining',
    courierName: 'Shapes SoHo EV Van #03',
    serviceTier: 'Same-Day Metro Courier',
    checkpoints: [
      { label: 'QMK Firmware Verified', location: 'SoHo Studio', time: '09:05 EST', done: true },
      { label: 'Loaded on EV Courier', location: '112 Crosby St', time: '11:20 EST', done: true },
      { label: 'Crossing Brooklyn Bridge', location: 'Lower Manhattan', time: '12:02 EST', done: true },
      { label: 'Doorstep Delivery', location: 'Brooklyn Heights', time: 'Est. 12:20 EST', done: false },
    ],
  },
  {
    trackingId: 'SHP-2026-8790',
    itemTitle: 'Auras Reference Anodized Wireless Headphones',
    status: 'Dispatched',
    hubId: 'hub_london',
    originName: 'Shapes Devices London Showroom',
    originCoords: { lat: 51.5245, lng: -0.0757 },
    destinationCity: 'Greenwich, London',
    destinationCoords: { lat: 51.4826, lng: -0.0077 },
    courierCoords: { lat: 51.505, lng: -0.044 },
    etaLabel: 'Today · 42 min remaining',
    courierName: 'Shapes Zero-Emission Bike #07',
    serviceTier: 'Acoustic Safe Express',
    checkpoints: [
      { label: 'Frequency Sweep Passed', location: 'Shoreditch Lab', time: '09:30 GMT', done: true },
      { label: 'Tamper Seal Applied', location: 'London Showroom', time: '10:15 GMT', done: true },
      { label: 'Courier Departed Hub', location: 'Tower Hamlets', time: '11:05 GMT', done: false },
      { label: 'Delivered to Recipient', location: 'Greenwich', time: 'Est. 11:47 GMT', done: false },
    ],
  },
];

const CITY_COORDS_LOOKUP: Record<string, { lat: number; lng: number; hubIndex: number }> = {
  zurich: { lat: 47.3769, lng: 8.5417, hubIndex: 0 },
  geneva: { lat: 46.2044, lng: 6.1432, hubIndex: 0 },
  berlin: { lat: 52.52, lng: 13.405, hubIndex: 0 },
  munich: { lat: 48.1351, lng: 11.582, hubIndex: 0 },
  paris: { lat: 48.8566, lng: 2.3522, hubIndex: 3 },
  london: { lat: 51.5072, lng: -0.1276, hubIndex: 3 },
  cambridge: { lat: 52.2053, lng: 0.1218, hubIndex: 3 },
  newyork: { lat: 40.7128, lng: -74.006, hubIndex: 1 },
  nyc: { lat: 40.7128, lng: -74.006, hubIndex: 1 },
  brooklyn: { lat: 40.6782, lng: -73.9442, hubIndex: 1 },
  boston: { lat: 42.3601, lng: -71.0589, hubIndex: 1 },
  austin: { lat: 30.2672, lng: -97.7431, hubIndex: 1 },
  sanfrancisco: { lat: 37.7749, lng: -122.4194, hubIndex: 1 },
  tokyo: { lat: 35.6762, lng: 139.6503, hubIndex: 2 },
  osaka: { lat: 34.6937, lng: 135.5023, hubIndex: 2 },
  yokohama: { lat: 35.4437, lng: 139.638, hubIndex: 2 },
};

export function resolveShipmentForCity(
  city: string,
  orderId: string,
  itemTitle: string,
  status: string,
): DeliveryShipment {
  const normalized = city.toLowerCase().replace(/[^a-z]/g, '');
  const matchedKey = Object.keys(CITY_COORDS_LOOKUP).find((k) => normalized.includes(k));
  const target = matchedKey ? CITY_COORDS_LOOKUP[matchedKey] : { lat: 47.42, lng: 8.61, hubIndex: 0 };
  const hub = SHAPES_HUBS[target.hubIndex] || SHAPES_HUBS[0];

  const progressRatio =
    status === 'completed' ? 1 : status === 'shipped' ? 0.65 : status === 'confirmed' ? 0.25 : 0.1;

  const courierCoords = {
    lat: hub.coords.lat + (target.lat - hub.coords.lat) * progressRatio,
    lng: hub.coords.lng + (target.lng - hub.coords.lng) * progressRatio,
  };

  const mappedStatus: DeliveryShipment['status'] =
    status === 'completed'
      ? 'Delivered'
      : status === 'shipped'
        ? 'Out for Delivery'
        : status === 'confirmed'
          ? 'In Transit'
          : 'Dispatched';

  return {
    trackingId: orderId.toUpperCase(),
    itemTitle,
    status: mappedStatus,
    hubId: hub.id,
    originName: hub.name,
    originCoords: hub.coords,
    destinationCity: city,
    destinationCoords: { lat: target.lat, lng: target.lng },
    courierCoords,
    etaLabel: status === 'completed' ? 'Delivered & Signed' : 'Active Shapes Courier Route',
    courierName: 'Shapes Global Dispatch',
    serviceTier: 'Verified Hardware Express',
    checkpoints: [
      { label: 'Order Reserved at Shapes Devices', location: hub.city, time: 'Confirmed', done: true },
      {
        label: 'Bench Inspection & Sealing',
        location: hub.name,
        time: status !== 'reserved' ? 'Completed' : 'Queued',
        done: status !== 'reserved',
      },
      {
        label: 'In Transit to Destination',
        location: city,
        time: status === 'shipped' || status === 'completed' ? 'Active' : 'Pending',
        done: status === 'shipped' || status === 'completed',
      },
      {
        label: 'Recipient Handover',
        location: city,
        time: status === 'completed' ? 'Signed' : 'Upcoming',
        done: status === 'completed',
      },
    ],
  };
}

export const USD_TO_NGN_RATE = 1550;

export interface PriceTrackerStorageConfig {
  label: string;
  multiplier: number;
}

export interface PriceTrackerMerchantQuote {
  merchantId: string;
  merchantName: string;
  city: string;
  priceUsd: number;
  condition: string;
  stock: string;
}

export interface PriceTrackerResaleGrade {
  grade: string;
  pct: number;
  note: string;
}

export interface PriceTrackerItem {
  id: string;
  name: string;
  brand: string;
  category: string;
  msrp: number;
  newPriceUsd: number;
  usedPriceUsd: number;
  shapesVerifiedPrice: number;
  globalAvgPrice: number;
  change30dPct: number;
  high52w: number;
  low52w: number;
  storageConfigs: PriceTrackerStorageConfig[];
  merchantQuotes: PriceTrackerMerchantQuote[];
  resaleEstimates: PriceTrackerResaleGrade[];
  regions: {
    region: string;
    streetAvg: number;
    stockNote: string;
  }[];
  monthlyHistory: { month: string; globalAvg: number; shapesPrice: number; newAvg: number; usedAvg: number }[];
}

export const WORLDWIDE_PRICE_TRACKER: PriceTrackerItem[] = [
  {
    id: 'trk_iphone_15_pro',
    name: 'iPhone 15 Pro Titanium',
    brand: 'Apple',
    category: 'iPhones',
    msrp: 999,
    newPriceUsd: 780,
    usedPriceUsd: 548,
    shapesVerifiedPrice: 548,
    globalAvgPrice: 585,
    change30dPct: -2.1,
    high52w: 790,
    low52w: 515,
    storageConfigs: [
      { label: '128GB', multiplier: 0.9 },
      { label: '256GB', multiplier: 1.0 },
      { label: '512GB', multiplier: 1.18 },
      { label: '1TB', multiplier: 1.34 },
    ],
    merchantQuotes: [
      { merchantId: 'shapes_inc', merchantName: 'Shapes Devices', city: 'Lagos · NY', priceUsd: 548, condition: 'Excellent', stock: 'In Stock' },
      { merchantId: 'kibo_optics', merchantName: 'Kibo Optics Studio', city: 'Tokyo · Zurich', priceUsd: 572, condition: 'Mint Open-Box', stock: 'Low Stock' },
      { merchantId: 'volt_grid', merchantName: 'VoltGrid Electronics', city: 'Lagos · London', priceUsd: 560, condition: 'Certified Pre-Owned', stock: 'In Stock' },
    ],
    resaleEstimates: [
      { grade: 'Brand New Sealed', pct: 0.91, note: 'Unactivated warranty' },
      { grade: 'Excellent (92%+ Battery)', pct: 0.82, note: 'Clean frame & screen' },
      { grade: 'Good (85–91% Battery)', pct: 0.72, note: 'Light micro-scratches' },
      { grade: 'Fair', pct: 0.56, note: 'Visible wear / low battery' },
    ],
    regions: [
      { region: 'Lagos / Nigeria', streetAvg: 552, stockNote: 'High Demand' },
      { region: 'North America (US)', streetAvg: 585, stockNote: 'Unlocked eSIM' },
      { region: 'Europe (EU / CH)', streetAvg: 605, stockNote: 'Dual SIM / Physical' },
      { region: 'United Kingdom', streetAvg: 590, stockNote: 'Steady Supply' },
    ],
    monthlyHistory: [
      { month: 'Jan', globalAvg: 695, shapesPrice: 660, newAvg: 890, usedAvg: 645 },
      { month: 'Feb', globalAvg: 682, shapesPrice: 648, newAvg: 875, usedAvg: 632 },
      { month: 'Mar', globalAvg: 668, shapesPrice: 630, newAvg: 860, usedAvg: 618 },
      { month: 'Apr', globalAvg: 655, shapesPrice: 615, newAvg: 845, usedAvg: 605 },
      { month: 'May', globalAvg: 642, shapesPrice: 602, newAvg: 830, usedAvg: 592 },
      { month: 'Jun', globalAvg: 630, shapesPrice: 590, newAvg: 818, usedAvg: 580 },
      { month: 'Jul', globalAvg: 622, shapesPrice: 580, newAvg: 805, usedAvg: 572 },
      { month: 'Aug', globalAvg: 610, shapesPrice: 570, newAvg: 798, usedAvg: 565 },
      { month: 'Sep', globalAvg: 602, shapesPrice: 562, newAvg: 792, usedAvg: 558 },
      { month: 'Oct', globalAvg: 594, shapesPrice: 556, newAvg: 788, usedAvg: 552 },
      { month: 'Nov', globalAvg: 590, shapesPrice: 552, newAvg: 784, usedAvg: 550 },
      { month: 'Dec', globalAvg: 585, shapesPrice: 548, newAvg: 780, usedAvg: 548 },
    ],
  },
  {
    id: 'trk_iphone_16_pro',
    name: 'iPhone 16 Pro Titanium',
    brand: 'Apple',
    category: 'iPhones',
    msrp: 1099,
    newPriceUsd: 1045,
    usedPriceUsd: 890,
    shapesVerifiedPrice: 960,
    globalAvgPrice: 995,
    change30dPct: -1.4,
    high52w: 1120,
    low52w: 880,
    storageConfigs: [
      { label: '128GB', multiplier: 0.91 },
      { label: '256GB', multiplier: 1.0 },
      { label: '512GB', multiplier: 1.16 },
      { label: '1TB', multiplier: 1.32 },
    ],
    merchantQuotes: [
      { merchantId: 'shapes_inc', merchantName: 'Shapes Devices', city: 'Lagos · NY', priceUsd: 960, condition: 'Mint Open-Box', stock: 'In Stock' },
      { merchantId: 'kibo_optics', merchantName: 'Kibo Optics Studio', city: 'Tokyo · Zurich', priceUsd: 985, condition: 'Brand New', stock: 'In Stock' },
    ],
    resaleEstimates: [
      { grade: 'Brand New Sealed', pct: 0.93, note: 'Factory seal intact' },
      { grade: 'Excellent (98%+ Battery)', pct: 0.85, note: 'Low cycles' },
      { grade: 'Good (90%+ Battery)', pct: 0.76, note: 'Minor scuffs' },
      { grade: 'Fair', pct: 0.61, note: 'Cosmetic wear' },
    ],
    regions: [
      { region: 'Lagos / Nigeria', streetAvg: 970, stockNote: 'Ships Nationwide' },
      { region: 'North America (US)', streetAvg: 995, stockNote: 'Unlocked' },
      { region: 'Europe (EU / CH)', streetAvg: 1030, stockNote: 'VAT Included' },
      { region: 'Japan (Tokyo)', streetAvg: 948, stockNote: 'FX Spread' },
    ],
    monthlyHistory: [
      { month: 'Jan', globalAvg: 1085, shapesPrice: 1045, newAvg: 1110, usedAvg: 985 },
      { month: 'Feb', globalAvg: 1072, shapesPrice: 1032, newAvg: 1102, usedAvg: 972 },
      { month: 'Mar', globalAvg: 1060, shapesPrice: 1020, newAvg: 1095, usedAvg: 960 },
      { month: 'Apr', globalAvg: 1052, shapesPrice: 1012, newAvg: 1090, usedAvg: 950 },
      { month: 'May', globalAvg: 1044, shapesPrice: 1004, newAvg: 1082, usedAvg: 940 },
      { month: 'Jun', globalAvg: 1035, shapesPrice: 996, newAvg: 1076, usedAvg: 932 },
      { month: 'Jul', globalAvg: 1028, shapesPrice: 990, newAvg: 1070, usedAvg: 924 },
      { month: 'Aug', globalAvg: 1020, shapesPrice: 982, newAvg: 1065, usedAvg: 916 },
      { month: 'Sep', globalAvg: 1012, shapesPrice: 975, newAvg: 1058, usedAvg: 908 },
      { month: 'Oct', globalAvg: 1006, shapesPrice: 969, newAvg: 1052, usedAvg: 900 },
      { month: 'Nov', globalAvg: 1001, shapesPrice: 964, newAvg: 1048, usedAvg: 895 },
      { month: 'Dec', globalAvg: 995, shapesPrice: 960, newAvg: 1045, usedAvg: 890 },
    ],
  },
  {
    id: 'trk_macbook_pro_14',
    name: 'MacBook Pro 14" M4 Pro',
    brand: 'Apple',
    category: 'MacBooks',
    msrp: 1999,
    newPriceUsd: 1940,
    usedPriceUsd: 1710,
    shapesVerifiedPrice: 1840,
    globalAvgPrice: 1895,
    change30dPct: -0.9,
    high52w: 2040,
    low52w: 1680,
    storageConfigs: [
      { label: '512GB', multiplier: 0.88 },
      { label: '1TB', multiplier: 1.0 },
      { label: '2TB', multiplier: 1.19 },
    ],
    merchantQuotes: [
      { merchantId: 'shapes_inc', merchantName: 'Shapes Devices', city: 'Zurich · Lagos', priceUsd: 1840, condition: 'Certified Pre-Owned', stock: 'In Stock' },
      { merchantId: 'volt_grid', merchantName: 'VoltGrid Electronics', city: 'Lagos · London', priceUsd: 1890, condition: 'Brand New', stock: 'Low Stock' },
    ],
    resaleEstimates: [
      { grade: 'Brand New Sealed', pct: 0.92, note: 'AppleCare eligible' },
      { grade: 'Excellent (<30 Cycles)', pct: 0.84, note: 'Clean XDR panel' },
      { grade: 'Good', pct: 0.74, note: 'Minor palmrest wear' },
      { grade: 'Fair', pct: 0.59, note: 'Heavy cycles / scuffs' },
    ],
    regions: [
      { region: 'Lagos / Nigeria', streetAvg: 1865, stockNote: 'Nationwide Crate' },
      { region: 'North America (US)', streetAvg: 1895, stockNote: 'In Stock' },
      { region: 'Europe (EU / CH)', streetAvg: 1960, stockNote: 'Zurich Lab' },
      { region: 'United Kingdom', streetAvg: 1930, stockNote: 'Low Stock' },
    ],
    monthlyHistory: [
      { month: 'Jan', globalAvg: 1990, shapesPrice: 1930, newAvg: 2020, usedAvg: 1805 },
      { month: 'Feb', globalAvg: 1978, shapesPrice: 1918, newAvg: 2010, usedAvg: 1795 },
      { month: 'Mar', globalAvg: 1968, shapesPrice: 1906, newAvg: 2000, usedAvg: 1782 },
      { month: 'Apr', globalAvg: 1955, shapesPrice: 1895, newAvg: 1990, usedAvg: 1770 },
      { month: 'May', globalAvg: 1945, shapesPrice: 1885, newAvg: 1982, usedAvg: 1762 },
      { month: 'Jun', globalAvg: 1938, shapesPrice: 1878, newAvg: 1974, usedAvg: 1752 },
      { month: 'Jul', globalAvg: 1928, shapesPrice: 1870, newAvg: 1968, usedAvg: 1744 },
      { month: 'Aug', globalAvg: 1920, shapesPrice: 1862, newAvg: 1962, usedAvg: 1738 },
      { month: 'Sep', globalAvg: 1912, shapesPrice: 1855, newAvg: 1956, usedAvg: 1730 },
      { month: 'Oct', globalAvg: 1906, shapesPrice: 1848, newAvg: 1950, usedAvg: 1722 },
      { month: 'Nov', globalAvg: 1900, shapesPrice: 1844, newAvg: 1945, usedAvg: 1715 },
      { month: 'Dec', globalAvg: 1895, shapesPrice: 1840, newAvg: 1940, usedAvg: 1710 },
    ],
  },
  {
    id: 'trk_m11_rangefinder',
    name: 'M-Series Matte Rangefinder + 35mm f/2 ASPH',
    brand: 'Leica / Optics',
    category: 'Cameras',
    msrp: 5600,
    newPriceUsd: 5450,
    usedPriceUsd: 4720,
    shapesVerifiedPrice: 4850,
    globalAvgPrice: 5120,
    change30dPct: +1.8,
    high52w: 5450,
    low52w: 4690,
    storageConfigs: [
      { label: '64GB Internal', multiplier: 1.0 },
      { label: '64GB + 256GB SDXC', multiplier: 1.03 },
    ],
    merchantQuotes: [
      { merchantId: 'kibo_optics', merchantName: 'Kibo Optics Studio', city: 'Tokyo · Zurich', priceUsd: 4850, condition: 'Certified Pre-Owned', stock: 'In Stock' },
      { merchantId: 'shapes_inc', merchantName: 'Shapes Devices', city: 'Zurich · NY', priceUsd: 4920, condition: 'Mint Open-Box', stock: 'Low Stock' },
    ],
    resaleEstimates: [
      { grade: 'Brand New Sealed', pct: 0.95, note: 'Collector box' },
      { grade: 'Excellent', pct: 0.89, note: 'Low shutter count' },
      { grade: 'Good', pct: 0.81, note: 'Light brassing' },
      { grade: 'Fair', pct: 0.68, note: 'Service recommended' },
    ],
    regions: [
      { region: 'North America (US)', streetAvg: 5180, stockNote: 'High Demand' },
      { region: 'Europe (EU / CH)', streetAvg: 4940, stockNote: 'Zurich Direct' },
      { region: 'United Kingdom', streetAvg: 5090, stockNote: 'Limited Stock' },
      { region: 'Japan (Tokyo)', streetAvg: 4780, stockNote: 'FX Spread' },
    ],
    monthlyHistory: [
      { month: 'Jan', globalAvg: 4920, shapesPrice: 4790, newAvg: 5380, usedAvg: 4600 },
      { month: 'Feb', globalAvg: 4980, shapesPrice: 4810, newAvg: 5390, usedAvg: 4620 },
      { month: 'Mar', globalAvg: 5050, shapesPrice: 4840, newAvg: 5410, usedAvg: 4645 },
      { month: 'Apr', globalAvg: 5190, shapesPrice: 4890, newAvg: 5450, usedAvg: 4695 },
      { month: 'May', globalAvg: 5260, shapesPrice: 4920, newAvg: 5480, usedAvg: 4730 },
      { month: 'Jun', globalAvg: 5340, shapesPrice: 4950, newAvg: 5510, usedAvg: 4770 },
      { month: 'Jul', globalAvg: 5280, shapesPrice: 4900, newAvg: 5490, usedAvg: 4745 },
      { month: 'Aug', globalAvg: 5210, shapesPrice: 4880, newAvg: 5475, usedAvg: 4730 },
      { month: 'Sep', globalAvg: 5150, shapesPrice: 4860, newAvg: 5465, usedAvg: 4715 },
      { month: 'Oct', globalAvg: 5080, shapesPrice: 4830, newAvg: 5440, usedAvg: 4690 },
      { month: 'Nov', globalAvg: 5030, shapesPrice: 4820, newAvg: 5435, usedAvg: 4695 },
      { month: 'Dec', globalAvg: 5120, shapesPrice: 4850, newAvg: 5450, usedAvg: 4720 },
    ],
  },
  {
    id: 'trk_auras_headphones',
    name: 'Auras Reference Anodized Wireless Headphones',
    brand: 'Auras Audio',
    category: 'Audio',
    msrp: 799,
    newPriceUsd: 765,
    usedPriceUsd: 615,
    shapesVerifiedPrice: 680,
    globalAvgPrice: 725,
    change30dPct: -2.4,
    high52w: 799,
    low52w: 655,
    storageConfigs: [
      { label: 'Standard', multiplier: 1.0 },
      { label: 'With Balanced Cable', multiplier: 1.08 },
    ],
    merchantQuotes: [
      { merchantId: 'shapes_inc', merchantName: 'Shapes Devices', city: 'Zurich · NY', priceUsd: 680, condition: 'Mint Open-Box', stock: 'In Stock' },
      { merchantId: 'kibo_optics', merchantName: 'Kibo Optics Studio', city: 'Tokyo', priceUsd: 705, condition: 'Brand New', stock: 'In Stock' },
    ],
    resaleEstimates: [
      { grade: 'Brand New Sealed', pct: 0.9, note: 'Unopened' },
      { grade: 'Excellent', pct: 0.8, note: 'Clean earpads' },
      { grade: 'Good', pct: 0.7, note: 'Pad wear' },
      { grade: 'Fair', pct: 0.55, note: 'Scuffs / cable missing' },
    ],
    regions: [
      { region: 'North America (US)', streetAvg: 735, stockNote: 'Widely Traded' },
      { region: 'Europe (EU / CH)', streetAvg: 710, stockNote: 'In Stock' },
      { region: 'United Kingdom', streetAvg: 740, stockNote: 'Ready' },
      { region: 'Japan (Tokyo)', streetAvg: 695, stockNote: 'Retail Parity' },
    ],
    monthlyHistory: [
      { month: 'Jan', globalAvg: 790, shapesPrice: 740, newAvg: 799, usedAvg: 675 },
      { month: 'Feb', globalAvg: 780, shapesPrice: 730, newAvg: 795, usedAvg: 668 },
      { month: 'Mar', globalAvg: 775, shapesPrice: 725, newAvg: 790, usedAvg: 660 },
      { month: 'Apr', globalAvg: 760, shapesPrice: 715, newAvg: 785, usedAvg: 652 },
      { month: 'May', globalAvg: 752, shapesPrice: 710, newAvg: 780, usedAvg: 646 },
      { month: 'Jun', globalAvg: 745, shapesPrice: 700, newAvg: 778, usedAvg: 638 },
      { month: 'Jul', globalAvg: 748, shapesPrice: 695, newAvg: 776, usedAvg: 634 },
      { month: 'Aug', globalAvg: 738, shapesPrice: 690, newAvg: 774, usedAvg: 628 },
      { month: 'Sep', globalAvg: 730, shapesPrice: 688, newAvg: 772, usedAvg: 624 },
      { month: 'Oct', globalAvg: 742, shapesPrice: 692, newAvg: 770, usedAvg: 622 },
      { month: 'Nov', globalAvg: 743, shapesPrice: 685, newAvg: 768, usedAvg: 618 },
      { month: 'Dec', globalAvg: 725, shapesPrice: 680, newAvg: 765, usedAvg: 615 },
    ],
  },
  {
    id: 'trk_monolith_65',
    name: 'Monolith 65% CNC Aluminum Mechanical Board',
    brand: 'Monolith Input',
    category: 'Keyboards',
    msrp: 420,
    newPriceUsd: 390,
    usedPriceUsd: 315,
    shapesVerifiedPrice: 390,
    globalAvgPrice: 418,
    change30dPct: +0.9,
    high52w: 465,
    low52w: 365,
    storageConfigs: [
      { label: 'Barebones', multiplier: 0.82 },
      { label: 'Built + Brass Plate', multiplier: 1.0 },
    ],
    merchantQuotes: [
      { merchantId: 'shapes_inc', merchantName: 'Shapes Devices', city: 'Tokyo · NY', priceUsd: 390, condition: 'Brand New', stock: 'In Stock' },
    ],
    resaleEstimates: [
      { grade: 'Brand New Sealed', pct: 0.92, note: 'Unbuilt kit' },
      { grade: 'Excellent', pct: 0.83, note: 'Lubed stabilizers' },
      { grade: 'Good', pct: 0.72, note: 'Light shine' },
      { grade: 'Fair', pct: 0.56, note: 'Anodizing nicks' },
    ],
    regions: [
      { region: 'North America (US)', streetAvg: 425, stockNote: 'Brass Plate' },
      { region: 'Europe (EU / CH)', streetAvg: 412, stockNote: 'ISO/ANSI' },
      { region: 'United Kingdom', streetAvg: 430, stockNote: 'Low Batch' },
      { region: 'Japan (Tokyo)', streetAvg: 395, stockNote: 'Tuned' },
    ],
    monthlyHistory: [
      { month: 'Jan', globalAvg: 445, shapesPrice: 410, newAvg: 420, usedAvg: 345 },
      { month: 'Feb', globalAvg: 440, shapesPrice: 405, newAvg: 418, usedAvg: 340 },
      { month: 'Mar', globalAvg: 432, shapesPrice: 400, newAvg: 415, usedAvg: 334 },
      { month: 'Apr', globalAvg: 425, shapesPrice: 398, newAvg: 410, usedAvg: 329 },
      { month: 'May', globalAvg: 420, shapesPrice: 395, newAvg: 408, usedAvg: 325 },
      { month: 'Jun', globalAvg: 408, shapesPrice: 388, newAvg: 404, usedAvg: 320 },
      { month: 'Jul', globalAvg: 402, shapesPrice: 385, newAvg: 400, usedAvg: 316 },
      { month: 'Aug', globalAvg: 410, shapesPrice: 389, newAvg: 398, usedAvg: 318 },
      { month: 'Sep', globalAvg: 412, shapesPrice: 390, newAvg: 396, usedAvg: 318 },
      { month: 'Oct', globalAvg: 415, shapesPrice: 392, newAvg: 394, usedAvg: 316 },
      { month: 'Nov', globalAvg: 414, shapesPrice: 388, newAvg: 392, usedAvg: 315 },
      { month: 'Dec', globalAvg: 418, shapesPrice: 390, newAvg: 390, usedAvg: 315 },
    ],
  },
];

export interface CalculatorDevicePreset {
  id: string;
  name: string;
  category: GadgetCategory;
  baseMsrp: number;
  releaseAgeYears: number;
}

export const CALCULATOR_PRESETS: CalculatorDevicePreset[] = [
  {
    id: 'calc_m11',
    name: 'M-Series Matte Rangefinder + 35mm',
    category: 'Cameras',
    baseMsrp: 5600,
    releaseAgeYears: 1,
  },
  {
    id: 'calc_auras',
    name: 'Auras Reference Wireless Headphones',
    category: 'Audio',
    baseMsrp: 799,
    releaseAgeYears: 1,
  },
  {
    id: 'calc_monolith',
    name: 'Monolith 65% CNC Mechanical Board',
    category: 'Keyboards',
    baseMsrp: 420,
    releaseAgeYears: 1,
  },
  {
    id: 'calc_kronos',
    name: 'Kronos Grade-5 Titanium Watch',
    category: 'Wearables',
    baseMsrp: 699,
    releaseAgeYears: 1,
  },
  {
    id: 'calc_handheld',
    name: 'Anodized Slate Handheld 120Hz OLED',
    category: 'Handhelds',
    baseMsrp: 549,
    releaseAgeYears: 1,
  },
  {
    id: 'calc_phone_flagship',
    name: 'Pro Titanium Smartphone (256GB)',
    category: 'Handhelds',
    baseMsrp: 1099,
    releaseAgeYears: 1,
  },
];
