import React, { useEffect, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Bell,
  BellPlus,
  Building2,
  Check,
  Cloud,
  Database,
  Download,
  FileSpreadsheet,
  HardDrive,
  Landmark,
  Pencil,
  Plus,
  QrCode,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Trash2,
  UserCheck,
  UserPlus,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import {
  ApprovalStatus,
  BankAccount,
  Branch,
  Order,
  OrderStatus,
  Product,
  ProductCategory,
  Promotion,
  Reward,
  StaffAssignableRole,
  StaffInvite,
  UserProfile,
  UserRole,
  formatVND,
  getRoleLabel,
  getStatusLabel,
  toJsDate,
} from '../types/app';
import { exportBusinessReportExcel } from '../lib/excelExport';
import { LocalSyncStats, exportLocalBackupJson, getLocalSyncStats } from '../lib/localSync';
import { DISH_IMAGE_PRESETS, matchSmartDishVisual } from '../lib/smartDishImage';
import {
  VIETNAM_BANKS,
  buildVietQrPayload,
  findVietnamBankByBin,
  getPersonalBankAccounts,
  normalizeVietQrText,
} from '../lib/vietnamBanks';
import {
  BrowserNotifyPermission,
  getBrowserNotifyPermission,
  playNewOrderChime,
  requestSellerNotificationPermission,
  unlockSellerAudio,
} from '../lib/sellerAlerts';

interface AdminDashboardProps {
  currentUser: UserProfile;
  branches: Branch[];
  products: Product[];
  rewards: Reward[];
  bankAccounts: BankAccount[];
  orders: Order[];
  users: UserProfile[];
  staffInvites: StaffInvite[];
  promotions: Promotion[];
  isOnline: boolean;
  onUpdateOrderStatus: (order: Order, nextStatus: OrderStatus, markPaid?: boolean) => Promise<void>;
  onClaimOrderWithBank: (order: Order, chosenBank?: BankAccount) => Promise<void>;
  onApproveUserRole: (uid: string, role: UserRole, status: ApprovalStatus, branchId: string) => Promise<void>;
  onAddStaffInvite: (invite: {
    email: string;
    displayName: string;
    phone: string;
    assignedRole: StaffAssignableRole;
    branchId: string;
  }) => Promise<void>;
  onUpdateStaffInvite: (invite: StaffInvite, assignedRole: StaffAssignableRole, branchId: string) => Promise<void>;
  onDeleteStaffInvite: (inviteId: string) => Promise<void>;
  onAddBranch: (branch: Omit<Branch, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onUpdateBranch: (branch: Branch, updates: Pick<Branch, 'name' | 'address' | 'phone' | 'openHours' | 'status'>) => Promise<void>;
  onDeleteBranch: (branchId: string) => Promise<void>;
  onToggleBranchStatus: (branch: Branch) => Promise<void>;
  onAddProduct: (product: Omit<Product, 'id' | 'qrPayload' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onUpdateProduct: (
    product: Product,
    updates: Pick<Product, 'name' | 'sku' | 'price' | 'pointsReward' | 'category' | 'description' | 'imageUrl'>
  ) => Promise<void>;
  onDeleteProduct: (productId: string) => Promise<void>;
  onToggleProductAvailable: (product: Product) => Promise<void>;
  onAddBankAccount: (
    account: Omit<BankAccount, 'id' | 'ownerUid' | 'ownerName' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onUpdateBankAccount: (
    account: BankAccount,
    updates: Pick<
      BankAccount,
      'bankBin' | 'bankCode' | 'bankName' | 'accountNumber' | 'accountHolder' | 'branchId' | 'isDefault' | 'active'
    >
  ) => Promise<void>;
  onDeleteBankAccount: (accountId: string) => Promise<void>;
  onAddPromotion: (promo: {
    title: string;
    message: string;
    discountPercent: number;
    discountCode: string;
    targetAudience: 'all' | 'loyalty' | 'vip';
    autoNotify: boolean;
  }) => Promise<void>;
  onOpenProductQr: (product: Product) => void;
  onForceCloudLocalSync: () => Promise<void>;
  requestedSection?: { section: AdminSection; nonce: number } | null;
  sellerSoundEnabled?: boolean;
  onToggleSellerSound?: () => void;
}

export type AdminSection = 'analytics' | 'orders' | 'approvals' | 'catalog' | 'promotions' | 'sync';
type ChartPeriod = 'day' | 'week' | 'month';

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  currentUser,
  branches,
  products,
  bankAccounts,
  orders,
  users,
  staffInvites,
  promotions,
  isOnline,
  onUpdateOrderStatus,
  onClaimOrderWithBank,
  onApproveUserRole,
  onAddStaffInvite,
  onUpdateStaffInvite,
  onDeleteStaffInvite,
  onAddBranch,
  onUpdateBranch,
  onDeleteBranch,
  onToggleBranchStatus,
  onAddProduct,
  onUpdateProduct,
  onDeleteProduct,
  onToggleProductAvailable,
  onAddBankAccount,
  onUpdateBankAccount,
  onDeleteBankAccount,
  onAddPromotion,
  onOpenProductQr,
  onForceCloudLocalSync,
  requestedSection,
  sellerSoundEnabled = true,
  onToggleSellerSound,
}) => {
  const isSuperAdmin = currentUser.role === 'super_admin';
  const canManageCatalog = currentUser.role === 'super_admin' || currentUser.role === 'admin';
  const canManageStaff = currentUser.role === 'super_admin' || currentUser.role === 'admin';
  const canViewAnalytics = ['super_admin', 'admin', 'accountant', 'cashier'].includes(currentUser.role);

  const [section, setSection] = useState<AdminSection>(canViewAnalytics ? 'analytics' : 'orders');
  const [branchFilter, setBranchFilter] = useState<string>('all');
  const [period, setPeriod] = useState<ChartPeriod>('day');
  const [orderStatusFilter, setOrderStatusFilter] = useState<'all' | OrderStatus>('all');
  const [notifyPermission, setNotifyPermission] = useState<BrowserNotifyPermission>(() =>
    getBrowserNotifyPermission()
  );
  const [syncStats, setSyncStats] = useState<LocalSyncStats>({ lastSyncedAt: null, collections: {} });
  const [syncing, setSyncing] = useState(false);

  // Branch create & manual edit state
  const [newBranchName, setNewBranchName] = useState('');
  const [newBranchAddress, setNewBranchAddress] = useState('');
  const [newBranchPhone, setNewBranchPhone] = useState('');
  const [newBranchHours, setNewBranchHours] = useState('07:00 - 22:00');
  const [editingBranch, setEditingBranch] = useState<Branch | null>(null);
  const [confirmDeleteBranchId, setConfirmDeleteBranchId] = useState<string | null>(null);

  // Product create & manual edit state
  const [newProdName, setNewProdName] = useState('');
  const [newProdSku, setNewProdSku] = useState('');
  const [newProdCategory, setNewProdCategory] = useState<ProductCategory>('Món chính');
  const [newProdPrice, setNewProdPrice] = useState('55000');
  const [newProdDesc, setNewProdDesc] = useState('');
  const [newProdImageUrl, setNewProdImageUrl] = useState('');
  const [manualImageOverride, setManualImageOverride] = useState(false);
  const [manualCategoryOverride, setManualCategoryOverride] = useState(false);
  const [showImagePicker, setShowImagePicker] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [showEditImagePicker, setShowEditImagePicker] = useState(false);
  const [confirmDeleteProductId, setConfirmDeleteProductId] = useState<string | null>(null);

  // Staff Invite / Pre-assign state
  const [inviteName, setInviteName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [invitePhone, setInvitePhone] = useState('');
  const [inviteRole, setInviteRole] = useState<StaffAssignableRole>('staff');
  const [inviteBranchId, setInviteBranchId] = useState(branches[0]?.id || 'branch_q1_hcm');

  const [promoTitle, setPromoTitle] = useState('');
  const [promoMessage, setPromoMessage] = useState('');
  const [promoPercent, setPromoPercent] = useState('15');
  const [promoCode, setPromoCode] = useState('');
  const [promoAudience, setPromoAudience] = useState<'all' | 'loyalty' | 'vip'>('all');
  const [promoAutoNotify, setPromoAutoNotify] = useState(true);
  const [actionToast, setActionToast] = useState('');

  // Personal Bank Account (VietQR) management state — strictly isolated to currentUser.uid
  const [bankSearch, setBankSearch] = useState('');
  const [selectedBankBin, setSelectedBankBin] = useState(VIETNAM_BANKS[0].bin);
  const [bankAccNumber, setBankAccNumber] = useState('');
  const [bankAccHolder, setBankAccHolder] = useState('');
  const [bankBranchId, setBankBranchId] = useState('all');
  const [bankIsDefault, setBankIsDefault] = useState(false);
  const [editingBank, setEditingBank] = useState<BankAccount | null>(null);
  const [confirmDeleteBankId, setConfirmDeleteBankId] = useState<string | null>(null);
  const [orderQrPreview, setOrderQrPreview] = useState<Order | null>(null);

  const myBankAccounts = useMemo(
    () => getPersonalBankAccounts(bankAccounts, currentUser.uid),
    [bankAccounts, currentUser.uid]
  );

  const myActiveBankAccounts = useMemo(
    () => myBankAccounts.filter((b) => b.active),
    [myBankAccounts]
  );

  useEffect(() => {
    void getLocalSyncStats().then(setSyncStats);
  }, [orders.length, users.length, products.length, branches.length, bankAccounts.length]);

  useEffect(() => {
    if (!inviteBranchId && branches[0]?.id) {
      setInviteBranchId(branches[0].id);
    }
  }, [branches, inviteBranchId]);

  useEffect(() => {
    if (requestedSection) {
      setSection(requestedSection.section);
      if (requestedSection.section === 'orders') {
        setOrderStatusFilter('all');
      }
    }
  }, [requestedSection]);

  const showToast = (msg: string) => {
    setActionToast(msg);
    setTimeout(() => setActionToast(''), 3500);
  };

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      const matchBranch = branchFilter === 'all' || o.branchId === branchFilter;
      return matchBranch;
    });
  }, [orders, branchFilter]);

  const activeOrdersForQueue = useMemo(() => {
    return filteredOrders.filter(
      (o) => orderStatusFilter === 'all' || o.status === orderStatusFilter
    );
  }, [filteredOrders, orderStatusFilter]);

  // KPI Metrics (excluding cancelled)
  const kpis = useMemo(() => {
    const valid = filteredOrders.filter((o) => o.status !== 'cancelled');
    const totalRevenue = valid.reduce((sum, o) => sum + o.totalAmount, 0);
    const paidRevenue = valid
      .filter((o) => o.paymentStatus === 'paid')
      .reduce((sum, o) => sum + o.totalAmount, 0);
    const avgOrderValue = valid.length > 0 ? Math.round(totalRevenue / valid.length) : 0;
    const loyaltyCustomers = users.filter((u) => u.isLoyaltyMember).length;
    const pendingApprovals = users.filter((u) => u.approvalStatus === 'pending').length;

    return {
      totalRevenue,
      paidRevenue,
      totalOrders: valid.length,
      avgOrderValue,
      loyaltyCustomers,
      pendingApprovals,
    };
  }, [filteredOrders, users]);

  // Accurate Day / Week / Month growth aggregation from real orders
  const growthChartData = useMemo(() => {
    const valid = filteredOrders.filter((o) => o.status !== 'cancelled');
    const now = new Date();
    const buckets: Array<{ key: string; label: string; revenue: number; orders: number }> = [];

    if (period === 'day') {
      for (let i = 13; i >= 0; i--) {
        const d = new Date(now);
        d.setDate(now.getDate() - i);
        const key = d.toISOString().slice(0, 10);
        const label = `${d.getDate()}/${d.getMonth() + 1}`;
        buckets.push({ key, label, revenue: 0, orders: 0 });
      }
      for (const o of valid) {
        const d = toJsDate(o.createdAt);
        const key = d.toISOString().slice(0, 10);
        const found = buckets.find((b) => b.key === key);
        if (found) {
          found.revenue += o.totalAmount;
          found.orders += 1;
        }
      }
    } else if (period === 'week') {
      for (let w = 7; w >= 0; w--) {
        const start = new Date(now);
        start.setHours(0, 0, 0, 0);
        start.setDate(now.getDate() - w * 7 - 6);
        const end = new Date(start);
        end.setDate(start.getDate() + 6);
        end.setHours(23, 59, 59, 999);
        const label = `T${8 - w} (${start.getDate()}/${start.getMonth() + 1})`;
        let rev = 0;
        let cnt = 0;
        for (const o of valid) {
          const d = toJsDate(o.createdAt);
          if (d >= start && d <= end) {
            rev += o.totalAmount;
            cnt += 1;
          }
        }
        buckets.push({ key: `w-${w}`, label, revenue: rev, orders: cnt });
      }
    } else {
      for (let m = 5; m >= 0; m--) {
        const d = new Date(now.getFullYear(), now.getMonth() - m, 1);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        const label = `Th${d.getMonth() + 1}/${String(d.getFullYear()).slice(-2)}`;
        buckets.push({ key, label, revenue: 0, orders: 0 });
      }
      for (const o of valid) {
        const d = toJsDate(o.createdAt);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        const found = buckets.find((b) => b.key === key);
        if (found) {
          found.revenue += o.totalAmount;
          found.orders += 1;
        }
      }
    }

    return buckets;
  }, [filteredOrders, period]);

  const branchBreakdownData = useMemo(() => {
    const valid = orders.filter((o) => o.status !== 'cancelled');
    return branches.map((b) => {
      const bOrders = valid.filter((o) => o.branchId === b.id);
      return {
        name: b.name.replace('Bếp Phố — ', ''),
        revenue: bOrders.reduce((s, o) => s + o.totalAmount, 0),
        orders: bOrders.length,
      };
    });
  }, [branches, orders]);

  const handleExportExcel = () => {
    const periodMap: Record<ChartPeriod, string> = {
      day: 'Theo ngày (14 ngày gần nhất)',
      week: 'Theo tuần (8 tuần gần nhất)',
      month: 'Theo tháng (6 tháng gần nhất)',
    };
    exportBusinessReportExcel({
      orders: filteredOrders,
      branches,
      products,
      users,
      periodLabel: periodMap[period],
    });
    showToast('Đã xuất tệp báo cáo Excel (.xlsx) thành công.');
  };

  const handleCreateBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBranchName.trim() || !newBranchAddress.trim() || !newBranchPhone.trim()) return;
    await onAddBranch({
      name: newBranchName.trim(),
      address: newBranchAddress.trim(),
      phone: newBranchPhone.trim(),
      openHours: newBranchHours.trim() || '07:00 - 22:00',
      status: 'active',
    });
    setNewBranchName('');
    setNewBranchAddress('');
    setNewBranchPhone('');
    showToast('Đã thêm cơ sở kinh doanh mới.');
  };

  const handleSaveBranchEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingBranch) return;
    await onUpdateBranch(editingBranch, {
      name: editingBranch.name.trim(),
      address: editingBranch.address.trim(),
      phone: editingBranch.phone.trim(),
      openHours: editingBranch.openHours.trim(),
      status: editingBranch.status,
    });
    setEditingBranch(null);
    showToast('Đã cập nhật thông tin cơ sở.');
  };

  const smartNewDishMatch = useMemo(
    () => matchSmartDishVisual(newProdName, newProdCategory),
    [newProdName, newProdCategory]
  );

  const effectiveNewProdImageUrl = manualImageOverride
    ? newProdImageUrl.trim() || smartNewDishMatch.imageUrl
    : smartNewDishMatch.imageUrl;

  const handleNewProdNameChange = (value: string) => {
    setNewProdName(value);
    const match = matchSmartDishVisual(value, newProdCategory);
    if (!manualCategoryOverride && match.matchedByKeyword) {
      setNewProdCategory(match.suggestedCategory);
    }
    if (!manualImageOverride) {
      setNewProdImageUrl(match.imageUrl);
    }
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const priceNum = Number(newProdPrice);
    if (newProdName.trim().length < 2 || newProdSku.trim().length < 2 || Number.isNaN(priceNum) || priceNum < 0) {
      showToast('Tên món ăn và mã SKU cần ít nhất 2 ký tự.');
      return;
    }
    await onAddProduct({
      name: newProdName.trim(),
      sku: newProdSku.trim().toUpperCase(),
      category: newProdCategory,
      price: priceNum,
      pointsReward: Math.max(1, Math.round(priceNum / 10000)),
      imageUrl: effectiveNewProdImageUrl,
      description: newProdDesc.trim() || 'Món ngon chế biến tươi mới mỗi ngày tại Bếp Phố.',
      isAvailable: true,
    });
    setNewProdName('');
    setNewProdSku('');
    setNewProdDesc('');
    setNewProdImageUrl('');
    setManualImageOverride(false);
    setManualCategoryOverride(false);
    setShowImagePicker(false);
    showToast('Đã thêm món ăn mới với ảnh minh họa và mã QR thanh toán.');
  };

  const handleSaveProductEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;
    if (editingProduct.name.trim().length < 2 || editingProduct.sku.trim().length < 2) {
      showToast('Tên món ăn và mã SKU cần ít nhất 2 ký tự.');
      return;
    }
    const resolvedImage =
      editingProduct.imageUrl?.trim() ||
      matchSmartDishVisual(editingProduct.name, editingProduct.category).imageUrl;
    await onUpdateProduct(editingProduct, {
      name: editingProduct.name.trim(),
      sku: editingProduct.sku.trim().toUpperCase(),
      price: Math.max(0, Number(editingProduct.price) || 0),
      pointsReward: Math.max(0, Number(editingProduct.pointsReward) || 0),
      category: editingProduct.category,
      imageUrl: resolvedImage,
      description:
        editingProduct.description.trim() ||
        'Món ngon chế biến tươi mới mỗi ngày tại Bếp Phố.',
    });
    setEditingProduct(null);
    setShowEditImagePicker(false);
    showToast('Đã cập nhật thông tin món ăn.');
  };

  const handleCreateStaffInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteName.trim() || !inviteEmail.trim()) return;
    await onAddStaffInvite({
      displayName: inviteName.trim(),
      email: inviteEmail.trim().toLowerCase(),
      phone: invitePhone.trim(),
      assignedRole: inviteRole,
      branchId: inviteBranchId || branches[0]?.id || 'branch_q1_hcm',
    });
    setInviteName('');
    setInviteEmail('');
    setInvitePhone('');
    showToast(`Đã thêm và phân quyền ${getRoleLabel(inviteRole)} cho ${inviteEmail.trim().toLowerCase()}.`);
  };

  const handleCreatePromo = async (e: React.FormEvent) => {
    e.preventDefault();
    const pct = Number(promoPercent);
    if (!promoTitle.trim() || !promoMessage.trim() || !promoCode.trim() || Number.isNaN(pct)) return;
    await onAddPromotion({
      title: promoTitle.trim(),
      message: promoMessage.trim(),
      discountPercent: Math.min(100, Math.max(1, pct)),
      discountCode: promoCode.trim().toUpperCase(),
      targetAudience: promoAudience,
      autoNotify: promoAutoNotify,
    });
    setPromoTitle('');
    setPromoMessage('');
    setPromoCode('');
    showToast(
      promoAutoNotify
        ? 'Đã phát hành ưu đãi và gửi thông báo tự động tới khách hàng.'
        : 'Đã lưu chương trình ưu đãi.'
    );
  };

  const filteredVietnamBanks = useMemo(() => {
    const q = normalizeVietQrText(bankSearch, 60).toLowerCase();
    if (!q) return VIETNAM_BANKS;
    return VIETNAM_BANKS.filter(
      (b) =>
        b.shortName.toLowerCase().includes(q) ||
        b.code.toLowerCase().includes(q) ||
        normalizeVietQrText(b.fullName, 120).toLowerCase().includes(q) ||
        b.bin.includes(q)
    );
  }, [bankSearch]);

  const handleCreateBankAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanNum = bankAccNumber.replace(/[^a-zA-Z0-9]/g, '');
    if (cleanNum.length < 4) {
      showToast('Số tài khoản cần tối thiểu 4 ký tự chữ/số.');
      return;
    }
    if (bankAccHolder.trim().length < 2) {
      showToast('Vui lòng nhập tên chủ tài khoản ngân hàng.');
      return;
    }
    const bankMeta = findVietnamBankByBin(selectedBankBin) || VIETNAM_BANKS[0];
    await onAddBankAccount({
      bankBin: bankMeta.bin,
      bankCode: bankMeta.code,
      bankName: bankMeta.shortName,
      accountNumber: cleanNum,
      accountHolder: bankAccHolder.trim(),
      branchId: bankBranchId || 'all',
      isDefault: bankIsDefault || myBankAccounts.length === 0,
      active: true,
    });
    setBankAccNumber('');
    setBankAccHolder('');
    setBankIsDefault(false);
    showToast(`Đã thêm tài khoản cá nhân ${bankMeta.shortName} (${cleanNum}) để nhận QR đơn hàng bạn xử lý.`);
  };

  const handleSaveBankEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingBank) return;
    const cleanNum = editingBank.accountNumber.replace(/[^a-zA-Z0-9]/g, '');
    if (cleanNum.length < 4 || editingBank.accountHolder.trim().length < 2) {
      showToast('Số tài khoản (>= 4 ký tự) và tên chủ tài khoản không hợp lệ.');
      return;
    }
    const bankMeta = findVietnamBankByBin(editingBank.bankBin) || VIETNAM_BANKS[0];
    await onUpdateBankAccount(editingBank, {
      bankBin: bankMeta.bin,
      bankCode: bankMeta.code,
      bankName: bankMeta.shortName,
      accountNumber: cleanNum,
      accountHolder: editingBank.accountHolder.trim(),
      branchId: editingBank.branchId || 'all',
      isDefault: editingBank.isDefault,
      active: editingBank.active,
    });
    setEditingBank(null);
    showToast('Đã cập nhật tài khoản ngân hàng VietQR.');
  };

  const handleSyncNow = async () => {
    setSyncing(true);
    try {
      await onForceCloudLocalSync();
      const updated = await getLocalSyncStats();
      setSyncStats(updated);
      showToast('Đã đồng bộ toàn bộ dữ liệu lên Đám mây và Cục bộ.');
    } finally {
      setSyncing(false);
    }
  };

  const pendingStaffUsers = users.filter((u) => u.approvalStatus === 'pending');
  const staffAndAdmins = users.filter(
    (u) => u.role !== 'customer' || u.requestedRole !== 'customer'
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24 md:pb-12 space-y-6">
      {/* Header & Top Action Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-zinc-200 pb-5">
        <div>
          <p className="text-xs font-medium text-zinc-500">
            Cổng quản trị · Vai trò: {getRoleLabel(currentUser.role)}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-zinc-950 mt-0.5">
            Điều hành chuỗi &amp; Doanh thu thời gian thực
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {onToggleSellerSound && (
            <button
              type="button"
              onClick={() => {
                unlockSellerAudio();
                onToggleSellerSound();
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border text-xs sm:text-sm font-medium transition-colors min-h-[42px] ${
                sellerSoundEnabled
                  ? 'bg-emerald-50 border-[#0F766E]/30 text-[#0F766E]'
                  : 'bg-white border-zinc-200 text-zinc-600 hover:bg-zinc-50'
              }`}
            >
              {sellerSoundEnabled ? (
                <Volume2 className="w-4 h-4 shrink-0" />
              ) : (
                <VolumeX className="w-4 h-4 shrink-0" />
              )}
              <span>{sellerSoundEnabled ? 'Chuông báo đơn: Bật' : 'Chuông báo đơn: Tắt'}</span>
            </button>
          )}

          {notifyPermission !== 'unsupported' && notifyPermission !== 'granted' && (
            <button
              type="button"
              onClick={async () => {
                const res = await requestSellerNotificationPermission();
                setNotifyPermission(res);
                if (res === 'granted') {
                  playNewOrderChime();
                  showToast('Đã bật thông báo đơn hàng mới trên trình duyệt & thiết bị.');
                } else if (res === 'denied') {
                  showToast('Trình duyệt đang chặn thông báo. Bạn vẫn nhận chuông và thẻ báo đơn trực tiếp trên ứng dụng.');
                }
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-amber-300 bg-amber-50 text-amber-800 text-xs sm:text-sm font-medium hover:bg-amber-100 transition-colors min-h-[42px]"
            >
              <Bell className="w-4 h-4 shrink-0" />
              <span>Bật thông báo đẩy</span>
            </button>
          )}

          <select
            value={branchFilter}
            onChange={(e) => setBranchFilter(e.target.value)}
            aria-label="Lọc theo cơ sở"
            className="px-3.5 py-2 bg-white border border-zinc-200 rounded-lg text-xs sm:text-sm text-zinc-800 min-h-[42px]"
          >
            <option value="all">Tất cả cơ sở ({branches.length})</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>

          {canViewAnalytics && (
            <button
              type="button"
              onClick={handleExportExcel}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0F766E] text-white text-xs sm:text-sm font-medium hover:bg-[#0D625B] transition-colors whitespace-nowrap shrink-0 min-h-[42px]"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Xuất Excel (.xlsx)</span>
            </button>
          )}
        </div>
      </div>

      {actionToast && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs sm:text-sm text-emerald-800 flex items-center gap-2">
          <Check className="w-4 h-4 shrink-0" />
          <span>{actionToast}</span>
        </div>
      )}

      {/* Section Navigation */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {canViewAnalytics && (
          <button
            type="button"
            onClick={() => setSection('analytics')}
            className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 min-h-[42px] border ${
              section === 'analytics'
                ? 'bg-zinc-950 text-white border-zinc-950'
                : 'bg-white text-zinc-700 border-zinc-200 hover:bg-zinc-50'
            }`}
          >
            Báo cáo doanh thu
          </button>
        )}

        <button
          type="button"
          onClick={() => setSection('orders')}
          className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 min-h-[42px] border ${
            section === 'orders'
              ? 'bg-zinc-950 text-white border-zinc-950'
              : 'bg-white text-zinc-700 border-zinc-200 hover:bg-zinc-50'
          }`}
        >
          Đơn hàng &amp; Thu ngân ({orders.filter((o) => o.status !== 'completed' && o.status !== 'cancelled').length})
        </button>

        {canManageStaff && (
          <button
            type="button"
            onClick={() => setSection('approvals')}
            className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 min-h-[42px] border ${
              section === 'approvals'
                ? 'bg-zinc-950 text-white border-zinc-950'
                : 'bg-white text-zinc-700 border-zinc-200 hover:bg-zinc-50'
            }`}
          >
            Nhân sự &amp; Phân quyền ({kpis.pendingApprovals})
          </button>
        )}

        {canManageCatalog && (
          <button
            type="button"
            onClick={() => setSection('catalog')}
            className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 min-h-[42px] border ${
              section === 'catalog'
                ? 'bg-zinc-950 text-white border-zinc-950'
                : 'bg-white text-zinc-700 border-zinc-200 hover:bg-zinc-50'
            }`}
          >
            Cơ sở &amp; Thực đơn QR
          </button>
        )}

        {canManageCatalog && (
          <button
            type="button"
            onClick={() => setSection('promotions')}
            className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 min-h-[42px] border ${
              section === 'promotions'
                ? 'bg-zinc-950 text-white border-zinc-950'
                : 'bg-white text-zinc-700 border-zinc-200 hover:bg-zinc-50'
            }`}
          >
            Ưu đãi &amp; Thông báo
          </button>
        )}

        <button
          type="button"
          onClick={() => setSection('sync')}
          className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 min-h-[42px] border ${
            section === 'sync'
              ? 'bg-zinc-950 text-white border-zinc-950'
              : 'bg-white text-zinc-700 border-zinc-200 hover:bg-zinc-50'
          }`}
        >
          Đồng bộ Đám mây &amp; Cục bộ
        </button>
      </div>

      {/* 1. ANALYTICS & REAL-TIME GROWTH CHARTS */}
      {section === 'analytics' && canViewAnalytics && (
        <div className="space-y-6">
          {/* 4-Column KPI Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-zinc-200 rounded-xl p-5 space-y-1">
              <p className="text-xs text-zinc-500">Tổng doanh thu ghi nhận</p>
              <p className="font-mono-tabular text-2xl font-bold text-zinc-950">
                {formatVND(kpis.totalRevenue)}
              </p>
              <p className="text-xs text-[#0F766E]">
                Đã thu tiền: <span className="font-mono-tabular">{formatVND(kpis.paidRevenue)}</span>
              </p>
            </div>

            <div className="bg-white border border-zinc-200 rounded-xl p-5 space-y-1">
              <p className="text-xs text-zinc-500">Tổng đơn hàng hợp lệ</p>
              <p className="font-mono-tabular text-2xl font-bold text-zinc-950">{kpis.totalOrders}</p>
              <p className="text-xs text-zinc-500">Cập nhật trực tiếp theo thời gian thực</p>
            </div>

            <div className="bg-white border border-zinc-200 rounded-xl p-5 space-y-1">
              <p className="text-xs text-zinc-500">Giá trị trung bình / đơn</p>
              <p className="font-mono-tabular text-2xl font-bold text-zinc-950">
                {formatVND(kpis.avgOrderValue)}
              </p>
              <p className="text-xs text-zinc-500">Tính trên đơn chưa hủy</p>
            </div>

            <div className="bg-white border border-zinc-200 rounded-xl p-5 space-y-1">
              <p className="text-xs text-zinc-500">Khách hàng thân thiết</p>
              <p className="font-mono-tabular text-2xl font-bold text-zinc-950">
                {kpis.loyaltyCustomers}
              </p>
              <p className="text-xs text-[#B45309]">Thành viên tích điểm đổi quà</p>
            </div>
          </div>

          {/* Growth Chart (Day / Week / Month) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8 bg-white border border-zinc-200 rounded-2xl p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-zinc-950">
                    Biểu đồ tăng trưởng doanh thu
                  </h2>
                  <p className="text-xs text-zinc-500">
                    Thống kê chính xác từ dữ liệu đơn hàng theo ngày, tuần và tháng
                  </p>
                </div>

                <div className="flex items-center gap-1 p-1 bg-zinc-100 rounded-lg self-start">
                  {(
                    [
                      { id: 'day', label: 'Ngày' },
                      { id: 'week', label: 'Tuần' },
                      { id: 'month', label: 'Tháng' },
                    ] as const
                  ).map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setPeriod(p.id)}
                      className={`px-3 py-1.5 rounded-md text-xs font-medium min-h-[34px] ${
                        period === p.id ? 'bg-white text-zinc-950 shadow-xs' : 'text-zinc-600'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={growthChartData} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#0F766E" stopOpacity={0.22} />
                        <stop offset="95%" stopColor="#0F766E" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E4E4E7" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#71717A' }} tickLine={false} axisLine={false} />
                    <YAxis
                      tick={{ fontSize: 11, fill: '#71717A' }}
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={(v: number) => (v >= 1000000 ? `${(v / 1000000).toFixed(1)}tr` : `${Math.round(v / 1000)}k`)}
                    />
                    <Tooltip
                      formatter={(value: unknown) => [formatVND(Number(value || 0)), 'Doanh thu']}
                      contentStyle={{ borderRadius: 12, borderColor: '#E4E4E7', fontSize: 12 }}
                    />
                    <Area
                      type="monotone"
                      dataKey="revenue"
                      stroke="#0F766E"
                      strokeWidth={2.5}
                      fillOpacity={1}
                      fill="url(#revGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Branch Revenue Comparison */}
            <div className="lg:col-span-4 bg-white border border-zinc-200 rounded-2xl p-6 space-y-5">
              <div>
                <h2 className="text-base font-semibold text-zinc-950">Doanh thu theo cơ sở</h2>
                <p className="text-xs text-zinc-500">So sánh hiệu suất chuỗi cửa hàng</p>
              </div>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={branchBreakdownData} layout="vertical" margin={{ top: 5, right: 12, left: 0, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E4E4E7" horizontal={false} />
                    <XAxis
                      type="number"
                      tick={{ fontSize: 11, fill: '#71717A' }}
                      tickFormatter={(v: number) => `${Math.round(v / 1000)}k`}
                    />
                    <YAxis
                      type="category"
                      dataKey="name"
                      width={110}
                      tick={{ fontSize: 11, fill: '#3F3F46' }}
                    />
                    <Tooltip
                      formatter={(value: unknown) => [formatVND(Number(value || 0)), 'Doanh thu']}
                      contentStyle={{ borderRadius: 12, borderColor: '#E4E4E7', fontSize: 12 }}
                    />
                    <Bar dataKey="revenue" fill="#0F766E" radius={[0, 6, 6, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2. REAL-TIME ORDERS, HANDLER ATTRIBUTION & PERSONAL VIETQR */}
      {section === 'orders' && (
        <div className="space-y-6">
          {/* Personal Handler Bank Accounts — Strictly Private Per Handler (No Admin/Super Admin Override) */}
          <div className="bg-white border border-zinc-200 rounded-2xl p-5 sm:p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-zinc-100 pb-4">
              <div className="flex items-center gap-2">
                <Landmark className="w-5 h-5 text-[#0F766E] shrink-0" />
                <div>
                  <h2 className="text-base font-semibold text-zinc-950">
                    Ngân hàng &amp; Số tài khoản cá nhân nhận QR (Độc lập theo người xử lý)
                  </h2>
                  <p className="text-xs text-zinc-500">
                    Chọn ngân hàng tại Việt Nam và nhập STK cá nhân của riêng bạn ({currentUser.displayName}). Đơn nào bạn nhận xử lý sẽ dùng đúng STK của bạn; quản trị viên hay chủ cửa hàng không thấy và không can thiệp được.
                  </p>
                </div>
              </div>
              <span className="text-xs font-medium text-zinc-500 shrink-0">
                Tài khoản của bạn: {myBankAccounts.length}
              </span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left: Create or Edit MY Personal Bank Account */}
              <div className="lg:col-span-5">
                {editingBank ? (
                  <form
                    onSubmit={handleSaveBankEdit}
                    className="space-y-3 bg-[#FAFAFA] p-4 rounded-xl border border-zinc-200"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-zinc-900">
                        Chỉnh sửa tài khoản cá nhân của bạn
                      </span>
                      <button
                        type="button"
                        onClick={() => setEditingBank(null)}
                        className="text-xs text-zinc-500 hover:text-zinc-900"
                      >
                        Hủy
                      </button>
                    </div>

                    <label className="block space-y-1">
                      <span className="text-xs font-medium text-zinc-600">Ngân hàng Việt Nam</span>
                      <select
                        value={editingBank.bankBin}
                        onChange={(e) => {
                          const meta = findVietnamBankByBin(e.target.value) || VIETNAM_BANKS[0];
                          setEditingBank({
                            ...editingBank,
                            bankBin: meta.bin,
                            bankCode: meta.code,
                            bankName: meta.shortName,
                          });
                        }}
                        className="w-full px-3 py-2 bg-white border border-zinc-200 rounded-lg text-sm min-h-[40px]"
                      >
                        {VIETNAM_BANKS.map((b) => (
                          <option key={b.bin} value={b.bin}>
                            {b.shortName} ({b.code}) — BIN {b.bin}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="block space-y-1">
                      <span className="text-xs font-medium text-zinc-600">Số tài khoản</span>
                      <input
                        type="text"
                        required
                        minLength={4}
                        maxLength={30}
                        value={editingBank.accountNumber}
                        onChange={(e) =>
                          setEditingBank({
                            ...editingBank,
                            accountNumber: e.target.value.replace(/[^a-zA-Z0-9]/g, ''),
                          })
                        }
                        className="w-full px-3 py-2 bg-white border border-zinc-200 rounded-lg text-sm font-mono min-h-[40px]"
                      />
                    </label>

                    <label className="block space-y-1">
                      <span className="text-xs font-medium text-zinc-600">Chủ tài khoản</span>
                      <input
                        type="text"
                        required
                        minLength={2}
                        maxLength={120}
                        value={editingBank.accountHolder}
                        onChange={(e) =>
                          setEditingBank({ ...editingBank, accountHolder: e.target.value })
                        }
                        className="w-full px-3 py-2 bg-white border border-zinc-200 rounded-lg text-sm uppercase min-h-[40px]"
                      />
                    </label>

                    <label className="block space-y-1">
                      <span className="text-xs font-medium text-zinc-600">Áp dụng cho cơ sở</span>
                      <select
                        value={editingBank.branchId}
                        onChange={(e) =>
                          setEditingBank({ ...editingBank, branchId: e.target.value })
                        }
                        className="w-full px-3 py-2 bg-white border border-zinc-200 rounded-lg text-sm min-h-[40px]"
                      >
                        <option value="all">Tất cả cơ sở</option>
                        {branches.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.name}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="flex items-center gap-2 text-xs text-zinc-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={editingBank.isDefault}
                        onChange={(e) =>
                          setEditingBank({ ...editingBank, isDefault: e.target.checked })
                        }
                        className="w-4 h-4 accent-[#0F766E]"
                      />
                      <span>Đặt làm tài khoản mặc định của bạn</span>
                    </label>

                    <button
                      type="submit"
                      className="w-full min-h-[40px] px-4 py-2 rounded-lg bg-[#0F766E] text-white text-sm font-medium hover:bg-[#0D625B]"
                    >
                      Lưu tài khoản ngân hàng
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleCreateBankAccount} className="space-y-3">
                    <input
                      type="search"
                      value={bankSearch}
                      onChange={(e) => setBankSearch(e.target.value)}
                      placeholder="Tìm nhanh ngân hàng (VCB, Techcombank, MB, ACB...)"
                      className="w-full px-3 py-2 border border-zinc-200 rounded-lg text-sm min-h-[40px]"
                    />

                    <select
                      aria-label="Chọn ngân hàng Việt Nam"
                      value={selectedBankBin}
                      onChange={(e) => setSelectedBankBin(e.target.value)}
                      className="w-full px-3 py-2 border border-zinc-200 rounded-lg text-sm bg-white min-h-[42px]"
                    >
                      {filteredVietnamBanks.length === 0 ? (
                        <option value={selectedBankBin}>Không tìm thấy ngân hàng khớp từ khóa</option>
                      ) : (
                        filteredVietnamBanks.map((b) => (
                          <option key={b.bin} value={b.bin}>
                            {b.shortName} ({b.code}) — {b.fullName}
                          </option>
                        ))
                      )}
                    </select>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <input
                        type="text"
                        required
                        minLength={4}
                        maxLength={30}
                        placeholder="Số tài khoản của bạn"
                        value={bankAccNumber}
                        onChange={(e) =>
                          setBankAccNumber(e.target.value.replace(/[^a-zA-Z0-9]/g, ''))
                        }
                        className="w-full px-3 py-2 border border-zinc-200 rounded-lg text-sm font-mono min-h-[42px]"
                      />
                      <input
                        type="text"
                        required
                        minLength={2}
                        maxLength={120}
                        placeholder="Tên chủ tài khoản"
                        value={bankAccHolder}
                        onChange={(e) => setBankAccHolder(e.target.value)}
                        className="w-full px-3 py-2 border border-zinc-200 rounded-lg text-sm uppercase min-h-[42px]"
                      />
                    </div>

                    <select
                      aria-label="Áp dụng cho cơ sở"
                      value={bankBranchId}
                      onChange={(e) => setBankBranchId(e.target.value)}
                      className="w-full px-3 py-2 border border-zinc-200 rounded-lg text-sm bg-white min-h-[42px]"
                    >
                      <option value="all">Áp dụng cho tất cả cơ sở</option>
                      {branches.map((b) => (
                        <option key={b.id} value={b.id}>
                          Chỉ cơ sở: {b.name}
                        </option>
                      ))}
                    </select>

                    <label className="flex items-center gap-2 text-xs text-zinc-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={bankIsDefault}
                        onChange={(e) => setBankIsDefault(e.target.checked)}
                        className="w-4 h-4 accent-[#0F766E]"
                      />
                      <span>Đặt làm tài khoản mặc định khi bạn xử lý đơn</span>
                    </label>

                    {bankAccNumber.trim().length >= 4 && (
                      <div className="bg-[#FAFAFA] border border-zinc-200 rounded-xl p-3 flex items-center gap-3">
                        <div className="bg-white p-1.5 rounded-lg border border-zinc-200 shrink-0">
                          <QRCodeSVG
                            value={buildVietQrPayload({
                              bankBin: selectedBankBin,
                              accountNumber: bankAccNumber,
                              amount: 50000,
                              description: 'BEPPHO TEST QR',
                            })}
                            size={68}
                            level="M"
                          />
                        </div>
                        <div className="min-w-0 text-xs space-y-0.5">
                          <p className="font-semibold text-zinc-900 truncate">
                            Xem trước mã VietQR ({findVietnamBankByBin(selectedBankBin)?.shortName})
                          </p>
                          <p className="font-mono text-zinc-700 truncate">{bankAccNumber}</p>
                          <p className="text-[11px] text-zinc-500 truncate">
                            {(normalizeVietQrText(bankAccHolder, 40) || 'CHU TAI KHOAN').toUpperCase()} · 50.000 đ
                          </p>
                        </div>
                      </div>
                    )}

                    <button
                      type="submit"
                      className="w-full min-h-[42px] px-4 py-2 rounded-lg bg-[#0F766E] text-white text-sm font-medium hover:bg-[#0D625B] flex items-center justify-center gap-1.5"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Thêm tài khoản ngân hàng cá nhân</span>
                    </button>
                  </form>
                )}
              </div>

              {/* Right: Strictly MY Own Bank Accounts */}
              <div className="lg:col-span-7 divide-y divide-zinc-100 max-h-[380px] overflow-y-auto">
                {myBankAccounts.length === 0 ? (
                  <p className="py-10 text-center text-sm text-zinc-500">
                    Bạn chưa cấu hình tài khoản ngân hàng cá nhân nào. Hãy chọn ngân hàng và nhập STK cá nhân của bạn ở biểu mẫu bên cạnh để nhận QR khi xử lý đơn hàng.
                  </p>
                ) : (
                  myBankAccounts.map((acc) => {
                    const meta = findVietnamBankByBin(acc.bankBin);
                    const scopeName =
                      acc.branchId === 'all'
                        ? 'Tất cả cơ sở'
                        : branches.find((b) => b.id === acc.branchId)?.name || acc.branchId;
                    return (
                      <div
                        key={acc.id}
                        className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: meta?.accentColor || '#0F766E' }}
                            />
                            <p className="text-sm font-semibold text-zinc-950">
                              {acc.bankName} ({acc.bankCode})
                            </p>
                            {acc.isDefault && (
                              <span className="text-[11px] font-medium text-[#0F766E]">
                                · Mặc định của bạn
                              </span>
                            )}
                          </div>
                          <p className="text-xs font-mono text-zinc-800">
                            STK: {acc.accountNumber} · {acc.accountHolder}
                          </p>
                          <p className="text-[11px] text-zinc-500">
                            NAPAS BIN: {acc.bankBin} · Phạm vi: {scopeName}
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                          {!acc.isDefault && (
                            <button
                              type="button"
                              onClick={() =>
                                void onUpdateBankAccount(acc, {
                                  bankBin: acc.bankBin,
                                  bankCode: acc.bankCode,
                                  bankName: acc.bankName,
                                  accountNumber: acc.accountNumber,
                                  accountHolder: acc.accountHolder,
                                  branchId: acc.branchId,
                                  isDefault: true,
                                  active: true,
                                }).then(() =>
                                  showToast(`Đã đặt ${acc.bankName} làm tài khoản QR mặc định của bạn.`)
                                )
                              }
                              className="px-2.5 py-1.5 rounded-lg border border-zinc-200 text-xs font-medium text-zinc-700 hover:bg-zinc-50 min-h-[34px]"
                            >
                              Đặt mặc định
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setConfirmDeleteBankId(null);
                              setEditingBank({ ...acc });
                            }}
                            aria-label={`Sửa tài khoản ${acc.bankName}`}
                            className="p-2 rounded-lg border border-zinc-200 text-zinc-600 hover:bg-zinc-50 min-h-[34px]"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void onUpdateBankAccount(acc, {
                                bankBin: acc.bankBin,
                                bankCode: acc.bankCode,
                                bankName: acc.bankName,
                                accountNumber: acc.accountNumber,
                                accountHolder: acc.accountHolder,
                                branchId: acc.branchId,
                                isDefault: acc.isDefault,
                                active: !acc.active,
                              })
                            }
                            className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium min-h-[34px] ${
                              acc.active
                                ? 'border-emerald-200 text-emerald-700 bg-emerald-50'
                                : 'border-zinc-200 text-zinc-500 bg-zinc-50'
                            }`}
                          >
                            {acc.active ? 'Đang bật' : 'Tạm ẩn'}
                          </button>
                          {confirmDeleteBankId === acc.id ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  void onDeleteBankAccount(acc.id).then(() => {
                                    if (editingBank?.id === acc.id) setEditingBank(null);
                                    setConfirmDeleteBankId(null);
                                    showToast(`Đã xóa tài khoản ${acc.bankName}.`);
                                  });
                                }}
                                className="px-2.5 py-1.5 rounded-lg bg-red-600 text-white text-xs font-medium min-h-[34px]"
                              >
                                Xác nhận xóa
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteBankId(null)}
                                className="px-2 py-1.5 rounded-lg border border-zinc-200 text-xs text-zinc-600 min-h-[34px]"
                              >
                                Hủy
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteBankId(acc.id)}
                              aria-label={`Xóa tài khoản ${acc.bankName}`}
                              className="p-2 rounded-lg text-zinc-400 hover:text-red-600 hover:bg-red-50 min-h-[34px]"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          <div className="bg-white border border-zinc-200 rounded-2xl p-5 sm:p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-zinc-950">Danh sách đơn hàng trực tiếp</h2>
                <p className="text-xs text-zinc-500">
                  Ai trực tiếp nhận xử lý đơn hàng sẽ sử dụng tài khoản ngân hàng cá nhân của chính người đó cho mã QR thanh toán.
                </p>
              </div>
              <select
                value={orderStatusFilter}
                onChange={(e) => setOrderStatusFilter(e.target.value as 'all' | OrderStatus)}
                className="px-3 py-2 border border-zinc-200 rounded-lg text-xs sm:text-sm bg-white min-h-[40px]"
              >
                <option value="all">Tất cả trạng thái</option>
                <option value="pending">Chờ xác nhận</option>
                <option value="preparing">Đang chuẩn bị</option>
                <option value="delivering">Đang giao hàng</option>
                <option value="completed">Hoàn thành</option>
                <option value="cancelled">Đã hủy</option>
              </select>
            </div>

            {activeOrdersForQueue.length === 0 ? (
              <p className="py-10 text-center text-sm text-zinc-500">Chưa có đơn hàng nào trong bộ lọc này.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-zinc-200 text-xs text-zinc-500">
                      <th className="py-3 pr-4 font-medium">Mã đơn / Thời gian</th>
                      <th className="py-3 pr-4 font-medium">Khách hàng &amp; Cơ sở</th>
                      <th className="py-3 pr-4 font-medium">Món đặt</th>
                      <th className="py-3 pr-4 font-medium">Người xử lý &amp; QR</th>
                      <th className="py-3 pr-4 font-medium text-right">Tổng tiền</th>
                      <th className="py-3 pr-4 font-medium">Trạng thái</th>
                      <th className="py-3 font-medium text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {activeOrdersForQueue.map((order) => {
                      const isUnclaimed = !order.handlerUid;
                      const isMine = order.handlerUid === currentUser.uid;
                      const isLockedByOther = Boolean(order.handlerUid && order.handlerUid !== currentUser.uid);
                      const hasHandlerQr = Boolean(order.handlerBankBin && order.handlerAccountNumber);
                      const matchingMyBank = myActiveBankAccounts.find(
                        (b) =>
                          b.bankBin === order.handlerBankBin &&
                          b.accountNumber === order.handlerAccountNumber
                      );

                      return (
                        <tr key={order.id} className="hover:bg-zinc-50/70">
                          <td className="py-3.5 pr-4 align-top">
                            <p className="font-mono font-semibold text-zinc-950 text-xs">{order.orderCode}</p>
                            <p className="text-xs text-zinc-500 mt-0.5">
                              {toJsDate(order.createdAt).toLocaleString('vi-VN')}
                            </p>
                          </td>
                          <td className="py-3.5 pr-4 align-top">
                            <p className="font-medium text-zinc-900">{order.customerName}</p>
                            <p className="text-xs text-zinc-500">{order.customerPhone} · {order.branchName}</p>
                          </td>
                          <td className="py-3.5 pr-4 align-top text-xs text-zinc-700 max-w-[220px]">
                            {order.items.map((i) => `${i.name} ×${i.quantity}`).join(', ')}
                          </td>
                          <td className="py-3.5 pr-4 align-top min-w-[200px]">
                            {isUnclaimed && (
                              <div className="space-y-1.5">
                                <p className="text-xs text-zinc-500">Chưa nhận xử lý</p>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void onClaimOrderWithBank(order, myActiveBankAccounts[0])
                                      .then(() => {
                                        if (myActiveBankAccounts[0]) {
                                          showToast(
                                            `Đã nhận đơn ${order.orderCode} với tài khoản ${myActiveBankAccounts[0].bankName}.`
                                          );
                                        } else {
                                          showToast(
                                            `Đã nhận đơn ${order.orderCode}. Hãy thêm tài khoản ngân hàng cá nhân ở trên để hiện mã QR.`
                                          );
                                        }
                                      })
                                      .catch((err) => showToast(err instanceof Error ? err.message : 'Không thể nhận đơn.'))
                                  }
                                  className="px-2.5 py-1.5 rounded-lg bg-[#0F766E]/10 text-[#0F766E] border border-[#0F766E]/30 text-xs font-medium hover:bg-[#0F766E]/15 min-h-[32px]"
                                >
                                  Nhận xử lý (QR của tôi)
                                </button>
                              </div>
                            )}

                            {isMine && (
                              <div className="space-y-1.5">
                                <p className="text-xs font-semibold text-[#0F766E]">
                                  Bạn xử lý ({order.handlerName || currentUser.displayName})
                                </p>
                                {hasHandlerQr ? (
                                  <p className="text-[11px] font-mono text-zinc-700">
                                    {order.handlerBankName} · {order.handlerAccountNumber}
                                  </p>
                                ) : (
                                  <p className="text-[11px] text-amber-700">
                                    Chưa gắn tài khoản ngân hàng cá nhân
                                  </p>
                                )}
                                {myActiveBankAccounts.length > 0 && order.status !== 'completed' && order.status !== 'cancelled' && (
                                  <select
                                    aria-label={`Chọn tài khoản cá nhân cho đơn ${order.orderCode}`}
                                    value={matchingMyBank?.id || ''}
                                    onChange={(e) => {
                                      const chosen = myActiveBankAccounts.find((b) => b.id === e.target.value);
                                      if (chosen) {
                                        void onClaimOrderWithBank(order, chosen)
                                          .then(() => showToast(`Đã gán QR ${chosen.bankName} cho đơn ${order.orderCode}.`))
                                          .catch((err) => showToast(err instanceof Error ? err.message : 'Không thể đổi tài khoản.'));
                                      }
                                    }}
                                    className="w-full max-w-[210px] px-2 py-1 border border-zinc-200 rounded-md text-[11px] bg-white"
                                  >
                                    {!matchingMyBank && <option value="">-- Chọn STK cá nhân --</option>}
                                    {myActiveBankAccounts.map((b) => (
                                      <option key={b.id} value={b.id}>
                                        {b.bankName} · {b.accountNumber}
                                      </option>
                                    ))}
                                  </select>
                                )}
                                {hasHandlerQr && (
                                  <button
                                    type="button"
                                    onClick={() => setOrderQrPreview(order)}
                                    className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-zinc-200 bg-white text-[11px] font-medium text-zinc-800 hover:bg-zinc-50"
                                  >
                                    <QrCode className="w-3 h-3 text-[#0F766E]" />
                                    <span>Xem QR thu tiền</span>
                                  </button>
                                )}
                              </div>
                            )}

                            {isLockedByOther && (
                              <div className="space-y-0.5">
                                <p className="text-xs font-medium text-zinc-800">
                                  Người xử lý: {order.handlerName || 'Nhân sự khác'}
                                </p>
                                <p className="text-[11px] font-mono text-zinc-500">
                                  {order.handlerBankName && order.handlerAccountNumber
                                    ? `${order.handlerBankName} · ••••${order.handlerAccountNumber.slice(-4)}`
                                    : 'Tài khoản cá nhân riêng (độc lập)'}
                                </p>
                              </div>
                            )}
                          </td>
                          <td className="py-3.5 pr-4 align-top text-right">
                            <p className="font-mono-tabular font-semibold text-zinc-950">
                              {formatVND(order.totalAmount)}
                            </p>
                            <p className="text-xs text-zinc-500">
                              {order.paymentMethod === 'qr' ? 'QR' : 'COD'} ·{' '}
                              {order.paymentStatus === 'paid' ? 'Đã thu' : 'Chưa thu'}
                            </p>
                          </td>
                          <td className="py-3.5 pr-4 align-top text-xs font-medium text-zinc-800">
                            {getStatusLabel(order.status)}
                          </td>
                          <td className="py-3.5 align-top text-right">
                            <div className="flex items-center justify-end gap-1.5 flex-wrap">
                              {order.paymentStatus === 'pending' && order.status !== 'cancelled' && (
                                <button
                                  type="button"
                                  disabled={isLockedByOther}
                                  title={isLockedByOther ? 'Đơn do nhân sự khác xử lý' : undefined}
                                  onClick={() => void onUpdateOrderStatus(order, order.status, true)}
                                  className="px-2.5 py-1.5 rounded-lg border border-zinc-200 text-xs font-medium hover:bg-zinc-100 disabled:opacity-45 disabled:cursor-not-allowed min-h-[34px]"
                                >
                                  Xác nhận thu tiền
                                </button>
                              )}
                              {order.status === 'pending' && (
                                <button
                                  type="button"
                                  disabled={isLockedByOther}
                                  title={isLockedByOther ? 'Đơn do nhân sự khác xử lý' : undefined}
                                  onClick={() => void onUpdateOrderStatus(order, 'preparing')}
                                  className="px-2.5 py-1.5 rounded-lg bg-zinc-900 text-white text-xs font-medium hover:bg-zinc-800 disabled:opacity-45 disabled:cursor-not-allowed min-h-[34px]"
                                >
                                  Nhận bếp
                                </button>
                              )}
                              {order.status === 'preparing' && (
                                <button
                                  type="button"
                                  disabled={isLockedByOther}
                                  title={isLockedByOther ? 'Đơn do nhân sự khác xử lý' : undefined}
                                  onClick={() =>
                                    void onUpdateOrderStatus(
                                      order,
                                      order.orderType === 'delivery' ? 'delivering' : 'completed',
                                      order.orderType !== 'delivery'
                                    )
                                  }
                                  className="px-2.5 py-1.5 rounded-lg bg-[#0F766E] text-white text-xs font-medium hover:bg-[#0D625B] disabled:opacity-45 disabled:cursor-not-allowed min-h-[34px]"
                                >
                                  {order.orderType === 'delivery' ? 'Giao hàng' : 'Hoàn thành'}
                                </button>
                              )}
                              {order.status === 'delivering' && (
                                <button
                                  type="button"
                                  disabled={isLockedByOther}
                                  title={isLockedByOther ? 'Đơn do nhân sự khác xử lý' : undefined}
                                  onClick={() => void onUpdateOrderStatus(order, 'completed', true)}
                                  className="px-2.5 py-1.5 rounded-lg bg-[#0F766E] text-white text-xs font-medium hover:bg-[#0D625B] disabled:opacity-45 disabled:cursor-not-allowed min-h-[34px]"
                                >
                                  Hoàn tất &amp; Cộng điểm
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 3. SUPER ADMIN & ADMIN: ADD STAFF + ROLE & BRANCH ASSIGNMENT */}
      {section === 'approvals' && canManageStaff && (
        <div className="space-y-6">
          {/* Add Staff Member & Pre-assign Role */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form
              onSubmit={handleCreateStaffInvite}
              className="lg:col-span-5 bg-white border border-zinc-200 rounded-2xl p-6 space-y-3.5"
            >
              <div className="flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-[#0F766E]" />
                <h2 className="text-base font-semibold text-zinc-950">Thêm nhân viên &amp; Phân quyền</h2>
              </div>
              <p className="text-xs text-zinc-500">
                Nhập email Google/Apple của nhân viên để cấp quyền trước. Khi nhân viên đăng nhập bằng email này, quyền sẽ tự động được kích hoạt.
              </p>

              <input
                type="text"
                required
                placeholder="Họ và tên nhân viên"
                value={inviteName}
                onChange={(e) => setInviteName(e.target.value)}
                className="w-full px-3 py-2 border border-zinc-200 rounded-lg text-sm min-h-[42px]"
              />
              <input
                type="email"
                required
                placeholder="Email Google / Apple (VD: nhanvien@gmail.com)"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                className="w-full px-3 py-2 border border-zinc-200 rounded-lg text-sm min-h-[42px]"
              />
              <input
                type="tel"
                placeholder="Số điện thoại"
                value={invitePhone}
                onChange={(e) => setInvitePhone(e.target.value)}
                className="w-full px-3 py-2 border border-zinc-200 rounded-lg text-sm min-h-[42px]"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <select
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value as StaffAssignableRole)}
                  aria-label="Vai trò nhân viên mới"
                  className="w-full px-3 py-2 border border-zinc-200 rounded-lg text-sm bg-white min-h-[42px]"
                >
                  <option value="staff">Nhân viên</option>
                  <option value="cashier">Thủ quỹ</option>
                  <option value="accountant">Kế toán</option>
                  {isSuperAdmin && <option value="admin">Quản trị viên (Admin)</option>}
                </select>
                <select
                  value={inviteBranchId}
                  onChange={(e) => setInviteBranchId(e.target.value)}
                  aria-label="Cơ sở làm việc"
                  className="w-full px-3 py-2 border border-zinc-200 rounded-lg text-sm bg-white min-h-[42px]"
                >
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="submit"
                className="w-full min-h-[44px] px-4 py-2.5 rounded-lg bg-[#0F766E] text-white text-sm font-medium hover:bg-[#0D625B] flex items-center justify-center gap-2"
              >
                <UserPlus className="w-4 h-4" />
                <span>Thêm &amp; Cấp quyền nhân viên</span>
              </button>
            </form>

            {/* Pre-assigned Staff Invites List */}
            <div className="lg:col-span-7 bg-white border border-zinc-200 rounded-2xl p-6 space-y-4">
              <h3 className="text-base font-semibold text-zinc-950">
                Nhân viên đã thêm theo Email ({staffInvites.length})
              </h3>
              {staffInvites.length === 0 ? (
                <p className="text-sm text-zinc-500 py-4">
                  Chưa có nhân viên nào được thêm trước. Bạn có thể thêm nhanh ở biểu mẫu bên cạnh.
                </p>
              ) : (
                <div className="divide-y divide-zinc-100 max-h-[340px] overflow-y-auto">
                  {staffInvites.map((inv) => {
                    const canEditInvite = isSuperAdmin || inv.assignedRole !== 'admin';
                    return (
                      <div key={inv.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-zinc-900 truncate">{inv.displayName}</p>
                          <p className="text-xs text-zinc-500 truncate">
                            {inv.email} · {inv.status === 'activated' ? 'Đã kích hoạt' : 'Chờ đăng nhập lần đầu'}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 flex-wrap shrink-0">
                          {canEditInvite ? (
                            <>
                              <select
                                aria-label={`Vai trò của ${inv.displayName}`}
                                value={inv.assignedRole}
                                onChange={(e) =>
                                  void onUpdateStaffInvite(
                                    inv,
                                    e.target.value as StaffAssignableRole,
                                    inv.branchId
                                  ).then(() => showToast(`Đã cập nhật quyền cho ${inv.displayName}.`))
                                }
                                className="px-2.5 py-1.5 border border-zinc-200 rounded-lg text-xs bg-white min-h-[36px]"
                              >
                                <option value="staff">Nhân viên</option>
                                <option value="cashier">Thủ quỹ</option>
                                <option value="accountant">Kế toán</option>
                                {isSuperAdmin && <option value="admin">Quản trị viên (Admin)</option>}
                              </select>
                              <select
                                aria-label={`Cơ sở của ${inv.displayName}`}
                                value={inv.branchId}
                                onChange={(e) =>
                                  void onUpdateStaffInvite(inv, inv.assignedRole, e.target.value).then(() =>
                                    showToast(`Đã chuyển cơ sở cho ${inv.displayName}.`)
                                  )
                                }
                                className="px-2.5 py-1.5 border border-zinc-200 rounded-lg text-xs bg-white min-h-[36px] max-w-[160px]"
                              >
                                {branches.map((b) => (
                                  <option key={b.id} value={b.id}>
                                    {b.name}
                                  </option>
                                ))}
                              </select>
                              <button
                                type="button"
                                onClick={() =>
                                  void onDeleteStaffInvite(inv.id).then(() =>
                                    showToast(`Đã xóa lời mời của ${inv.displayName}.`)
                                  )
                                }
                                aria-label="Xóa lời mời nhân viên"
                                className="p-2 rounded-lg text-zinc-400 hover:text-red-600 hover:bg-red-50 min-h-[36px]"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </>
                          ) : (
                            <span className="text-xs font-medium text-zinc-600">
                              {getRoleLabel(inv.assignedRole)}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Pending Role Requests */}
          <div className="bg-white border border-zinc-200 rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-2">
              <UserCheck className="w-5 h-5 text-[#0F766E]" />
              <h2 className="text-base font-semibold text-zinc-950">
                Yêu cầu phân quyền chờ phê duyệt ({pendingStaffUsers.length})
              </h2>
            </div>

            {pendingStaffUsers.length === 0 ? (
              <p className="text-sm text-zinc-500 py-2">Không có tài khoản nhân sự nào đang chờ phê duyệt.</p>
            ) : (
              <div className="divide-y divide-zinc-200">
                {pendingStaffUsers.map((u) => {
                  const canApproveThis = isSuperAdmin || u.requestedRole !== 'admin';
                  return (
                    <div key={u.uid} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="space-y-1">
                        <p className="text-sm font-semibold text-zinc-950">
                          {u.displayName}{' '}
                          <span className="text-xs font-normal text-zinc-500">
                            ({u.provider === 'google' ? 'Google' : 'Apple'})
                          </span>
                        </p>
                        <p className="text-xs text-zinc-600">
                          {u.email} · SĐT: {u.phone || 'Chưa có'}
                        </p>
                        <p className="text-xs font-medium text-[#0F766E]">
                          Đăng ký vai trò: {getRoleLabel(u.requestedRole)} · Cơ sở:{' '}
                          {branches.find((b) => b.id === u.branchId)?.name || 'Toàn hệ thống'}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {canApproveThis ? (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                void onApproveUserRole(
                                  u.uid,
                                  u.requestedRole as UserRole,
                                  'approved',
                                  u.branchId || branches[0]?.id || ''
                                ).then(() => showToast(`Đã duyệt quyền ${getRoleLabel(u.requestedRole)} cho ${u.displayName}.`))
                              }
                              className="px-4 py-2 rounded-lg bg-[#0F766E] text-white text-xs font-medium hover:bg-[#0D625B] min-h-[40px] flex items-center gap-1.5"
                            >
                              <Check className="w-4 h-4" />
                              <span>Chấp nhận</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                void onApproveUserRole(u.uid, 'customer', 'rejected', '').then(() =>
                                  showToast(`Đã từ chối yêu cầu của ${u.displayName}.`)
                                )
                              }
                              className="px-3.5 py-2 rounded-lg border border-red-200 text-red-700 text-xs font-medium hover:bg-red-50 min-h-[40px] flex items-center gap-1.5"
                            >
                              <X className="w-4 h-4" />
                              <span>Từ chối</span>
                            </button>
                          </>
                        ) : (
                          <span className="text-xs text-zinc-500">Cần Super Admin phê duyệt quyền Admin</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* All Users & Role/Branch Management */}
          <div className="bg-white border border-zinc-200 rounded-2xl p-6 space-y-4">
            <h3 className="text-base font-semibold text-zinc-950">
              Quản lý phân quyền tài khoản ({users.length})
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-zinc-200 text-xs text-zinc-500">
                    <th className="py-2.5 pr-4 font-medium">Thành viên / Nhân sự</th>
                    <th className="py-2.5 pr-4 font-medium">Email / Nền tảng</th>
                    <th className="py-2.5 pr-4 font-medium">Vai trò</th>
                    <th className="py-2.5 pr-4 font-medium">Cơ sở làm việc</th>
                    <th className="py-2.5 font-medium text-right">Phân quyền</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {users.map((u) => {
                    const canModifyUser =
                      u.role !== 'super_admin' && (isSuperAdmin || u.role !== 'admin');
                    return (
                      <tr key={u.uid}>
                        <td className="py-3 pr-4 font-medium text-zinc-900">{u.displayName}</td>
                        <td className="py-3 pr-4 text-xs text-zinc-600">
                          {u.email} ({u.provider})
                        </td>
                        <td className="py-3 pr-4 text-xs font-medium text-zinc-800">
                          {getRoleLabel(u.role)} · {u.approvalStatus}
                        </td>
                        <td className="py-3 pr-4 text-xs text-zinc-600">
                          {canModifyUser ? (
                            <select
                              aria-label={`Chọn cơ sở cho ${u.displayName}`}
                              value={u.branchId || branches[0]?.id || ''}
                              onChange={(e) =>
                                void onApproveUserRole(
                                  u.uid,
                                  u.role,
                                  'approved',
                                  e.target.value
                                ).then(() => showToast(`Đã cập nhật cơ sở cho ${u.displayName}.`))
                              }
                              className="px-2 py-1 border border-zinc-200 rounded-lg text-xs bg-white min-h-[34px] max-w-[170px]"
                            >
                              {branches.map((b) => (
                                <option key={b.id} value={b.id}>
                                  {b.name}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <span>Toàn hệ thống</span>
                          )}
                        </td>
                        <td className="py-3 text-right">
                          {canModifyUser && (
                            <select
                              aria-label={`Đổi vai trò cho ${u.displayName}`}
                              value={u.role}
                              onChange={(e) =>
                                void onApproveUserRole(
                                  u.uid,
                                  e.target.value as UserRole,
                                  'approved',
                                  u.branchId || branches[0]?.id || ''
                                ).then(() => showToast(`Đã phân quyền cho ${u.displayName}.`))
                              }
                              className="px-2.5 py-1.5 border border-zinc-200 rounded-lg text-xs bg-white min-h-[36px]"
                            >
                              {isSuperAdmin && <option value="admin">Quản trị viên (Admin)</option>}
                              <option value="staff">Nhân viên</option>
                              <option value="cashier">Thủ quỹ</option>
                              <option value="accountant">Kế toán</option>
                              <option value="customer">Khách hàng</option>
                            </select>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 4. BRANCHES (CREATE / MANUAL EDIT / DELETE) & PRODUCT QR CATALOG */}
      {section === 'catalog' && canManageCatalog && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Branches */}
          <div className="lg:col-span-5 bg-white border border-zinc-200 rounded-2xl p-6 space-y-5">
            <div className="flex items-center gap-2">
              <Building2 className="w-5 h-5 text-[#0F766E]" />
              <h2 className="text-base font-semibold text-zinc-950">Quản lý &amp; Cập nhật cơ sở</h2>
            </div>

            {editingBranch ? (
              <form onSubmit={handleSaveBranchEdit} className="space-y-3 bg-[#FAFAFA] p-4 rounded-xl border border-zinc-200">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-zinc-900">Chỉnh sửa thông tin cơ sở</span>
                  <button
                    type="button"
                    onClick={() => setEditingBranch(null)}
                    className="text-xs text-zinc-500 hover:text-zinc-900"
                  >
                    Hủy
                  </button>
                </div>
                <input
                  type="text"
                  required
                  value={editingBranch.name}
                  onChange={(e) => setEditingBranch({ ...editingBranch, name: e.target.value })}
                  placeholder="Tên cơ sở"
                  className="w-full px-3 py-2 bg-white border border-zinc-200 rounded-lg text-sm min-h-[40px]"
                />
                <input
                  type="text"
                  required
                  value={editingBranch.address}
                  onChange={(e) => setEditingBranch({ ...editingBranch, address: e.target.value })}
                  placeholder="Địa chỉ cơ sở"
                  className="w-full px-3 py-2 bg-white border border-zinc-200 rounded-lg text-sm min-h-[40px]"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="tel"
                    required
                    value={editingBranch.phone}
                    onChange={(e) => setEditingBranch({ ...editingBranch, phone: e.target.value })}
                    placeholder="Hotline"
                    className="w-full px-3 py-2 bg-white border border-zinc-200 rounded-lg text-sm min-h-[40px]"
                  />
                  <input
                    type="text"
                    required
                    value={editingBranch.openHours}
                    onChange={(e) => setEditingBranch({ ...editingBranch, openHours: e.target.value })}
                    placeholder="Giờ mở cửa"
                    className="w-full px-3 py-2 bg-white border border-zinc-200 rounded-lg text-sm min-h-[40px]"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full min-h-[40px] px-4 py-2 rounded-lg bg-[#0F766E] text-white text-sm font-medium hover:bg-[#0D625B]"
                >
                  Lưu thay đổi cơ sở
                </button>
              </form>
            ) : (
              <form onSubmit={handleCreateBranch} className="space-y-3 border-b border-zinc-200 pb-5">
                <input
                  type="text"
                  required
                  placeholder="Tên cơ sở mới (VD: Bếp Phố — Bình Thạnh)"
                  value={newBranchName}
                  onChange={(e) => setNewBranchName(e.target.value)}
                  className="w-full px-3 py-2 border border-zinc-200 rounded-lg text-sm min-h-[42px]"
                />
                <input
                  type="text"
                  required
                  placeholder="Địa chỉ cơ sở"
                  value={newBranchAddress}
                  onChange={(e) => setNewBranchAddress(e.target.value)}
                  className="w-full px-3 py-2 border border-zinc-200 rounded-lg text-sm min-h-[42px]"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="tel"
                    required
                    placeholder="Hotline"
                    value={newBranchPhone}
                    onChange={(e) => setNewBranchPhone(e.target.value)}
                    className="w-full px-3 py-2 border border-zinc-200 rounded-lg text-sm min-h-[42px]"
                  />
                  <input
                    type="text"
                    placeholder="Giờ mở cửa"
                    value={newBranchHours}
                    onChange={(e) => setNewBranchHours(e.target.value)}
                    className="w-full px-3 py-2 border border-zinc-200 rounded-lg text-sm min-h-[42px]"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full min-h-[42px] px-4 py-2 rounded-lg bg-[#0F766E] text-white text-sm font-medium hover:bg-[#0D625B] flex items-center justify-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  <span>Thêm cơ sở mới</span>
                </button>
              </form>
            )}

            <div className="divide-y divide-zinc-100">
              {branches.map((b) => (
                <div key={b.id} className="py-3 space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-zinc-900 truncate">{b.name}</p>
                      <p className="text-xs text-zinc-500">{b.address}</p>
                      <p className="text-xs text-zinc-400 mt-0.5">
                        {b.phone} · {b.openHours}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setEditingBranch({ ...b })}
                        aria-label={`Sửa cơ sở ${b.name}`}
                        className="p-2 rounded-lg border border-zinc-200 text-zinc-600 hover:bg-zinc-50 min-h-[34px]"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void onToggleBranchStatus(b)}
                        className={`px-2.5 py-1 rounded-lg border text-xs font-medium min-h-[34px] ${
                          b.status === 'active'
                            ? 'border-emerald-200 text-emerald-700 bg-emerald-50'
                            : 'border-zinc-200 text-zinc-600 bg-zinc-50'
                        }`}
                      >
                        {b.status === 'active' ? 'Đang mở' : 'Tạm nghỉ'}
                      </button>
                      {branches.length > 1 && (
                        confirmDeleteBranchId === b.id ? (
                          <button
                            type="button"
                            onClick={() => {
                              void onDeleteBranch(b.id).then(() => {
                                setConfirmDeleteBranchId(null);
                                showToast(`Đã xóa cơ sở ${b.name}.`);
                              });
                            }}
                            className="px-2 py-1 rounded-lg bg-red-600 text-white text-xs font-medium min-h-[34px]"
                          >
                            Xác nhận xóa
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteBranchId(b.id)}
                            aria-label={`Xóa cơ sở ${b.name}`}
                            className="p-2 rounded-lg text-zinc-400 hover:text-red-600 hover:bg-red-50 min-h-[34px]"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Products & Per-Product QR */}
          <div className="lg:col-span-7 bg-white border border-zinc-200 rounded-2xl p-6 space-y-5">
            <h2 className="text-base font-semibold text-zinc-950">Thực đơn &amp; Mã QR từng sản phẩm</h2>

            {editingProduct ? (
              <form onSubmit={handleSaveProductEdit} className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#FAFAFA] p-4 rounded-xl border border-zinc-200">
                <div className="sm:col-span-2 flex items-center justify-between">
                  <span className="text-xs font-semibold text-zinc-900">
                    Chỉnh sửa món ăn ({editingProduct.sku})
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingProduct(null);
                      setShowEditImagePicker(false);
                    }}
                    className="text-xs text-zinc-500 hover:text-zinc-900"
                  >
                    Hủy
                  </button>
                </div>
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-zinc-600">Tên món ăn</span>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={120}
                    value={editingProduct.name}
                    onChange={(e) => setEditingProduct({ ...editingProduct, name: e.target.value })}
                    className="w-full px-3 py-2 bg-white border border-zinc-200 rounded-lg text-sm min-h-[40px]"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-zinc-600">Mã SKU</span>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={40}
                    value={editingProduct.sku}
                    onChange={(e) => setEditingProduct({ ...editingProduct, sku: e.target.value.toUpperCase() })}
                    className="w-full px-3 py-2 bg-white border border-zinc-200 rounded-lg text-sm font-mono uppercase min-h-[40px]"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-zinc-600">Danh mục</span>
                  <select
                    value={editingProduct.category}
                    onChange={(e) => setEditingProduct({ ...editingProduct, category: e.target.value as ProductCategory })}
                    className="w-full px-3 py-2 bg-white border border-zinc-200 rounded-lg text-sm min-h-[40px]"
                  >
                    <option value="Món chính">Món chính</option>
                    <option value="Đồ uống">Đồ uống</option>
                    <option value="Tráng miệng">Tráng miệng</option>
                    <option value="Combo">Combo</option>
                  </select>
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-zinc-600">Giá bán (VNĐ)</span>
                    <input
                      type="number"
                      required
                      min={0}
                      max={100000000}
                      step={1000}
                      value={editingProduct.price}
                      onChange={(e) => {
                        const nextPrice = Number(e.target.value) || 0;
                        setEditingProduct({
                          ...editingProduct,
                          price: nextPrice,
                          pointsReward: Math.max(1, Math.round(nextPrice / 10000)),
                        });
                      }}
                      className="w-full px-3 py-2 bg-white border border-zinc-200 rounded-lg text-sm font-mono-tabular min-h-[40px]"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-zinc-600">Điểm thưởng</span>
                    <input
                      type="number"
                      required
                      min={0}
                      max={10000}
                      value={editingProduct.pointsReward}
                      onChange={(e) =>
                        setEditingProduct({
                          ...editingProduct,
                          pointsReward: Math.max(0, Number(e.target.value) || 0),
                        })
                      }
                      className="w-full px-3 py-2 bg-white border border-zinc-200 rounded-lg text-sm font-mono-tabular min-h-[40px]"
                    />
                  </label>
                </div>
                <label className="sm:col-span-2 block space-y-1">
                  <span className="text-xs font-medium text-zinc-600">Mô tả món ăn</span>
                  <input
                    type="text"
                    required
                    minLength={1}
                    maxLength={400}
                    value={editingProduct.description}
                    onChange={(e) => setEditingProduct({ ...editingProduct, description: e.target.value })}
                    className="w-full px-3 py-2 bg-white border border-zinc-200 rounded-lg text-sm min-h-[40px]"
                  />
                </label>

                {/* Smart Image Preview & Picker for Edit */}
                <div className="sm:col-span-2 bg-white border border-zinc-200 rounded-xl p-3 space-y-3">
                  <div className="flex items-center gap-3">
                    <img
                      src={
                        editingProduct.imageUrl ||
                        matchSmartDishVisual(editingProduct.name, editingProduct.category).imageUrl
                      }
                      alt={editingProduct.name}
                      referrerPolicy="no-referrer"
                      className="w-16 h-12 rounded-lg object-cover bg-zinc-100 shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium text-zinc-900 truncate">Ảnh minh họa món ăn</p>
                      <p className="text-[11px] text-zinc-500 truncate">
                        {editingProduct.imageUrl || 'Tự động gợi ý theo tên món'}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          const smart = matchSmartDishVisual(editingProduct.name, editingProduct.category);
                          setEditingProduct({ ...editingProduct, imageUrl: smart.imageUrl });
                          showToast(`Đã chọn ảnh gợi ý: ${smart.label}`);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0F766E]/10 text-[#0F766E] text-xs font-medium hover:bg-[#0F766E]/15 min-h-[34px]"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Gợi ý theo tên</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowEditImagePicker((v) => !v)}
                        className="px-2.5 py-1.5 rounded-lg border border-zinc-200 text-xs text-zinc-700 hover:bg-zinc-50 min-h-[34px]"
                      >
                        {showEditImagePicker ? 'Đóng kho ảnh' : 'Đổi ảnh'}
                      </button>
                    </div>
                  </div>
                  {showEditImagePicker && (
                    <div className="space-y-2.5 pt-2 border-t border-zinc-100">
                      <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                        {DISH_IMAGE_PRESETS.map((preset) => (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() =>
                              setEditingProduct({ ...editingProduct, imageUrl: preset.imageUrl })
                            }
                            title={preset.label}
                            className={`rounded-lg overflow-hidden border-2 aspect-[4/3] ${
                              editingProduct.imageUrl === preset.imageUrl
                                ? 'border-[#0F766E]'
                                : 'border-transparent hover:border-zinc-300'
                            }`}
                          >
                            <img
                              src={preset.imageUrl}
                              alt={preset.label}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          </button>
                        ))}
                      </div>
                      <input
                        type="text"
                        maxLength={500}
                        placeholder="Hoặc dán đường dẫn ảnh (URL)..."
                        value={editingProduct.imageUrl || ''}
                        onChange={(e) =>
                          setEditingProduct({ ...editingProduct, imageUrl: e.target.value })
                        }
                        className="w-full px-3 py-1.5 bg-[#FAFAFA] border border-zinc-200 rounded-lg text-xs"
                      />
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  className="sm:col-span-2 min-h-[40px] px-4 py-2 rounded-lg bg-[#0F766E] text-white text-sm font-medium hover:bg-[#0D625B]"
                >
                  Lưu cập nhật món
                </button>
              </form>
            ) : (
              <form onSubmit={handleCreateProduct} className="grid grid-cols-1 sm:grid-cols-2 gap-3 border-b border-zinc-200 pb-5">
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={120}
                  placeholder="Tên món ăn / đồ uống (VD: Bún chả, Trà sữa...)"
                  value={newProdName}
                  onChange={(e) => handleNewProdNameChange(e.target.value)}
                  className="w-full px-3 py-2 border border-zinc-200 rounded-lg text-sm min-h-[42px]"
                />
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={40}
                  placeholder="Mã SKU (VD: BP-BN-09)"
                  value={newProdSku}
                  onChange={(e) => setNewProdSku(e.target.value)}
                  className="w-full px-3 py-2 border border-zinc-200 rounded-lg text-sm font-mono min-h-[42px]"
                />
                <select
                  value={newProdCategory}
                  onChange={(e) => {
                    setManualCategoryOverride(true);
                    setNewProdCategory(e.target.value as ProductCategory);
                  }}
                  className="w-full px-3 py-2 border border-zinc-200 rounded-lg text-sm bg-white min-h-[42px]"
                >
                  <option value="Món chính">Món chính</option>
                  <option value="Đồ uống">Đồ uống</option>
                  <option value="Tráng miệng">Tráng miệng</option>
                  <option value="Combo">Combo</option>
                </select>
                <input
                  type="number"
                  required
                  min={1000}
                  max={100000000}
                  step={1000}
                  placeholder="Giá bán (VNĐ)"
                  value={newProdPrice}
                  onChange={(e) => setNewProdPrice(e.target.value)}
                  className="w-full px-3 py-2 border border-zinc-200 rounded-lg text-sm font-mono-tabular min-h-[42px]"
                />
                <input
                  type="text"
                  maxLength={400}
                  placeholder="Mô tả ngắn món ăn..."
                  value={newProdDesc}
                  onChange={(e) => setNewProdDesc(e.target.value)}
                  className="sm:col-span-2 w-full px-3 py-2 border border-zinc-200 rounded-lg text-sm min-h-[42px]"
                />

                {/* Live Smart Dish Illustration Auto-Match Box */}
                <div className="sm:col-span-2 bg-[#FAFAFA] border border-zinc-200 rounded-xl p-3 space-y-3">
                  <div className="flex items-center gap-3">
                    <img
                      src={effectiveNewProdImageUrl}
                      alt={newProdName || 'Ảnh minh họa gợi ý'}
                      referrerPolicy="no-referrer"
                      className="w-20 h-14 rounded-lg object-cover bg-white border border-zinc-200 shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-900">
                        <Sparkles className="w-3.5 h-3.5 text-[#0F766E] shrink-0" />
                        <span className="truncate">
                          {manualImageOverride
                            ? 'Ảnh minh họa đã chọn thủ công'
                            : smartNewDishMatch.matchedByKeyword
                            ? `Tự động khớp: ${smartNewDishMatch.label}`
                            : `Gợi ý theo danh mục ${newProdCategory}`}
                        </span>
                      </div>
                      <p className="text-[11px] text-zinc-500 mt-0.5">
                        Ảnh tự động thay đổi theo tên món bạn đang nhập.
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {manualImageOverride && (
                        <button
                          type="button"
                          onClick={() => {
                            setManualImageOverride(false);
                            setNewProdImageUrl(smartNewDishMatch.imageUrl);
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-[#0F766E]/10 text-[#0F766E] text-xs font-medium min-h-[34px]"
                        >
                          Tự động
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setShowImagePicker((v) => !v)}
                        className="px-2.5 py-1.5 rounded-lg border border-zinc-200 bg-white text-xs text-zinc-700 hover:bg-zinc-50 min-h-[34px]"
                      >
                        {showImagePicker ? 'Đóng' : 'Đổi ảnh'}
                      </button>
                    </div>
                  </div>

                  {showImagePicker && (
                    <div className="space-y-2.5 pt-2 border-t border-zinc-200">
                      <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                        {DISH_IMAGE_PRESETS.map((preset) => (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => {
                              setManualImageOverride(true);
                              setNewProdImageUrl(preset.imageUrl);
                            }}
                            title={preset.label}
                            className={`rounded-lg overflow-hidden border-2 aspect-[4/3] ${
                              effectiveNewProdImageUrl === preset.imageUrl
                                ? 'border-[#0F766E]'
                                : 'border-transparent hover:border-zinc-300'
                            }`}
                          >
                            <img
                              src={preset.imageUrl}
                              alt={preset.label}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          </button>
                        ))}
                      </div>
                      <input
                        type="text"
                        maxLength={500}
                        placeholder="Hoặc dán đường dẫn ảnh riêng (URL <= 500 ký tự)..."
                        value={manualImageOverride ? newProdImageUrl : ''}
                        onChange={(e) => {
                          setManualImageOverride(true);
                          setNewProdImageUrl(e.target.value);
                        }}
                        className="w-full px-3 py-1.5 bg-white border border-zinc-200 rounded-lg text-xs"
                      />
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  className="sm:col-span-2 min-h-[42px] px-4 py-2 rounded-lg bg-zinc-900 text-white text-sm font-medium hover:bg-zinc-800 flex items-center justify-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  <span>Thêm món &amp; Sinh mã QR thanh toán</span>
                </button>
              </form>
            )}

            <div className="divide-y divide-zinc-100 max-h-[380px] overflow-y-auto">
              {products.length === 0 ? (
                <p className="py-8 text-center text-sm text-zinc-500">
                  Chưa có món ăn nào trong thực đơn. Hãy thêm món mới ở biểu mẫu phía trên.
                </p>
              ) : (
                products.map((p) => (
                  <div key={p.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={p.imageUrl || matchSmartDishVisual(p.name, p.category).imageUrl}
                        alt={p.name}
                        referrerPolicy="no-referrer"
                        className="w-12 h-9 rounded-lg object-cover bg-zinc-100 shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-zinc-900 truncate">{p.name}</p>
                        <p className="text-xs text-zinc-500 font-mono-tabular">
                          {p.sku} · {formatVND(p.price)} · +{p.pointsReward} điểm
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmDeleteProductId(null);
                          setShowEditImagePicker(false);
                          setEditingProduct({ ...p });
                        }}
                        aria-label={`Sửa ${p.name}`}
                        className="p-2 rounded-lg border border-zinc-200 text-zinc-600 hover:bg-zinc-50 min-h-[34px]"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenProductQr(p)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-zinc-200 text-xs font-medium hover:bg-zinc-50 min-h-[34px]"
                      >
                        <QrCode className="w-3.5 h-3.5" />
                        <span>QR</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void onToggleProductAvailable(p)}
                        className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium min-h-[34px] ${
                          p.isAvailable
                            ? 'border-emerald-200 text-emerald-700 bg-emerald-50'
                            : 'border-zinc-200 text-zinc-500 bg-zinc-50'
                        }`}
                      >
                        {p.isAvailable ? 'Đang bán' : 'Tạm hết'}
                      </button>
                      {confirmDeleteProductId === p.id ? (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              void onDeleteProduct(p.id).then(() => {
                                if (editingProduct?.id === p.id) setEditingProduct(null);
                                setConfirmDeleteProductId(null);
                                showToast(`Đã xóa món "${p.name}".`);
                              });
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-red-600 text-white text-xs font-medium hover:bg-red-700 min-h-[34px]"
                          >
                            Xác nhận xóa
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteProductId(null)}
                            className="px-2 py-1.5 rounded-lg border border-zinc-200 text-xs text-zinc-600 hover:bg-zinc-50 min-h-[34px]"
                          >
                            Hủy
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteProductId(p.id)}
                          aria-label={`Xóa ${p.name}`}
                          className="p-2 rounded-lg text-zinc-400 hover:text-red-600 hover:bg-red-50 min-h-[34px]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* 5. PROMOTIONS & AUTOMATED NOTIFICATIONS */}
      {section === 'promotions' && canManageCatalog && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleCreatePromo}
            className="lg:col-span-5 bg-white border border-zinc-200 rounded-2xl p-6 space-y-4"
          >
            <div className="flex items-center gap-2">
              <BellPlus className="w-5 h-5 text-[#0F766E]" />
              <h2 className="text-base font-semibold text-zinc-950">Tạo ưu đãi &amp; Gửi thông báo tự động</h2>
            </div>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-zinc-700">Tiêu đề ưu đãi</span>
              <input
                type="text"
                required
                placeholder="VD: Cuối tuần giảm 20% tất cả đồ uống"
                value={promoTitle}
                onChange={(e) => setPromoTitle(e.target.value)}
                className="w-full px-3 py-2 border border-zinc-200 rounded-lg text-sm min-h-[42px]"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-zinc-700">Nội dung thông báo tới khách hàng</span>
              <textarea
                required
                rows={3}
                placeholder="Nhập thông điệp khuyến mãi..."
                value={promoMessage}
                onChange={(e) => setPromoMessage(e.target.value)}
                className="w-full px-3 py-2 border border-zinc-200 rounded-lg text-sm"
              />
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs font-medium text-zinc-700">Mức giảm (%)</span>
                <input
                  type="number"
                  required
                  min={1}
                  max={100}
                  value={promoPercent}
                  onChange={(e) => setPromoPercent(e.target.value)}
                  className="w-full px-3 py-2 border border-zinc-200 rounded-lg text-sm font-mono-tabular min-h-[42px]"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-zinc-700">Mã khuyến mãi</span>
                <input
                  type="text"
                  required
                  placeholder="BEPPHO20"
                  value={promoCode}
                  onChange={(e) => setPromoCode(e.target.value)}
                  className="w-full px-3 py-2 border border-zinc-200 rounded-lg text-sm font-mono uppercase min-h-[42px]"
                />
              </label>
            </div>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-zinc-700">Đối tượng nhận thông báo</span>
              <select
                value={promoAudience}
                onChange={(e) => setPromoAudience(e.target.value as 'all' | 'loyalty' | 'vip')}
                className="w-full px-3 py-2 border border-zinc-200 rounded-lg text-sm bg-white min-h-[42px]"
              >
                <option value="all">Tất cả khách hàng</option>
                <option value="loyalty">Khách hàng thân thiết</option>
                <option value="vip">Hội viên Vàng &amp; Kim Cương</option>
              </select>
            </label>

            <label className="flex items-center gap-2.5 text-sm text-zinc-700 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={promoAutoNotify}
                onChange={(e) => setPromoAutoNotify(e.target.checked)}
                className="w-4 h-4 accent-[#0F766E]"
              />
              <span>Tự động gửi thông báo ngay khi phát hành ưu đãi</span>
            </label>

            <button
              type="submit"
              className="w-full min-h-[44px] px-4 py-2.5 rounded-lg bg-[#0F766E] text-white text-sm font-medium hover:bg-[#0D625B]"
            >
              Phát hành ưu đãi
            </button>
          </form>

          <div className="lg:col-span-7 bg-white border border-zinc-200 rounded-2xl p-6 space-y-4">
            <h3 className="text-base font-semibold text-zinc-950">Chiến dịch ưu đãi đang hoạt động</h3>
            <div className="divide-y divide-zinc-100">
              {promotions.map((p) => (
                <div key={p.id} className="py-3.5 space-y-1">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm font-semibold text-zinc-950">{p.title}</p>
                    <span className="font-mono text-xs font-semibold text-[#0F766E]">
                      {p.discountCode} (-{p.discountPercent}%)
                    </span>
                  </div>
                  <p className="text-xs text-zinc-600">{p.message}</p>
                  <p className="text-xs text-zinc-400">
                    Đối tượng: {p.targetAudience} · Tự động thông báo: {p.autoNotify ? 'Bật' : 'Tắt'}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 6. CLOUD + LOCAL SYNC VAULT */}
      {section === 'sync' && (
        <div className="bg-white border border-zinc-200 rounded-2xl p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-200 pb-4">
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-zinc-950">
                Đồng bộ dữ liệu Đám mây (Firestore) &amp; Cục bộ (IndexedDB)
              </h2>
              <p className="text-xs text-zinc-500">
                Đảm bảo an toàn tuyệt đối dữ liệu khách hàng và doanh thu ngay cả khi mất kết nối mạng.
              </p>
            </div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                disabled={syncing}
                onClick={() => void handleSyncNow()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0F766E] text-white text-xs sm:text-sm font-medium hover:bg-[#0D625B] min-h-[42px]"
              >
                <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
                <span>{syncing ? 'Đang đồng bộ...' : 'Đồng bộ ngay'}</span>
              </button>
              <button
                type="button"
                onClick={() => void exportLocalBackupJson()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-zinc-200 bg-white text-zinc-800 text-xs sm:text-sm font-medium hover:bg-zinc-50 min-h-[42px]"
              >
                <Download className="w-4 h-4" />
                <span>Sao lưu cục bộ (.json)</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="border border-zinc-200 rounded-xl p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-medium text-zinc-500">
                <Cloud className="w-4 h-4 text-[#0F766E]" />
                <span>Kết nối đám mây Firestore</span>
              </div>
              <p className="text-base font-semibold text-zinc-950">
                {isOnline ? 'Trực tuyến — Đồng bộ thời gian thực' : 'Ngoại tuyến — Đang lưu hàng đợi cục bộ'}
              </p>
              <p className="text-xs text-zinc-500">Tự động đẩy lên đám mây ngay khi có mạng.</p>
            </div>

            <div className="border border-zinc-200 rounded-xl p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-medium text-zinc-500">
                <HardDrive className="w-4 h-4 text-[#0F766E]" />
                <span>Kho lưu trữ cục bộ IndexedDB</span>
              </div>
              <p className="text-base font-semibold text-zinc-950 font-mono-tabular">
                {Object.values(syncStats.collections).reduce((a, b) => a + b, 0)} bản ghi
              </p>
              <p className="text-xs text-zinc-500">
                Lần đồng bộ cuối:{' '}
                {syncStats.lastSyncedAt
                  ? new Date(syncStats.lastSyncedAt).toLocaleString('vi-VN')
                  : 'Vừa xong'}
              </p>
            </div>

            <div className="border border-zinc-200 rounded-xl p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-medium text-zinc-500">
                {isOnline ? (
                  <Database className="w-4 h-4 text-[#0F766E]" />
                ) : (
                  <ShieldAlert className="w-4 h-4 text-amber-600" />
                )}
                <span>Bảo vệ toàn vẹn dữ liệu</span>
              </div>
              <p className="text-base font-semibold text-zinc-950">Đa tầng Đám mây + Cục bộ</p>
              <p className="text-xs text-zinc-500">
                Hỗ trợ xuất báo cáo Excel (.xlsx) và JSON dự phòng.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Order Handler Personal VietQR Preview Modal */}
      {orderQrPreview && orderQrPreview.handlerBankBin && orderQrPreview.handlerAccountNumber && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/50 backdrop-blur-xs p-4"
          onClick={() => setOrderQrPreview(null)}
        >
          <div
            className="w-full max-w-sm bg-white rounded-2xl border border-zinc-200 p-6 space-y-4 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
              <div>
                <h3 className="text-base font-semibold text-zinc-950">
                  Mã VietQR nhận tiền đơn {orderQrPreview.orderCode}
                </h3>
                <p className="text-xs text-zinc-500">
                  Người xử lý: {orderQrPreview.handlerName || currentUser.displayName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOrderQrPreview(null)}
                aria-label="Đóng mã QR đơn hàng"
                className="p-1.5 rounded-lg text-zinc-500 hover:bg-zinc-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-col items-center justify-center bg-[#FAFAFA] border border-zinc-200 rounded-xl p-5 space-y-2.5">
              <div className="bg-white p-3 rounded-xl border border-zinc-200">
                <QRCodeSVG
                  value={buildVietQrPayload({
                    bankBin: orderQrPreview.handlerBankBin,
                    accountNumber: orderQrPreview.handlerAccountNumber,
                    amount: orderQrPreview.totalAmount,
                    description: `BEPPHO ${orderQrPreview.orderCode}`,
                  })}
                  size={184}
                  level="M"
                />
              </div>
              <p className="font-mono-tabular text-lg font-bold text-[#0F766E]">
                {formatVND(orderQrPreview.totalAmount)}
              </p>
            </div>

            <div className="bg-zinc-50 border border-zinc-200 rounded-xl p-3 text-xs space-y-1">
              <div className="flex justify-between gap-2">
                <span className="text-zinc-500">Ngân hàng</span>
                <span className="font-semibold text-zinc-900">
                  {orderQrPreview.handlerBankName} ({orderQrPreview.handlerBankCode})
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-zinc-500">Số tài khoản</span>
                <span className="font-mono font-semibold text-zinc-950">
                  {orderQrPreview.handlerAccountNumber}
                </span>
              </div>
              {orderQrPreview.handlerAccountHolder && (
                <div className="flex justify-between gap-2">
                  <span className="text-zinc-500">Chủ tài khoản</span>
                  <span className="font-semibold text-zinc-900">
                    {orderQrPreview.handlerAccountHolder}
                  </span>
                </div>
              )}
              <div className="flex justify-between gap-2">
                <span className="text-zinc-500">Nội dung CK</span>
                <span className="font-mono text-zinc-800">
                  BEPPHO {orderQrPreview.orderCode}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setOrderQrPreview(null)}
              className="w-full min-h-[42px] px-4 py-2 rounded-lg bg-zinc-900 text-white text-sm font-medium hover:bg-zinc-800"
            >
              Đóng
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
