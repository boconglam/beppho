import React, { useMemo, useState } from 'react';
import { Minus, Plus, QrCode, ShoppingBag, Trash2, Truck, Store, X } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import {
  Branch,
  CartItem,
  OrderType,
  PaymentMethod,
  Promotion,
  Redemption,
  UserProfile,
  formatVND,
} from '../types/app';

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  items: CartItem[];
  onUpdateQty: (productId: string, delta: number) => void;
  onRemoveItem: (productId: string) => void;
  selectedBranch: Branch;
  userProfile: UserProfile | null;
  promotions: Promotion[];
  unusedRedemptions: Redemption[];
  initialPromoCode?: string;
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
  }) => Promise<void>;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  isOpen,
  onClose,
  items,
  onUpdateQty,
  onRemoveItem,
  selectedBranch,
  userProfile,
  promotions,
  unusedRedemptions,
  initialPromoCode = '',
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
                  <div className="bg-[#FAFAFA] border border-zinc-200 rounded-xl p-4 flex items-center gap-4">
                    <div className="bg-white p-2 rounded-lg border border-zinc-200 shrink-0">
                      <QRCodeSVG
                        value={`BEPPHO|ORDER|${selectedBranch.id}|${totalAmount}`}
                        size={88}
                        level="M"
                      />
                    </div>
                    <div className="text-xs text-zinc-600 space-y-1">
                      <p className="font-semibold text-zinc-900">Mã QR thanh toán đơn hàng</p>
                      <p>Quét bằng app ngân hàng để thanh toán nhanh số tiền <span className="font-mono-tabular font-semibold text-zinc-900">{formatVND(totalAmount)}</span>.</p>
                    </div>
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
