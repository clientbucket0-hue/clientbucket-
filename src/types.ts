export type Language = 'en' | 'ml' | 'hi';
export type SurfaceMode = 'mix' | 'sand' | 'paper' | 'lilac' | 'custom';
export type StoreInteriorTheme = 'sand' | 'paper' | 'lilac';
export type StoreStatus = 'approved' | 'hold' | 'removed' | 'banned';
export type ReviewStatus = 'approved' | 'hold' | 'removed';
export type ReportStatus = 'open' | 'resolved' | 'dismissed';
export type FileKind = 'document' | 'image' | 'filter' | 'export';
export type BargainStatus =
  | 'pending'
  | 'approved'
  | 'rejected'
  | 'countered'
  | 'accepted'
  | 'declined';

export const STORE_CATEGORIES = [
  'Spices & Food',
  'Ceramics & Home',
  'Textiles & Apparel',
  'Audio & Tech',
  'Botanicals & Care',
  'Stationery & Leather',
  'Art & Books',
  'Crafts & Gifts',
] as const;

export const COUNTRIES = [
  'India',
  'Japan',
  'Portugal',
  'Denmark',
  'United Kingdom',
  'United States',
  'Germany',
  'UAE',
  'Australia',
  'Canada',
] as const;

export interface StoreItem {
  id: string;
  name: string;
  price: number;
  currency: string;
  description: string;
  categoryClip: string;
  imageUrl?: string;
  imageUrls?: string[];
}

export interface Store {
  id: string;
  ownerId: string;
  ownerName: string;
  name: string;
  tagline: string;
  description: string;
  category: string;
  country: string;
  region?: string;
  imageUrl?: string;
  accentColor?: string;
  interiorTheme: StoreInteriorTheme;
  contactEmail?: string;
  contactPhone?: string;
  websiteUrl?: string;
  socialHandle?: string;
  hasOfflineStore: boolean;
  locationAddress?: string;
  locationCity?: string;
  locationLat?: number;
  locationLng?: number;
  items?: StoreItem[];
  categoryClips?: string[];
  status: StoreStatus;
  aiRiskReason?: string;
  aiMatchedSkill?: string;
  ageConfirmedOver12: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
  isShowcase?: boolean;
}

export interface Review {
  id: string;
  storeId: string;
  authorId: string;
  authorName: string;
  rating: number;
  comment: string;
  imageUrl?: string;
  status: ReviewStatus;
  aiRiskReason?: string;
  aiMatchedSkill?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Report {
  id: string;
  targetType: 'store' | 'review';
  targetId: string;
  targetName: string;
  reason: string;
  details?: string;
  reporterId: string;
  status: ReportStatus;
  createdAt?: unknown;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  preferredLanguage: Language;
  preferredSurface: SurfaceMode;
  ageConfirmedOver12: boolean;
  country?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserFile {
  id: string;
  ownerId: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  fileKind: FileKind;
  storageUrl?: string;
  storagePath?: string;
  contentPreview?: string;
  createdAt?: unknown;
}

export interface AiSkill {
  id: string;
  name: string;
  category: string;
  isHero: boolean;
  description: string;
  playbookRule: string;
  defaultAction: 'approve' | 'hold' | 'remove' | 'ask_admin';
  keywords?: string[];
  examplesCount: number;
  source: 'core' | 'learned';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AiDecision {
  id: string;
  targetType: 'store' | 'review' | 'question';
  targetId: string;
  targetName: string;
  category: string;
  contentSnippet?: string;
  routedSkillName?: string;
  aiRecommendation?: string;
  adminQuestion?: string;
  adminDecision: 'pending' | 'approve' | 'hold' | 'remove' | 'ban';
  adminNote?: string;
  learnedSkillName?: string;
  ownerId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PlaybookFlowchart {
  playbookTitle: string;
  playbookSummary: string;
  heroSkillRule: string;
  flowchartSteps: Array<{
    id: string;
    label: string;
    detail: string;
    nextAction: string;
  }>;
  recommendedSkills: Array<{
    name: string;
    category: string;
    description: string;
    playbookRule: string;
    defaultAction: 'approve' | 'hold' | 'remove' | 'ask_admin';
    keywords: string[];
  }>;
}

export interface BargainMessage {
  id: string;
  bargainId: string;
  senderId: string;
  messageType: 'offer' | 'counter' | 'accept' | 'reject' | 'decline' | 'note';
  price?: number;
  body: string;
  createdAt?: unknown;
}

export interface BargainOffer {
  id: string;
  storeId: string;
  storeName: string;
  productId: string;
  productName: string;
  productImageUrl?: string;
  currency: string;
  originalPrice: number;
  buyerId: string;
  buyerName: string;
  sellerId: string;
  sellerName: string;
  offeredPrice: number;
  counterPrice?: number;
  message: string;
  sellerNote?: string;
  messages?: BargainMessage[];
  status: BargainStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

