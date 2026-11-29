import React, { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { CheckCircle2, Copy, QrCode, X } from 'lucide-react';
import { Branch, Product, formatVND } from '../types/app';

interface QrPaymentModalProps {
  product: Product | null;
  branch: Branch;
  isStaff: boolean;
  onClose: () => void;
  onQuickPayOrder: (product: Product, asPaidStaffPos: boolean) => Promise<void>;
}

export const QrPaymentModal: React.FC<QrPaymentModalProps> = ({
  product,
  branch,
  isStaff,
  onClose,
  onQuickPayOrder,
}) => {
  const [copied, setCopied] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  if (!product) return null;

  const qrContent = `${product.qrPayload}|BRANCH:${branch.id}|AMOUNT:${product.price}`;

  const handleCopy = () => {
    void navigator.clipboard.writeText(qrContent);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleQuickConfirm = async (asPaidStaffPos: boolean) => {
    setSubmitting(true);
    try {
      await onQuickPayOrder(product, asPaidStaffPos);
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl border border-zinc-200 p-6 space-y-5 max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-zinc-500">Thanh toán QR nhanh từng sản phẩm</p>
            <h3 className="text-lg font-semibold text-zinc-900 mt-0.5">{product.name}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng cửa sổ QR"
            className="p-2 rounded-lg text-zinc-500 hover:bg-zinc-100 min-h-[44px] min-w-[44px] flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="bg-[#FAFAFA] border border-zinc-200 rounded-xl p-5 flex flex-col items-center text-center space-y-3">
          <div className="bg-white p-3 rounded-xl border border-zinc-200">
            <QRCodeSVG value={qrContent} size={184} level="M" includeMargin={false} />
          </div>
          <div>
            <p className="font-mono-tabular text-xl font-bold text-zinc-950">{formatVND(product.price)}</p>
            <p className="text-xs text-zinc-500 mt-1">
              Mã SKU: <span className="font-mono">{product.sku}</span> · Cơ sở: {branch.name}
            </p>
          </div>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0F766E] hover:underline py-1"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>{copied ? 'Đã sao chép mã QR' : 'Sao chép chuỗi thanh toán QR'}</span>
          </button>
        </div>

        <div className="text-xs text-zinc-600 space-y-1 bg-zinc-50 rounded-xl p-3.5 border border-zinc-200">
          <p className="font-medium text-zinc-800">Hướng dẫn thanh toán nhanh</p>
          <p>Mở ứng dụng ngân hàng hoặc ví điện tử, quét mã QR trên để thanh toán chính xác cho món ăn và nhận ngay +{product.pointsReward} điểm thưởng.</p>
        </div>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            disabled={submitting}
            onClick={() => void handleQuickConfirm(false)}
            className="w-full min-h-[44px] px-4 py-2.5 rounded-lg bg-[#0F766E] text-white text-sm font-medium hover:bg-[#0D625B] disabled:opacity-60 transition-colors flex items-center justify-center gap-2"
          >
            <QrCode className="w-4 h-4" />
            <span>{submitting ? 'Đang ghi nhận...' : 'Tôi đã chuyển khoản QR — Tạo đơn ngay'}</span>
          </button>

          {isStaff && (
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleQuickConfirm(true)}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-lg bg-zinc-900 text-white text-sm font-medium hover:bg-zinc-800 disabled:opacity-60 transition-colors flex items-center justify-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Xác nhận thu ngân tại quầy (POS)</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
