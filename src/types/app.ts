export const SUPER_ADMIN_EMAIL = 'boconglam@gmail.com';

export const FIELD_LIMITS = {
  ID_MAX: 128,
  NAME_MAX: 120,
  ADDRESS_MAX: 250,
  PHONE_MAX: 20,
  DESC_MAX: 400,
  NOTE_MAX: 300,
  CODE_MAX: 32,
  SKU_MAX: 40,
} as const;

export type UserRole = 'super_admin' | 'admin' | 'staff' | 'cashier' | 'accountant' | 'customer';
export type RequestedRole = 'admin' | 'staff' | 'cashier' | 'accountant' | 'customer';
export type ApprovalStatus = 'approved' | 'pending' | 'rejected';
export type AuthProviderType = 'google' | 'apple';
export type LoyaltyTier = 'Thành viên' | 'Bạc' | 'Vàng' | 'Kim Cương';

export type ProductCategory = 'Món chính' | 'Đồ uống' | 'Tráng miệng' | 'Combo';
export type OrderType = 'delivery' | 'pickup';
export type PaymentMethod = 'qr' | 'cod';
export type PaymentStatus = 'pending' | 'paid';
export type OrderStatus = 'pending' | 'preparing' | 'delivering' | 'completed' | 'cancelled';

export interface Branch {
  id: string;
  name: string;
  address: string;
  phone: string;
  openHours: string;
  status: 'active' | 'paused';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Product {
  id: string;
  sku: string;
  name: string;
  category: ProductCategory;
  description: string;
  price: number;
  pointsReward: number;
  imageUrl?: string;
  qrPayload: string;
  isAvailable: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Reward {
  id: string;
  title: string;
  description: string;
  pointsCost: number;
  discountAmount: number;
  type: 'voucher' | 'free_item';
  active: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  phone?: string;
  address?: string;
  provider: AuthProviderType;
  role: UserRole;
  requestedRole: RequestedRole;
  approvalStatus: ApprovalStatus;
  branchId?: string;
  inviteId?: string;
  isLoyaltyMember: boolean;
  loyaltyPoints: number;
  totalSpent: number;
  tier: LoyaltyTier;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type StaffAssignableRole = 'admin' | 'staff' | 'cashier' | 'accountant';

export interface StaffInvite {
  id: string;
  email: string;
  displayName: string;
  phone?: string;
  assignedRole: StaffAssignableRole;
  branchId: string;
  status: 'pending_login' | 'activated';
  invitedBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface OrderItem {
  productId: string;
  sku: string;
  name: string;
  price: number;
  quantity: number;
  pointsReward: number;
}

export interface Order {
  id: string;
  orderCode: string;
  userId: string;
  customerName: string;
  customerPhone: string;
  deliveryAddress?: string;
  orderType: OrderType;
  branchId: string;
  branchName: string;
  items: OrderItem[];
  subtotal: number;
  deliveryFee: number;
  discountAmount: number;
  totalAmount: number;
  pointsUsed: number;
  pointsEarned: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  status: OrderStatus;
  note?: string;
  handlerUid?: string;
  handlerName?: string;
  handlerBankBin?: string;
  handlerBankCode?: string;
  handlerBankName?: string;
  handlerAccountNumber?: string;
  handlerAccountHolder?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Redemption {
  id: string;
  userId: string;
  rewardId: string;
  rewardTitle: string;
  pointsSpent: number;
  discountAmount: number;
  voucherCode: string;
  used: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Promotion {
  id: string;
  title: string;
  message: string;
  discountPercent: number;
  discountCode: string;
  targetAudience: 'all' | 'loyalty' | 'vip';
  branchId?: string;
  autoNotify: boolean;
  active: boolean;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AppNotification {
  id: string;
  promotionId: string;
  title: string;
  message: string;
  discountCode: string;
  discountPercent: number;
  targetAudience: 'all' | 'loyalty' | 'vip';
  createdBy: string;
  createdAt?: unknown;
}

export interface BankAccount {
  id: string;
  ownerUid: string;
  ownerName: string;
  bankBin: string;
  bankCode: string;
  bankName: string;
  accountNumber: string;
  accountHolder: string;
  branchId: string;
  isDefault: boolean;
  active: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CartItem {
  product: Product;
  quantity: number;
}

export function formatVND(amount: number): string {
  return new Intl.NumberFormat('vi-VN').format(Math.round(amount)) + ' đ';
}

export function calculateTier(totalSpent: number): LoyaltyTier {
  if (totalSpent >= 10000000) return 'Kim Cương';
  if (totalSpent >= 4000000) return 'Vàng';
  if (totalSpent >= 1500000) return 'Bạc';
  return 'Thành viên';
}

export function getRoleLabel(role: UserRole): string {
  const labels: Record<UserRole, string> = {
    super_admin: 'Super Admin',
    admin: 'Quản trị viên',
    staff: 'Nhân viên',
    cashier: 'Thủ quỹ',
    accountant: 'Kế toán',
    customer: 'Khách hàng',
  };
  return labels[role];
}

export function getStatusLabel(status: OrderStatus): string {
  const labels: Record<OrderStatus, string> = {
    pending: 'Chờ xác nhận',
    preparing: 'Đang chuẩn bị',
    delivering: 'Đang giao hàng',
    completed: 'Hoàn thành',
    cancelled: 'Đã hủy',
  };
  return labels[status];
}

export function toJsDate(ts: unknown): Date {
  if (!ts) return new Date();
  if (ts instanceof Date) return ts;
  if (typeof ts === 'string' || typeof ts === 'number') return new Date(ts);
  if (typeof ts === 'object' && ts !== null && 'toDate' in ts && typeof (ts as { toDate: () => Date }).toDate === 'function') {
    return (ts as { toDate: () => Date }).toDate();
  }
  if (typeof ts === 'object' && ts !== null && 'seconds' in ts) {
    return new Date(((ts as { seconds: number }).seconds || 0) * 1000);
  }
  return new Date();
}
