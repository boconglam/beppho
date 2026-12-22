import React from 'react';
import { BellRing, ChevronRight, X } from 'lucide-react';
import { Order, formatVND } from '../types/app';

interface SellerOrderAlertBannerProps {
  alerts: Order[];
  onViewOrder: (order: Order) => void;
  onDismiss: (orderId: string) => void;
  onDismissAll: () => void;
}

export const SellerOrderAlertBanner: React.FC<SellerOrderAlertBannerProps> = ({
  alerts,
  onViewOrder,
  onDismiss,
  onDismissAll,
}) => {
  if (alerts.length === 0) return null;

  const latest = alerts[0];
  const itemSummary = latest.items
    .slice(0, 2)
    .map((item) => `${item.name} ×${item.quantity}`)
    .join(', ');
  const extraItems = latest.items.length > 2 ? ` +${latest.items.length - 2} món` : '';

  return (
    <div
      role="alert"
      aria-live="assertive"
      className="fixed top-14 md:top-20 right-4 z-50 w-[calc(100vw-2rem)] max-w-sm bg-white border-2 border-[#0F766E] rounded-2xl shadow-xl p-4 space-y-3"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[#0F766E]/10 text-[#0F766E] flex items-center justify-center shrink-0">
            <BellRing className="w-5 h-5 animate-bounce" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#0F766E] uppercase tracking-wide">
              Đơn hàng mới từ khách hàng
            </p>
            <p className="text-sm font-bold text-zinc-950 truncate">
              {latest.orderCode} · {formatVND(latest.totalAmount)}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onDismiss(latest.id)}
          aria-label="Đóng thông báo đơn mới"
          className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="bg-[#FAFAFA] border border-zinc-200 rounded-xl px-3 py-2.5 text-xs text-zinc-700 space-y-1">
        <p className="font-medium text-zinc-900">
          {latest.customerName} · {latest.customerPhone}
        </p>
        <p className="text-zinc-600 truncate">
          {latest.orderType === 'delivery' ? 'Giao tận nơi' : 'Nhận tại cơ sở'} · {latest.branchName}
        </p>
        <p className="text-zinc-600 truncate">
          {itemSummary}
          {extraItems} · {latest.paymentMethod === 'qr' ? 'VietQR' : 'Tiền mặt (COD)'}
        </p>
      </div>

      <div className="flex items-center justify-between gap-2">
        {alerts.length > 1 ? (
          <button
            type="button"
            onClick={onDismissAll}
            className="text-xs text-zinc-500 hover:text-zinc-800 px-2 py-1.5"
          >
            Bỏ qua ({alerts.length} đơn)
          </button>
        ) : (
          <span className="text-[11px] text-zinc-500">Chờ người bán xác nhận</span>
        )}

        <button
          type="button"
          onClick={() => onViewOrder(latest)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0F766E] text-white text-xs font-medium hover:bg-[#0D625B] transition-colors min-h-[38px]"
        >
          <span>Xem &amp; Nhận đơn</span>
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
