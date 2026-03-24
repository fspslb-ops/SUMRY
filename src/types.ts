export type UserRole = 'admin' | 'sales' | 'guest';

export interface UserProfile {
  uid: string;
  email: string;
  role: UserRole;
  name: string;
}

export interface Product {
  id: string;
  name: string;
  model: string;
  price: number;
  discount: number; // 0-100
  description: string;
  imageUrl?: string;
  datasheetUrl?: string;
  manualUrl?: string;
  isBundle: boolean;
  bundleItems?: string[]; // IDs of products in bundle
  category?: string; // e.g., 'Inverter', 'Battery'
  subcategory?: string; // e.g., '12V', '24V', '48V'
  series?: string; // e.g., 'EP Series', 'NEXT Series'
  hidden?: boolean;
  isFeatured?: boolean;
  availability?: 'In Stock' | 'Out of Stock' | 'Coming Soon' | 'Limited Stock';
}

export interface QuotationItem {
  productId: string;
  quantity: number;
  priceAtTime: number;
  discountAtTime: number;
}

export type QuotationStatus = 'pending' | 'reviewed' | 'accepted' | 'in-progress' | 'received' | 'rejected';

export interface Quotation {
  id: string;
  salespersonId: string;
  salespersonEmail: string;
  salespersonName: string;
  customerName: string;
  companyName?: string;
  phoneNumber?: string;
  address?: string;
  location?: {
    lat: number;
    lng: number;
  };
  items: QuotationItem[];
  totalBeforeExtra: number;
  extraDiscount?: number; // 0-100
  status: QuotationStatus;
  adminNotes?: string;
  createdAt: any; // Timestamp
}

export interface Warranty {
  id: string;
  serialNumber: string;
  productName: string;
  customerName: string;
  expiryDate: any; // Timestamp
  status: 'valid' | 'expired';
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string;
    email?: string;
    emailVerified?: boolean;
    isAnonymous?: boolean;
    tenantId?: string;
    providerInfo: {
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }[];
  }
}
