export type DiamondType = 'natural' | 'lab-grown';
export type ProductCategory = 'diamond' | 'jewelry';
export type JewelryType = 'ring' | 'earrings' | 'pendant' | 'bracelet' | null;
export type AvailabilityStatus = 'available' | 'reserved' | 'sold';
export type UserRole = 'super_admin' | 'manager' | 'staff' | 'customer';
export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'insured_transit'
  | 'delivered'
  | 'refunded'
  | 'cancelled';

export interface DiamondItem {
  id: number;
  sku: string;
  title: string;
  slug: string;
  description: string;
  category: ProductCategory;
  jewelryType: JewelryType;
  metalOptions: string[];
  type: DiamondType;
  shape: string;
  carat: number;
  cut: string;
  color: string;
  clarity: string;
  polish: string;
  symmetry: string;
  fluorescence: string;
  measurements: string;
  tablePct: number;
  depthPct: number;
  certLab: string;
  certNumber: string;
  certUrl: string;
  price: number;
  salePrice: number | null;
  stockQty: number;
  status: AvailabilityStatus;
  origin: string;
  images: string[];
  video360Url: string | null;
  featured: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DiamondFilterState {
  type: 'all' | DiamondType;
  category: 'all' | ProductCategory;
  jewelryType: string;
  shapes: string[];
  caratMin: number;
  caratMax: number;
  priceMin: number;
  priceMax: number;
  cuts: string[];
  colors: string[];
  clarities: string[];
  certLabs: string[];
  search: string;
  sortBy: 'featured' | 'price_asc' | 'price_desc' | 'carat_desc' | 'newest';
}

export interface BespokeSettingOption {
  id: string;
  name: string;
  subtitle: string;
  description: string;
  basePrice: number;
  bandWidthMm: number;
  prongStyle: string;
  pavéCarat?: number;
}

export interface CartItem {
  diamond: DiamondItem;
  quantity: number;
  selectedMetal?: string;
  bespokeSettingId?: string;
  bespokeSettingName?: string;
  bespokeSettingPrice?: number;
}

export interface Coupon {
  id: number;
  code: string;
  discountType: 'percent' | 'fixed';
  discountValue: number;
  minOrder: number;
  active: boolean;
  usesCount: number;
  maxUses: number | null;
}

export interface OrderLineItem {
  diamondId: number;
  sku: string;
  title: string;
  type: DiamondType;
  shape: string;
  carat: number;
  selectedMetal?: string;
  unitPrice: number;
  quantity: number;
}

export interface OrderRecord {
  id: number;
  orderNumber: string;
  userId: number | null;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: string;
  city: string;
  country: string;
  postalCode: string;
  subtotal: number;
  discount: number;
  tax: number;
  shippingCost: number;
  total: number;
  couponCode: string | null;
  status: OrderStatus;
  paymentMethod: string;
  items: OrderLineItem[];
  createdAt: string;
}

export interface UserProfile {
  id: number;
  email: string;
  name: string;
  role: UserRole;
  phone: string;
  createdAt: string;
}

export interface CustomerAddress {
  id: number;
  userId: number;
  label: string;
  recipient: string;
  line1: string;
  city: string;
  country: string;
  postalCode: string;
  isDefault: boolean;
}

export interface ConsultationRecord {
  id: number;
  diamondId: number | null;
  diamondTitle?: string;
  name: string;
  email: string;
  phone: string;
  preferredDate: string;
  notes: string;
  status: 'new' | 'scheduled' | 'completed';
  createdAt: string;
}

export interface AttributeRecord {
  id: number;
  groupName: 'shape' | 'color' | 'clarity' | 'cut' | 'lab' | 'metal';
  value: string;
  sortOrder: number;
}

export interface CollectionRecord {
  id: number;
  name: string;
  slug: string;
  description: string;
  typeFilter: string;
  active: boolean;
}

export interface TestimonialItem {
  id: string;
  author: string;
  role: string;
  location: string;
  quote: string;
  piece: string;
}

export interface SiteSettings {
  storeName: string;
  tagline: string;
  contactEmail: string;
  contactPhone: string;
  whatsappNumber: string;
  address: string;
  currency: 'USD' | 'EUR' | 'GBP';
  currencySymbol: string;
  taxRate: number;
  freeShippingThreshold: number;
  shippingFlatRate: number;
  seoTitle: string;
  seoDescription: string;
  heroTitle: string;
  heroSubtitle: string;
  heroCta: string;
  heroImage: string;
  bannerText: string;
  bannerActive: boolean;
  testimonials: TestimonialItem[];
}

export type AppRoute =
  | 'home'
  | 'catalog'
  | 'natural'
  | 'lab-grown'
  | 'jewelry'
  | 'ring-builder'
  | 'product'
  | 'compare'
  | 'education'
  | 'checkout'
  | 'account'
  | 'track-order'
  | 'contact'
  | 'faq'
  | 'policy'
  | 'admin';
