import React from 'react';
import { Bell, Check, Clock, PackageCheck, Truck, UserCheck, XCircle } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { AppNotification, Order, UserProfile, formatVND, getStatusLabel, toJsDate } from '../types/app';
import { buildVietQrPayload, normalizeVietQrText } from '../lib/vietnamBanks';

interface OrdersViewProps {
  userProfile: UserProfile | null;
  orders: Order[];
  notifications: AppNotification[];
  readNotificationIds: Record<string, boolean>;
  onMarkNotificationRead: (id: string) => Promise<void>;
  onApplyPromoCode: (code: string) => void;
  onCancelOrder: (orderId: string) => Promise<void>;
  onOpenAuth: () => void;
}

export const OrdersView: React.FC<OrdersViewProps> = ({
  userProfile,
  orders,
  notifications,
  readNotificationIds,
  onMarkNotificationRead,
  onApplyPromoCode,
  onCancelOrder,
  onOpenAuth,
}) => {
  const getStatusIcon = (status: Order['status']) => {
    switch (status) {
      case 'pending':
        return <Clock className="w-4 h-4 text-amber-600" />;
      case 'preparing':
        return <PackageCheck className="w-4 h-4 text-sky-600" />;
      case 'delivering':
        return <Truck className="w-4 h-4 text-[#0F766E]" />;
      case 'completed':
        return <Check className="w-4 h-4 text-emerald-600" />;
      case 'cancelled':
        return <XCircle className="w-4 h-4 text-red-600" />;
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-24 md:pb-12 space-y-10">
      {/* Automated Promotional Notifications */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Bell className="w-5 h-5 text-[#0F766E]" />
            <h1 className="font-display text-2xl font-bold text-zinc-950">Thông báo ưu đãi tự động</h1>
          </div>
          <span className="text-xs text-zinc-500">Cập nhật theo thời gian thực</span>
        </div>

        {notifications.length === 0 ? (
          <div className="bg-white border border-zinc-200 rounded-2xl p-6 text-sm text-zinc-500">
            Hiện chưa có thông báo ưu đãi mới.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {notifications.map((notif) => {
              const isRead = Boolean(readNotificationIds[notif.id]);
              return (
                <div
                  key={notif.id}
                  className={`border rounded-2xl p-5 flex flex-col justify-between gap-4 ${
                    isRead ? 'bg-white border-zinc-200' : 'bg-emerald-50/40 border-[#0F766E]/40'
                  }`}
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs text-zinc-500">
                      <span>{isRead ? 'Đã xem' : 'Ưu đãi mới'}</span>
                      <span className="font-mono">{toJsDate(notif.createdAt).toLocaleDateString('vi-VN')}</span>
                    </div>
                    <h3 className="text-base font-semibold text-zinc-950">{notif.title}</h3>
                    <p className="text-sm text-zinc-600 leading-relaxed">{notif.message}</p>
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-2 border-t border-zinc-200/70">
                    <span className="font-mono text-xs font-semibold text-[#0F766E]">
                      Mã: {notif.discountCode} (-{notif.discountPercent}%)
                    </span>
                    <div className="flex items-center gap-2">
                      {!isRead && userProfile && (
                        <button
                          type="button"
                          onClick={() => void onMarkNotificationRead(notif.id)}
                          className="px-3 py-1.5 rounded-lg text-xs font-medium text-zinc-600 hover:bg-zinc-100 min-h-[36px]"
                        >
                          Đánh dấu đã đọc
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          if (!isRead && userProfile) void onMarkNotificationRead(notif.id);
                          onApplyPromoCode(notif.discountCode);
                        }}
                        className="px-3.5 py-1.5 rounded-lg bg-[#0F766E] text-white text-xs font-medium hover:bg-[#0D625B] min-h-[36px]"
                      >
                        Áp dụng mã
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Customer Orders */}
      <section className="space-y-4">
        <h2 className="text-xl font-semibold text-zinc-950">Đơn hàng của bạn</h2>

        {!userProfile ? (
          <div className="bg-white border border-zinc-200 rounded-2xl p-8 text-center space-y-3">
            <p className="text-sm text-zinc-600">Đăng nhập để theo dõi trạng thái giao hàng và lịch sử tích điểm.</p>
            <button
              type="button"
              onClick={onOpenAuth}
              className="px-5 py-2.5 rounded-lg bg-[#0F766E] text-white text-sm font-medium hover:bg-[#0D625B] min-h-[44px]"
            >
              Đăng nhập ngay
            </button>
          </div>
        ) : orders.length === 0 ? (
          <div className="bg-white border border-zinc-200 rounded-2xl p-8 text-center text-sm text-zinc-500">
            Bạn chưa có đơn hàng nào. Chọn món từ thực đơn để trải nghiệm giao hàng tận nơi.
          </div>
        ) : (
          <div className="space-y-4">
            {orders.map((order) => (
              <div
                key={order.id}
                className="bg-white border border-zinc-200 rounded-2xl p-5 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-100 pb-3">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-zinc-500">
                      <span className="font-mono font-semibold text-zinc-900">{order.orderCode}</span>
                      <span>·</span>
                      <span>{order.branchName}</span>
                      <span>·</span>
                      <span>{toJsDate(order.createdAt).toLocaleString('vi-VN')}</span>
                    </div>
                    <p className="text-xs text-zinc-500 mt-1">
                      {order.orderType === 'delivery' ? `Giao đến: ${order.deliveryAddress}` : 'Nhận tại cơ sở'}
                    </p>
                    {order.handlerName && (
                      <p className="text-xs font-medium text-[#0F766E] mt-1 flex items-center gap-1.5">
                        <UserCheck className="w-3.5 h-3.5" />
                        <span>
                          Người xử lý: {order.handlerName}
                          {order.handlerBankName && order.handlerAccountNumber
                            ? ` · ${order.handlerBankName} (${order.handlerAccountNumber})`
                            : ''}
                        </span>
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 text-xs font-medium text-zinc-800">
                    {getStatusIcon(order.status)}
                    <span>{getStatusLabel(order.status)}</span>
                    <span>·</span>
                    <span>{order.paymentStatus === 'paid' ? 'Đã thanh toán' : 'Chưa thanh toán'}</span>
                  </div>
                </div>

                {order.handlerBankBin &&
                order.handlerAccountNumber &&
                order.paymentStatus === 'pending' &&
                order.status !== 'cancelled' ? (
                  <div className="bg-[#FAFAFA] border border-zinc-200 rounded-xl p-3.5 flex items-center gap-3.5">
                    <div className="bg-white p-1.5 rounded-lg border border-zinc-200 shrink-0">
                      <QRCodeSVG
                        value={buildVietQrPayload({
                          bankBin: order.handlerBankBin,
                          accountNumber: order.handlerAccountNumber,
                          amount: order.totalAmount,
                          description: normalizeVietQrText(`BEPPHO ${order.orderCode}`, 40),
                        })}
                        size={84}
                        level="M"
                      />
                    </div>
                    <div className="text-xs text-zinc-600 space-y-0.5 min-w-0">
                      <p className="font-semibold text-zinc-900">
                        Quét QR thanh toán trực tiếp cho người xử lý: {order.handlerName}
                      </p>
                      <p className="font-mono text-zinc-800">
                        {order.handlerBankName} ({order.handlerBankCode}) · STK:{' '}
                        {order.handlerAccountNumber}
                      </p>
                      <p className="text-[11px] text-zinc-500">
                        Chủ TK: {order.handlerAccountHolder} · Nội dung: BEPPHO {order.orderCode}
                      </p>
                    </div>
                  </div>
                ) : (
                  order.paymentMethod === 'qr' &&
                  order.paymentStatus === 'pending' &&
                  order.status !== 'cancelled' && (
                    <div className="bg-[#FAFAFA] border border-zinc-200 rounded-xl px-3.5 py-2.5 text-xs text-zinc-600">
                      Đơn thanh toán QR — Mã VietQR sẽ hiển thị theo ngân hàng và số tài khoản cá nhân của người trực tiếp nhận xử lý đơn hàng này.
                    </div>
                  )
                )}

                <div className="space-y-1.5 text-sm text-zinc-700">
                  {order.items.map((item, idx) => (
                    <div key={idx} className="flex justify-between">
                      <span>
                        {item.name} × <span className="font-mono-tabular">{item.quantity}</span>
                      </span>
                      <span className="font-mono-tabular text-zinc-900">
                        {formatVND(item.price * item.quantity)}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-zinc-100">
                  <div className="text-xs text-zinc-600">
                    Tổng cộng:{' '}
                    <span className="font-mono-tabular text-base font-bold text-zinc-950">
                      {formatVND(order.totalAmount)}
                    </span>
                    <span className="ml-2 text-[#B45309]">(+{order.pointsEarned} điểm khi hoàn tất)</span>
                  </div>

                  {order.status === 'pending' && (
                    <button
                      type="button"
                      onClick={() => void onCancelOrder(order.id)}
                      className="px-3.5 py-2 rounded-lg border border-red-200 text-red-700 text-xs font-medium hover:bg-red-50 min-h-[40px]"
                    >
                      Hủy đơn hàng
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
