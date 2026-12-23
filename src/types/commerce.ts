export type AdminRole =
  | 'super_admin'
  | 'store_manager'
  | 'product_manager'
  | 'order_manager'
  | 'marketing_manager'
  | 'customer_support';

export type OrderStatus =
  | 'Pending'
  | 'Confirmed'
  | 'Processing'
  | 'Packed'
  | 'Shipped'
  | 'Delivered'
  | 'Cancelled'
  | 'Returned';

export type LeadSource =
  | 'contact_form'
  | 'whatsapp'
  | 'instagram'
  | 'manual'
  | 'newsletter';

export type LeadStatus =
  | 'New'
  | 'Contacted'
  | 'Interested'
  | 'Follow-up'
  | 'Converted'
  | 'Lost';

export type SectionType =
  | 'announcement'
  | 'hero'
  | 'image_slider'
  | 'featured_collections'
  | 'shop_by_category'
  | 'new_arrivals'
  | 'best_sellers'
  | 'trending_products'
  | 'promo_banner'
  | 'brand_story'
  | 'atelier_3d'
  | 'flagship_map'
  | 'lookbook_gallery'
  | 'instagram_feed'
  | 'testimonials'
  | 'newsletter'
  | 'rich_content'
  | 'faq_accordion';

export interface FlagshipLocation {
  id: string;
  name: string;
  city: string;
  address: string;
  phone: string;
  hours: string;
  lat: number;
  lng: number;
  services: string[];
}

export interface StoreSettings {
  brandName: string;
  tagline: string;
  description: string;
  logoUrl: string;
  faviconUrl: string;
  contactEmail: string;
  contactPhone: string;
  whatsappNumber: string;
  currency: string;
  currencySymbol: string;
  freeShippingThreshold: number;
  shippingFee: number;
  announcementEnabled: boolean;
  announcementText: string;
  announcementLink: string;
  socialLinks: {
    instagram: string;
    pinterest: string;
    tiktok: string;
  };
  flagshipLocations: FlagshipLocation[];
  paymentConfig: {
    codEnabled: boolean;
    razorpayEnabled: boolean;
    razorpayConfigured: boolean;
  };
  crmIntegrations: {
    whatsappConfigured: boolean;
    emailConfigured: boolean;
    shippingProvider: string;
    googleAnalyticsId: string;
  };
  globalSeo: {
    titleTemplate: string;
    defaultTitle: string;
    defaultDescription: string;
    ogImage: string;
    canonicalBase: string;
    enableProductSchema: boolean;
    enableBreadcrumbSchema: boolean;
  };
  robotsTxt: string;
}

export interface ThemeSettings {
  presetId: string;
  presetName: string;
  mode: 'light' | 'dark';
  colors: {
    bg: string;
    surface: string;
    border: string;
    text: string;
    muted: string;
    primary: string;
    primaryFg: string;
    accent: string;
  };
  typography: {
    displayFont: string;
    bodyFont: string;
    baseSizePx: number;
    headingScale: number;
  };
  layout: {
    borderRadiusPx: number;
    containerMaxWidthPx: number;
    sectionSpacingPx: number;
    shadowStyle: 'none' | 'subtle' | 'editorial';
    headerStyle: 'minimal' | 'centered' | 'editorial';
    footerStyle: 'columns' | 'minimal' | 'atelier';
    productCardStyle: 'editorial' | 'bordered' | 'minimal';
    buttonStyle: 'solid' | 'outline' | 'underline';
    navStyle: 'clean' | 'mega';
    popupStyle: 'slideover' | 'centered';
    formStyle: 'underline' | 'bordered';
  };
}

export interface SectionStyle {
  backgroundColor?: string;
  backgroundImage?: string;
  textColor?: string;
  paddingY?: number;
  paddingX?: number;
  maxWidth?: 'full' | 'container' | 'narrow';
  minHeight?: number;
  columns?: number;
  imagePosition?: 'left' | 'right' | 'center' | 'background';
  alignment?: 'left' | 'center' | 'right';
  fontFamily?: 'display' | 'body';
}

export interface SectionResponsive {
  hideOnMobile?: boolean;
  hideOnTablet?: boolean;
  mobileColumns?: number;
  tabletColumns?: number;
}

export interface PageSection {
  id: string;
  type: SectionType;
  label: string;
  visible: boolean;
  order: number;
  content: Record<string, any>;
  style: SectionStyle;
  responsive: SectionResponsive;
}

export interface DynamicPage {
  id: string;
  slug: string;
  title: string;
  template: 'home' | 'catalog' | 'editorial' | 'policy' | 'custom' | 'contact' | 'faq' | 'blog';
  status: 'draft' | 'published';
  isSystem: boolean;
  seo: {
    metaTitle: string;
    metaDescription: string;
    canonicalUrl?: string;
    ogImage?: string;
  };
  sections: PageSection[];
  updatedAt: string;
}

export interface MenuItem {
  id: string;
  label: string;
  href: string;
  type: 'page' | 'category' | 'collection' | 'custom';
  isMegaMenu?: boolean;
  children?: {
    id: string;
    label: string;
    href: string;
    description?: string;
  }[];
}

export interface NavigationMenu {
  id: string;
  key: 'header' | 'footer' | 'mobile' | string;
  name: string;
  items: MenuItem[];
}

export interface SiteVersion {
  id: string;
  versionNumber: number;
  label: string;
  author: string;
  note: string;
  createdAt: string;
  snapshot: {
    storeSettings: StoreSettings;
    themeSettings: ThemeSettings;
    pages: DynamicPage[];
    menus: NavigationMenu[];
  };
}

export interface ProductVariant {
  id: string;
  size: string;
  color: string;
  colorHex: string;
  sku: string;
  stock: number;
  priceOverride?: number;
}

export interface Product {
  id: string;
  title: string;
  sku: string;
  slug: string;
  shortDescription: string;
  description: string;
  fabricDetails: string;
  careInstructions: string;
  images: string[];
  videoUrl?: string;
  category: string;
  collection: string;
  variants: ProductVariant[];
  regularPrice: number;
  salePrice?: number;
  lowStockThreshold: number;
  tags: string[];
  featured: boolean;
  newArrival: boolean;
  bestSeller: boolean;
  trending: boolean;
  status: 'active' | 'draft' | 'archived';
  seo: {
    metaTitle: string;
    metaDescription: string;
  };
  rating: number;
  reviewCount: number;
  createdAt: string;
}

export interface CategoryItem {
  id: string;
  name: string;
  slug: string;
  description: string;
  image: string;
  featured: boolean;
}

export interface CollectionItem {
  id: string;
  name: string;
  slug: string;
  season: string;
  description: string;
  image: string;
  featured: boolean;
}

export interface OrderItem {
  productId: string;
  title: string;
  sku: string;
  image: string;
  size: string;
  color: string;
  quantity: number;
  unitPrice: number;
}

export interface Order {
  id: string;
  orderNumber: string;
  invoiceNumber: string;
  customerId?: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: {
    line1: string;
    line2?: string;
    city: string;
    state: string;
    postalCode: string;
    country: string;
    lat?: number;
    lng?: number;
  };
  items: OrderItem[];
  subtotal: number;
  discount: number;
  couponCode?: string;
  giftCardCode?: string;
  shippingFee: number;
  total: number;
  paymentMethod: 'COD' | 'Razorpay';
  paymentStatus: 'pending' | 'paid' | 'refunded' | 'failed';
  status: OrderStatus;
  timeline: {
    status: string;
    timestamp: string;
    note: string;
    actor: string;
  }[];
  returnRequest?: {
    status: 'none' | 'requested' | 'approved' | 'completed' | 'rejected';
    type: 'return' | 'exchange';
    reason: string;
    requestedAt: string;
  };
  refundAmount?: number;
  notes?: string;
  createdAt: string;
}

export interface CustomerAddress {
  id: string;
  label: string;
  line1: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
}

export interface Customer {
  id: string;
  name: string;
  email: string;
  phone: string;
  addresses: CustomerAddress[];
  totalSpend: number;
  orderCount: number;
  avgOrderValue: number;
  clv: number;
  lastPurchaseDate?: string;
  abandonedCartValue?: number;
  notes: { id: string; text: string; createdAt: string; author: string }[];
  tags: string[];
  loyaltyPoints: number;
  birthday?: string;
  createdAt: string;
}

export interface CustomerSegment {
  id: string;
  name: string;
  description: string;
  isSystem: boolean;
  rules: {
    minSpend?: number;
    minOrders?: number;
    maxOrders?: number;
    inactiveDays?: number;
    abandonedCartOnly?: boolean;
    tag?: string;
  };
}

export interface Lead {
  id: string;
  name: string;
  email: string;
  phone: string;
  source: LeadSource;
  status: LeadStatus;
  assignedTo: string;
  followUpDate?: string;
  message: string;
  notes: string[];
  activities: {
    id: string;
    type: string;
    text: string;
    createdAt: string;
    actor: string;
  }[];
  createdAt: string;
}

export interface AutomationTemplate {
  id: string;
  name: string;
  channel: 'whatsapp' | 'email';
  trigger:
    | 'order_placed'
    | 'order_shipped'
    | 'abandoned_cart'
    | 'birthday'
    | 'promotional'
    | 'lead_followup';
  subject?: string;
  body: string;
  active: boolean;
  updatedAt: string;
}

export interface Coupon {
  id: string;
  code: string;
  type: 'percentage' | 'fixed' | 'product' | 'collection';
  value: number;
  targetName?: string;
  minOrder: number;
  maxUses: number;
  usedCount: number;
  active: boolean;
  expiresAt: string;
}

export interface Campaign {
  id: string;
  name: string;
  type: 'flash_sale' | 'festival' | 'newsletter' | 'referral' | 'loyalty' | 'gift_card';
  status: 'active' | 'scheduled' | 'ended';
  budget: number;
  revenueGenerated: number;
  conversions: number;
  impressions: number;
  startDate: string;
  endDate: string;
  description: string;
}

export interface GiftCard {
  id: string;
  code: string;
  initialBalance: number;
  currentBalance: number;
  recipientEmail: string;
  active: boolean;
  createdAt: string;
}

export interface BlogPost {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  content: string;
  coverImage: string;
  author: string;
  category: string;
  readTime: string;
  publishedAt: string;
  status: 'published' | 'draft';
}

export interface Review {
  id: string;
  productId: string;
  customerName: string;
  rating: number;
  title: string;
  comment: string;
  verified: boolean;
  createdAt: string;
}

export interface MediaAsset {
  id: string;
  name: string;
  url: string;
  type: 'image' | 'video';
  folder: string;
  altText: string;
  dimensions?: string;
  uploadedAt: string;
}

export interface AdminUserPublic {
  id: string;
  name: string;
  email: string;
  role: AdminRole;
  active: boolean;
  lastLoginAt?: string;
}

export interface AuditLog {
  id: string;
  actorEmail: string;
  actorRole: string;
  action: string;
  entity: string;
  entityId?: string;
  summary: string;
  createdAt: string;
}

export interface StorefrontBootstrap {
  storeSettings: StoreSettings;
  themeSettings: ThemeSettings;
  pages: DynamicPage[];
  menus: NavigationMenu[];
  products: Product[];
  categories: CategoryItem[];
  collections: CollectionItem[];
  blogPosts: BlogPost[];
  reviews: Review[];
  activeCoupons: { code: string; type: string; value: number; minOrder: number }[];
  databaseMode: 'mongodb' | 'local-store';
}

export interface AdminBootstrap {
  published: {
    storeSettings: StoreSettings;
    themeSettings: ThemeSettings;
    pages: DynamicPage[];
    menus: NavigationMenu[];
  };
  draft: {
    storeSettings: StoreSettings;
    themeSettings: ThemeSettings;
    pages: DynamicPage[];
    menus: NavigationMenu[];
  };
  versions: SiteVersion[];
  products: Product[];
  categories: CategoryItem[];
  collections: CollectionItem[];
  orders: Order[];
  customers: Customer[];
  segments: CustomerSegment[];
  leads: Lead[];
  automationTemplates: AutomationTemplate[];
  coupons: Coupon[];
  campaigns: Campaign[];
  giftCards: GiftCard[];
  blogPosts: BlogPost[];
  reviews: Review[];
  mediaLibrary: MediaAsset[];
  adminUsers: AdminUserPublic[];
  auditLogs: AuditLog[];
  databaseMode: 'mongodb' | 'local-store';
}
