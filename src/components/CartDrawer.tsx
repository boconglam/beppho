import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Check,
  Copy,
  Minus,
  Plus,
  QrCode,
  ShoppingBag,
  Store,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import {
  BankAccount,
  Branch,
  CartItem,
  OrderType,
  PaymentMethod,
  Promotion,
  Redemption,
  UserProfile,
  formatVND,
} from '../types/app';
import {
  VIETNAM_BANKS,
  buildVietQrPayload,
  findVietnamBankByBin,
  getPersonalBankAccounts,
  normalizeVietQrText,
} from '../lib/vietnamBanks';

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  items: CartItem[];
  onUpdateQty: (productId: string, delta: number) => void;
  onRemoveItem: (productId: string) => void;
  selectedBranch: Branch;
  bankAccounts: BankAccount[];
  userProfile: UserProfile | null;
  promotions: Promotion[];
  unusedRedemptions: Redemption[];
  initialPromoCode?: string;
  onSavePersonalBank: (
    account: Omit<BankAccount, 'id' | 'ownerUid' | 'ownerName' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onRequireLogin: () => void;
  onSubmitOrder: (payload: {
    customerName: string;
    customerPhone: string;
    deliveryAddress: string;
    orderType: OrderType;
    paymentMethod: PaymentMethod;
    note: string;
    discountAmount: number;
    redemptionId?: string;
    promoCodeApplied?: string;
    bankLabel?: string;
  }) => Promise<void>;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  isOpen,
  onClose,
  items,
  onUpdateQty,
  onRemoveItem,
  selectedBranch,
  bankAccounts,
  userProfile,
  promotions,
  unusedRedemptions,
  initialPromoCode = '',
  onSavePersonalBank,
  onRequireLogin,
  onSubmitOrder,
}) => {
  const [orderType, setOrderType] = useState<OrderType>('delivery');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('qr');
  const [customerName, setCustomerName] = useState(userProfile?.displayName || '');
  const [customerPhone, setCustomerPhone] = useState(userProfile?.phone || '');
  const [deliveryAddress, setDeliveryAddress] = useState(userProfile?.address || '');
  const [note, setNote] = useState('');
  const [promoCodeInput, setPromoCodeInput] = useState(initialPromoCode);
  const [selectedRedemptionId, setSelectedRedemptionId] = useState<string>('');
  const [selectedBankId, setSelectedBankId] = useState<string>('');
  const [useCustomBank, setUseCustomBank] = useState<boolean>(false);
  const [customBankBin, setCustomBankBin] = useState<string>(VIETNAM_BANKS[0].bin);
  const [customAccNumber, setCustomAccNumber] = useState<string>('');
  const [customAccHolder, setCustomAccHolder] = useState<string>('');
  const [savingBank, setSavingBank] = useState(false);
  const [copiedStk, setCopiedStk] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  React.useEffect(() => {
    if (userProfile) {
      if (!customerName) setCustomerName(userProfile.displayName);
      if (!customerPhone && userProfile.phone) setCustomerPhone(userProfile.phone);
      if (!deliveryAddress && userProfile.address) setDeliveryAddress(userProfile.address);
    }
  }, [userProfile, customerName, customerPhone, deliveryAddress]);

  React.useEffect(() => {
    if (initialPromoCode) {
      setPromoCodeInput(initialPromoCode);
    }
  }, [initialPromoCode]);

  const subtotal = useMemo(
    () => items.reduce((sum, i) => sum + i.product.price * i.quantity, 0),
    [items]
  );

  const deliveryFee = orderType === 'delivery' && subtotal > 0 && subtotal < 200000 ? 15000 : 0;

  const matchedPromo = useMemo(() => {
    const code = promoCodeInput.trim().toUpperCase();
    if (!code) return null;
    return promotions.find((p) => p.active && p.discountCode.toUpperCase() === code) || null;
  }, [promoCodeInput, promotions]);

  const selectedVoucher = useMemo(
    () => unusedRedemptions.find((r) => r.id === selectedRedemptionId) || null,
    [unusedRedemptions, selectedRedemptionId]
  );

  const promoDiscount = matchedPromo ? Math.round((subtotal * matchedPromo.discountPercent) / 100) : 0;
  const voucherDiscount = selectedVoucher ? selectedVoucher.discountAmount : 0;
  const discountAmount = Math.min(subtotal, promoDiscount + voucherDiscount);
  const totalAmount = Math.max(0, subtotal + deliveryFee - discountAmount);
  const totalPointsEarned = items.reduce((sum, i) => sum + i.product.pointsReward * i.quantity, 0);

  const myActiveBankAccounts = useMemo(() => {
    if (!userProfile) return [];
    return getPersonalBankAccounts(bankAccounts, userProfile.uid, selectedBranch.id).filter(
      (b) => b.active && (b.branchId === selectedBranch.id || b.branchId === 'all')
    );
  }, [bankAccounts, userProfile, selectedBranch.id]);

  useEffect(() => {
    if (myActiveBankAccounts.length === 0) {
      setSelectedBankId('');
      return;
    }
    if (!useCustomBank && !myActiveBankAccounts.some((b) => b.id === selectedBankId)) {
      setSelectedBankId(myActiveBankAccounts[0].id);
    }
  }, [myActiveBankAccounts, selectedBankId, useCustomBank]);

  const savedBankAccount = useMemo(
    () => (!useCustomBank ? myActiveBankAccounts.find((b) => b.id === selectedBankId) || null : null),
    [myActiveBankAccounts, selectedBankId, useCustomBank]
  );

  const activeBankAccount = useMemo(() => {
    if (savedBankAccount) return savedBankAccount;
    const cleanNum = customAccNumber.replace(/[^a-zA-Z0-9]/g, '');
    if (cleanNum.length < 4) return null;
    const meta = findVietnamBankByBin(customBankBin) || VIETNAM_BANKS[0];
    const cleanHolder = (
      normalizeVietQrText(customAccHolder, 120).toUpperCase() ||
      customAccHolder.trim() ||
      normalizeVietQrText(userProfile?.displayName || 'CHU TAI KHOAN', 120).toUpperCase()
    ).slice(0, 120);
    return {
      bankBin: meta.bin,
      bankCode: meta.code,
      bankName: meta.shortName,
      accountNumber: cleanNum,
      accountHolder: cleanHolder,
    };
  }, [savedBankAccount, customAccNumber, customBankBin, customAccHolder, userProfile]);

  const cartTransferNote = normalizeVietQrText(
    `BEPPHO ${customerPhone.replace(/\s+/g, '') || 'DONHANG'}`,
    40
  );

  const cartQrPayload = activeBankAccount
    ? buildVietQrPayload({
        bankBin: activeBankAccount.bankBin,
        accountNumber: activeBankAccount.accountNumber,
        amount: totalAmount,
        description: cartTransferNote,
      })
    : '';

  if (!isOpen) return null;

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!userProfile) {
      onRequireLogin();
      return;
    }
    if (items.length === 0) return;
    if (!customerName.trim() || customerPhone.trim().length < 8) {
      setErrorMsg('Vui lòng nhập đầy đủ họ tên và số điện thoại hợp lệ (ít nhất 8 số).');
      return;
    }
    if (orderType === 'delivery' && deliveryAddress.trim().length < 5) {
      setErrorMsg('Vui lòng nhập địa chỉ giao hàng chi tiết.');
      return;
    }

    setSubmitting(true);
    try {
      await onSubmitOrder({
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        deliveryAddress: orderType === 'delivery' ? deliveryAddress.trim() : 'Nhận tại cơ sở',
        orderType,
        paymentMethod,
        note: note.trim(),
        discountAmount,
        redemptionId: selectedVoucher?.id,
        promoCodeApplied: matchedPromo?.discountCode,
        bankLabel:
          paymentMethod === 'qr' && activeBankAccount
            ? `${activeBankAccount.bankName} (${activeBankAccount.accountNumber})`
            : undefined,
      });
      setNote('');
      setSelectedRedemptionId('');
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể đặt đơn hàng. Vui lòng thử lại.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex justify-end">
      <div className="w-full max-w-lg bg-white h-full flex flex-col border-l border-zinc-200">
        {/* Header */}
        <div className="px-6 py-4 border-b border-zinc-200 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-zinc-950">Giỏ hàng &amp; Đặt món</h2>
            <p className="text-xs text-zinc-500 mt-0.5">{selectedBranch.name}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng giỏ hàng"
            className="p-2 rounded-lg text-zinc-500 hover:bg-zinc-100 min-h-[44px] min-w-[44px] flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <form onSubmit={handleCheckout} className="flex-1 overflow-y-auto p-6 space-y-6">
          {items.length === 0 ? (
            <div className="py-16 text-center space-y-3">
              <div className="w-12 h-12 rounded-xl bg-zinc-100 text-zinc-500 flex items-center justify-center mx-auto">
                <ShoppingBag className="w-6 h-6" />
              </div>
              <p className="text-base font-medium text-zinc-900">Giỏ hàng đang trống</p>
              <p className="text-sm text-zinc-500">Hãy chọn món ăn hoặc thức uống từ thực đơn để bắt đầu đặt hàng.</p>
            </div>
          ) : (
            <>
              {/* Item List */}
              <div className="divide-y divide-zinc-200 border-b border-zinc-200 pb-4">
                {items.map(({ product, quantity }) => (
                  <div key={product.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-zinc-900 truncate">{product.name}</p>
                      <p className="font-mono-tabular text-xs text-zinc-500 mt-0.5">
                        {formatVND(product.price)} · +{product.pointsReward * quantity} điểm
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onUpdateQty(product.id, -1)}
                        aria-label="Giảm số lượng"
                        className="w-9 h-9 rounded-lg border border-zinc-200 flex items-center justify-center text-zinc-700 hover:bg-zinc-50"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-7 text-center font-mono-tabular text-sm font-medium">{quantity}</span>
                      <button
                        type="button"
                        onClick={() => onUpdateQty(product.id, 1)}
                        aria-label="Tăng số lượng"
                        className="w-9 h-9 rounded-lg border border-zinc-200 flex items-center justify-center text-zinc-700 hover:bg-zinc-50"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveItem(product.id)}
                        aria-label="Xóa món"
                        className="w-9 h-9 rounded-lg text-zinc-400 hover:text-red-600 flex items-center justify-center"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Order Type */}
              <div className="space-y-2">
                <span className="block text-xs font-medium text-zinc-700">Hình thức nhận món</span>
                <div className="grid grid-cols-2 gap-2 p-1 bg-zinc-100 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setOrderType('delivery')}
                    className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-xs sm:text-sm font-medium transition-colors min-h-[44px] ${
                      orderType === 'delivery' ? 'bg-white text-zinc-950 shadow-xs' : 'text-zinc-600'
                    }`}
                  >
                    <Truck className="w-4 h-4" />
                    <span>Giao tận nơi</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setOrderType('pickup')}
                    className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-xs sm:text-sm font-medium transition-colors min-h-[44px] ${
                      orderType === 'pickup' ? 'bg-white text-zinc-950 shadow-xs' : 'text-zinc-600'
                    }`}
                  >
                    <Store className="w-4 h-4" />
                    <span>Nhận tại cơ sở</span>
                  </button>
                </div>
              </div>

              {/* Delivery Info */}
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-zinc-700">Họ tên người nhận</span>
                    <input
                      type="text"
                      required
                      maxLength={120}
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Nguyễn Văn A"
                      className="w-full px-3 py-2.5 border border-zinc-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#0F766E] min-h-[44px]"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-zinc-700">Số điện thoại</span>
                    <input
                      type="tel"
                      required
                      maxLength={20}
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="0901234567"
                      className="w-full px-3 py-2.5 border border-zinc-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#0F766E] min-h-[44px]"
                    />
                  </label>
                </div>

                {orderType === 'delivery' && (
                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-zinc-700">Địa chỉ giao hàng tận nơi</span>
                    <input
                      type="text"
                      required
                      maxLength={250}
                      value={deliveryAddress}
                      onChange={(e) => setDeliveryAddress(e.target.value)}
                      placeholder="Số nhà, đường, phường/xã, quận/huyện..."
                      className="w-full px-3 py-2.5 border border-zinc-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#0F766E] min-h-[44px]"
                    />
                  </label>
                )}

                <label className="block space-y-1">
                  <span className="text-xs font-medium text-zinc-700">Ghi chú món ăn / giao hàng</span>
                  <input
                    type="text"
                    maxLength={300}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Ít đường, không hành, gọi trước khi giao..."
                    className="w-full px-3 py-2.5 border border-zinc-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#0F766E] min-h-[44px]"
                  />
                </label>
              </div>

              {/* Promo Code & Loyalty Voucher */}
              <div className="space-y-3 bg-[#FAFAFA] p-4 rounded-xl border border-zinc-200">
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-zinc-700">Mã ưu đãi khuyến mãi</span>
                  <input
                    type="text"
                    maxLength={32}
                    value={promoCodeInput}
                    onChange={(e) => setPromoCodeInput(e.target.value)}
                    placeholder="Nhập mã (VD: BEPPHO15)"
                    className="w-full px-3 py-2 bg-white border border-zinc-200 rounded-lg text-sm font-mono uppercase focus:outline-none focus:ring-2 focus:ring-[#0F766E] min-h-[40px]"
                  />
                  {matchedPromo && (
                    <p className="text-xs text-[#0F766E] font-medium mt-1">
                      Đã áp dụng: {matchedPromo.title} (-{matchedPromo.discountPercent}%)
                    </p>
                  )}
                </label>

                {unusedRedemptions.length > 0 && (
                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-zinc-700">Voucher đổi điểm của bạn</span>
                    <select
                      value={selectedRedemptionId}
                      onChange={(e) => setSelectedRedemptionId(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-zinc-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#0F766E] min-h-[40px]"
                    >
                      <option value="">-- Không sử dụng voucher --</option>
                      {unusedRedemptions.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.rewardTitle} (-{formatVND(r.discountAmount)})
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </div>

              {/* Payment Method */}
              <div className="space-y-3">
                <span className="block text-xs font-medium text-zinc-700">Phương thức thanh toán</span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('qr')}
                    className={`py-2.5 px-3 rounded-lg border text-xs sm:text-sm font-medium min-h-[44px] flex items-center justify-center gap-2 ${
                      paymentMethod === 'qr'
                        ? 'border-[#0F766E] bg-emerald-50/50 text-[#0F766E]'
                        : 'border-zinc-200 text-zinc-700'
                    }`}
                  >
                    <QrCode className="w-4 h-4" />
                    <span>Quét mã QR</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('cod')}
                    className={`py-2.5 px-3 rounded-lg border text-xs sm:text-sm font-medium min-h-[44px] flex items-center justify-center gap-2 ${
                      paymentMethod === 'cod'
                        ? 'border-[#0F766E] bg-emerald-50/50 text-[#0F766E]'
                        : 'border-zinc-200 text-zinc-700'
                    }`}
                  >
                    <span>Tiền mặt (COD)</span>
                  </button>
                </div>

                {paymentMethod === 'qr' && (
                  <div className="bg-[#FAFAFA] border border-zinc-200 rounded-xl p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-zinc-700 flex items-center gap-1.5">
                        <Building2 className="w-3.5 h-3.5 text-[#0F766E]" />
                        <span>Ngân hàng &amp; STK cá nhân nhận QR</span>
                      </span>
                      {myActiveBankAccounts.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setUseCustomBank((v) => !v)}
                          className="text-xs font-medium text-[#0F766E] hover:underline"
                        >
                          {useCustomBank ? 'Chọn STK đã lưu' : '+ Nhập STK khác'}
                        </button>
                      )}
                    </div>

                    {myActiveBankAccounts.length > 0 && !useCustomBank ? (
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                        {myActiveBankAccounts.map((acc) => {
                          const isSelected = savedBankAccount?.id === acc.id;
                          const meta = findVietnamBankByBin(acc.bankBin);
                          return (
                            <button
                              key={acc.id}
                              type="button"
                              onClick={() => {
                                setUseCustomBank(false);
                                setSelectedBankId(acc.id);
                              }}
                              className={`px-2.5 py-2 rounded-lg border text-left transition-colors min-h-[40px] ${
                                isSelected
                                  ? 'border-[#0F766E] bg-white text-zinc-950 shadow-2xs'
                                  : 'border-zinc-200 bg-zinc-50 text-zinc-600 hover:bg-white'
                              }`}
                            >
                              <div className="flex items-center gap-1.5">
                                <span
                                  className="w-2 h-2 rounded-full shrink-0"
                                  style={{ backgroundColor: meta?.accentColor || '#0F766E' }}
                                />
                                <span className="text-xs font-semibold truncate">{acc.bankName}</span>
                              </div>
                              <p className="text-[11px] font-mono text-zinc-500 truncate">
                                {acc.accountNumber}
                              </p>
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <select
                          aria-label="Chọn ngân hàng Việt Nam"
                          value={customBankBin}
                          onChange={(e) => setCustomBankBin(e.target.value)}
                          className="w-full px-3 py-2 bg-white border border-zinc-200 rounded-lg text-xs min-h-[38px]"
                        >
                          {VIETNAM_BANKS.map((b) => (
                            <option key={b.bin} value={b.bin}>
                              {b.shortName} ({b.code}) — {b.fullName}
                            </option>
                          ))}
                        </select>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <input
                            type="text"
                            maxLength={30}
                            placeholder="Nhập STK cá nhân (nếu tạo QR ngay)"
                            value={customAccNumber}
                            onChange={(e) =>
                              setCustomAccNumber(e.target.value.replace(/[^a-zA-Z0-9]/g, ''))
                            }
                            className="w-full px-3 py-2 bg-white border border-zinc-200 rounded-lg text-xs font-mono min-h-[38px]"
                          />
                          <input
                            type="text"
                            maxLength={120}
                            placeholder="Tên chủ tài khoản"
                            value={customAccHolder}
                            onChange={(e) => setCustomAccHolder(e.target.value)}
                            className="w-full px-3 py-2 bg-white border border-zinc-200 rounded-lg text-xs uppercase min-h-[38px]"
                          />
                        </div>
                        {userProfile && customAccNumber.replace(/[^a-zA-Z0-9]/g, '').length >= 4 && (
                          <button
                            type="button"
                            disabled={savingBank}
                            onClick={() => {
                              if (!activeBankAccount) return;
                              setSavingBank(true);
                              void onSavePersonalBank({
                                bankBin: activeBankAccount.bankBin,
                                bankCode: activeBankAccount.bankCode,
                                bankName: activeBankAccount.bankName,
                                accountNumber: activeBankAccount.accountNumber,
                                accountHolder: activeBankAccount.accountHolder,
                                branchId: 'all',
                                isDefault: myActiveBankAccounts.length === 0,
                                active: true,
                              }).finally(() => {
                                setSavingBank(false);
                                setUseCustomBank(false);
                              });
                            }}
                            className="w-full py-1.5 px-3 rounded-lg border border-[#0F766E]/40 bg-emerald-50/70 text-[#0F766E] text-xs font-medium hover:bg-emerald-100/70"
                          >
                            {savingBank ? 'Đang lưu...' : 'Lưu STK cá nhân này'}
                          </button>
                        )}
                      </div>
                    )}

                    {activeBankAccount && cartQrPayload ? (
                      <div className="flex items-center gap-3.5 pt-1">
                        <div className="bg-white p-2 rounded-lg border border-zinc-200 shrink-0">
                          <QRCodeSVG value={cartQrPayload} size={104} level="M" />
                        </div>
                        <div className="text-xs text-zinc-600 space-y-1 min-w-0 flex-1">
                          <p className="font-semibold text-zinc-900">
                            {activeBankAccount.bankName} ({activeBankAccount.bankCode})
                          </p>
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono font-semibold text-zinc-950 truncate">
                              {activeBankAccount.accountNumber}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                void navigator.clipboard.writeText(activeBankAccount.accountNumber);
                                setCopiedStk(true);
                                setTimeout(() => setCopiedStk(false), 1600);
                              }}
                              aria-label="Sao chép số tài khoản"
                              className="text-[#0F766E] hover:opacity-80 shrink-0"
                            >
                              {copiedStk ? (
                                <Check className="w-3.5 h-3.5" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                          <p className="text-[11px] text-zinc-500 truncate">
                            {activeBankAccount.accountHolder}
                          </p>
                          <p className="text-[11px] text-zinc-500">
                            Số tiền:{' '}
                            <span className="font-mono-tabular font-semibold text-zinc-900">
                              {formatVND(totalAmount)}
                            </span>
                          </p>
                          <p className="text-[11px] font-mono text-[#0F766E] truncate">
                            ND: {cartTransferNote}
                          </p>
                        </div>
                      </div>
                    ) : (
                      <p className="text-xs text-zinc-500 leading-relaxed">
                        Bạn có thể chọn ngân hàng và nhập STK cá nhân ở trên để tạo VietQR ngay, hoặc đặt đơn để nhận mã QR từ tài khoản cá nhân của người trực tiếp xử lý đơn hàng.
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* Totals Summary */}
              <div className="border-t border-zinc-200 pt-4 space-y-2 text-sm">
                <div className="flex justify-between text-zinc-600">
                  <span>Tạm tính</span>
                  <span className="font-mono-tabular">{formatVND(subtotal)}</span>
                </div>
                <div className="flex justify-between text-zinc-600">
                  <span>Phí giao hàng</span>
                  <span className="font-mono-tabular">{deliveryFee === 0 ? 'Miễn phí' : formatVND(deliveryFee)}</span>
                </div>
                {discountAmount > 0 && (
                  <div className="flex justify-between text-[#0F766E]">
                    <span>Giảm giá ưu đãi</span>
                    <span className="font-mono-tabular">-{formatVND(discountAmount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-base font-bold text-zinc-950 pt-2 border-t border-zinc-200">
                  <span>Tổng thanh toán</span>
                  <span className="font-mono-tabular">{formatVND(totalAmount)}</span>
                </div>
                <p className="text-xs text-[#B45309] font-medium">
                  Điểm thưởng nhận được khi hoàn tất: +{totalPointsEarned} điểm
                </p>
              </div>

              {errorMsg && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                  {errorMsg}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-[#0F766E] text-white text-sm font-semibold hover:bg-[#0D625B] disabled:opacity-60 transition-colors"
              >
                {!userProfile
                  ? 'Đăng nhập để hoàn tất đặt món'
                  : submitting
                  ? 'Đang gửi đơn hàng...'
                  : `Xác nhận đặt món · ${formatVND(totalAmount)}`}
              </button>
            </>
          )}
        </form>
      </div>
    </div>
  );
};
