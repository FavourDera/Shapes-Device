export const CATEGORIES = [
  'Audio',
  'Cameras',
  'Keyboards',
  'Wearables',
  'Handhelds',
  'Accessories',
] as const;

export type GadgetCategory = (typeof CATEGORIES)[number];

export const DEVICE_SUBCATEGORIES = [
  'All Devices',
  'iPhones',
  'Androids',
  'MacBooks',
  'Windows',
  'Cameras',
  'Electronics',
  'Audio',
  'Keyboards',
  'Wearables',
  'Handhelds',
] as const;

export type DeviceSubcategoryFilter = (typeof DEVICE_SUBCATEGORIES)[number];

export type GadgetSubcategory = Exclude<DeviceSubcategoryFilter, 'All Devices'> | 'Accessories';

export const PRODUCT_SUBCATEGORIES: GadgetSubcategory[] = [
  'iPhones',
  'Androids',
  'MacBooks',
  'Windows',
  'Cameras',
  'Electronics',
  'Audio',
  'Keyboards',
  'Wearables',
  'Handhelds',
  'Accessories',
];

export const CONDITIONS = [
  'Brand New',
  'Mint Open-Box',
  'Certified Pre-Owned',
  'Refurbished',
] as const;

export type GadgetCondition = (typeof CONDITIONS)[number];

export type UserRole = 'customer' | 'merchant' | 'admin';

export type SellRequestStatus =
  | 'submitted'
  | 'reviewing'
  | 'offer_sent'
  | 'accepted'
  | 'relisted'
  | 'declined';

export type OrderStatus =
  | 'reserved'
  | 'confirmed'
  | 'shipped'
  | 'completed'
  | 'cancelled';

// Volumetric bounds synchronized with firebase-blueprint.json
export const FIELD_LIMITS = {
  idMax: 128,
  titleMin: 3,
  titleMax: 100,
  captionMin: 5,
  captionMax: 600,
  descriptionMin: 10,
  descriptionMax: 800,
  commentMax: 400,
  messageMax: 600,
  cityMin: 2,
  cityMax: 100,
  maxSpecs: 5,
  maxSpecLength: 60,
  maxPrice: 250000,
} as const;

export const ID_PATTERN = /^[a-zA-Z0-9_-]+$/;

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
  role: UserRole;
  merchantId?: string;
  referredByCode?: string;
  referredByUid?: string;
  referredByName?: string;
  referredByMerchantId?: string;
  referralChain?: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type ReferralStatus = 'active' | 'redeemed' | 'revoked';

export interface ReferralCode {
  code: string;
  issuerUid: string;
  issuerName: string;
  issuerMerchantId: string;
  issuerStoreName: string;
  status: ReferralStatus;
  note?: string;
  redeemedByUid?: string;
  redeemedByName?: string;
  redeemedMerchantId?: string;
  redeemedStoreName?: string;
  redeemedAt?: unknown;
  createdAt?: unknown;
}

export interface SharePayload {
  title: string;
  text: string;
  url: string;
  price?: number;
  merchantName?: string;
  imageUrl?: string;
}

export interface MerchantLocation {
  id: string;
  name: string;
  city: string;
  address: string;
  hours: string;
  phone: string;
  services: string[];
}

export interface MerchantVideo {
  id: string;
  merchantId: string;
  title: string;
  summary: string;
  duration: string;
  thumbnailUrl: string;
  videoUrl?: string;
  linkedPostId?: string;
  viewsCount: number;
  publishedAt: string;
}

export interface CommunityPriceItem {
  id: string;
  category?: string;
  model: string;
  condition: string;
  spec: string;
  price: number;
  availability: 'In Stock' | 'Low Stock' | 'Pre-Order';
}

export interface MerchantCommunityPost {
  id: string;
  merchantId: string;
  type: 'text' | 'price_list';
  title: string;
  body: string;
  postedAt: string;
  priceItems?: CommunityPriceItem[];
}

export interface MerchantStore {
  id: string;
  ownerUid: string;
  storeName: string;
  handle: string;
  city: string;
  specialty: string;
  bio: string;
  commissionRate: number;
  turnaroundDays: number;
  status: 'verified' | 'suspended';
  listingsCount: number;
  createdAt?: unknown;
  logoText?: string;
  accentColor?: string;
  legalName?: string;
  founded?: string;
  headquarters?: string;
  supportEmail?: string;
  warranty?: string;
  returnPolicy?: string;
  consignmentTerms?: string;
  referredByCode?: string;
  referredByUid?: string;
  referredByName?: string;
  referredByMerchantId?: string;
  referralChain?: string[];
  rulesAndRegulations?: string[];
  locations?: MerchantLocation[];
  videos?: MerchantVideo[];
  communityPosts?: MerchantCommunityPost[];
  ratingAvg?: number;
  reviewsCount?: number;
  shipsNationwide?: boolean;
}

export interface GadgetPost {
  id: string;
  merchantId: string;
  merchantName: string;
  merchantHandle: string;
  authorUid: string;
  title: string;
  caption: string;
  category: GadgetCategory;
  subcategory?: string;
  condition: GadgetCondition;
  price: number;
  imageUrl: string;
  specs: string[];
  visibility: 'public' | 'sold' | 'archived';
  likesCount: number;
  commentsCount: number;
  relistedFromRequestId?: string;
  originalSellerName?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
  isDemoLocal?: boolean;
  isCmsManaged?: boolean;
}

export interface PostComment {
  id: string;
  postId: string;
  authorUid: string;
  authorName: string;
  authorRole: UserRole;
  text: string;
  createdAt?: unknown;
}

export interface GadgetReel {
  id: string;
  merchantId: string;
  merchantName: string;
  merchantHandle: string;
  authorUid: string;
  title: string;
  caption: string;
  category: GadgetCategory;
  subcategory?: string;
  price: number;
  durationSec: number;
  posterUrl: string;
  videoUrl?: string;
  mediaType?: 'image' | 'video';
  audioTrack: string;
  linkedPostId?: string;
  visibility: 'public' | 'archived';
  likesCount: number;
  viewsCount: number;
  createdAt?: unknown;
  isDemoLocal?: boolean;
  isCmsManaged?: boolean;
}

export interface SellRequest {
  id: string;
  customerUid: string;
  customerName: string;
  merchantId: string;
  merchantOwnerUid: string;
  merchantName: string;
  gadgetTitle: string;
  category: GadgetCategory;
  subcategory?: string;
  condition: GadgetCondition;
  askingPrice: number;
  merchantOfferPrice?: number;
  description: string;
  referenceImageUrl?: string;
  status: SellRequestStatus;
  relistedPostId?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SellMessage {
  id: string;
  requestId: string;
  senderUid: string;
  senderName: string;
  senderRole: 'customer' | 'merchant';
  text: string;
  createdAt?: unknown;
}

export type CurrencyCode = 'NGN' | 'USD';
export type RequestCondition =
  | 'Brand New'
  | 'Excellent'
  | 'Good'
  | 'Fair'
  | 'Mint Open-Box'
  | 'Certified Pre-Owned';

export type GadgetRequestStatus = 'open' | 'offer_accepted' | 'closed';

export interface GadgetRequest {
  id: string;
  customerUid: string;
  customerName: string;
  modelTitle: string;
  category: string;
  storage: string;
  condition: RequestCondition | string;
  budget: number;
  currency: CurrencyCode;
  deliveryCity: string;
  notes?: string;
  status: GadgetRequestStatus;
  acceptedOfferId?: string;
  offersCount: number;
  createdAt?: unknown;
  updatedAt?: unknown;
  isDemoLocal?: boolean;
}

export type GadgetOfferStatus = 'pending' | 'accepted' | 'declined';

export interface GadgetOffer {
  id: string;
  requestId: string;
  merchantId: string;
  merchantOwnerUid: string;
  merchantName: string;
  merchantCity: string;
  price: number;
  currency: CurrencyCode;
  condition: string;
  deliveryEta: string;
  warrantyNote?: string;
  message: string;
  status: GadgetOfferStatus;
  createdAt?: unknown;
  isDemoLocal?: boolean;
}

export type EnquiryStatus = 'new' | 'contacted' | 'offer_sent' | 'won' | 'closed';
export type EnquirySource = 'price_list' | 'storefront' | 'product';

export interface MerchantEnquiry {
  id: string;
  customerUid: string;
  customerName: string;
  merchantId: string;
  merchantOwnerUid: string;
  merchantName: string;
  source: EnquirySource;
  itemCategory?: string;
  itemModel: string;
  itemSpec?: string;
  itemPrice?: number;
  currency: CurrencyCode;
  deliveryCity: string;
  message: string;
  status: EnquiryStatus;
  merchantReply?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MerchantReview {
  id: string;
  merchantId: string;
  authorUid: string;
  authorName: string;
  rating: number;
  comment: string;
  verifiedBuyer?: boolean;
  createdAt?: unknown;
  isDemoLocal?: boolean;
}

export interface GadgetOrder {
  id: string;
  buyerUid: string;
  buyerName: string;
  merchantId: string;
  merchantOwnerUid: string;
  merchantName: string;
  postId: string;
  itemTitle: string;
  itemImageUrl: string;
  price: number;
  shippingCity: string;
  status: OrderStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type CmsArticleTag = 'Logistics' | 'Lab Note' | 'Market Index' | 'Firmware' | 'Announcement';

export interface CmsArticle {
  id: string;
  tag: CmsArticleTag;
  title: string;
  summary: string;
  body: string;
  imageUrl: string;
  videoUrl?: string;
  date: string;
  readTime: string;
  visibility: 'public' | 'draft';
  createdAt?: string;
  updatedAt?: string;
}

export interface CmsPageContent {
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

export interface CmsMediaAsset {
  id: string;
  title: string;
  kind: 'image' | 'video' | 'document';
  mimeType: string;
  url: string;
  sizeBytes: number;
  uploadedBy: string;
  createdAt: string;
}

export interface CmsCustomerSubmission {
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

export interface LostDeviceReport {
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

export type FeedScope = 'all' | 'market';
export type MarketTab = 'all' | 'devices' | 'accessories';

export interface SellPrefill {
  gadgetTitle: string;
  category: GadgetCategory;
  condition: GadgetCondition;
  askingPrice: number;
  description: string;
}

export type ActiveView =
  | 'profile'
  | 'feed'
  | 'product_viewer'
  | 'news'
  | 'delivery'
  | 'price_tracker'
  | 'calculator'
  | 'tracking'
  | 'request_gadget'
  | 'reels'
  | 'stores'
  | 'sell'
  | 'studio'
  | 'ai';
