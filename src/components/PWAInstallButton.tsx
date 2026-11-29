import React, { useState } from 'react';
import { Download, MoreVertical, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (!accepted) return;
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        title="Cài đặt ứng dụng Bếp Phố"
        aria-label="Cài đặt ứng dụng Bếp Phố"
        className="relative inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-lg border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50 hover:text-[#0F766E] hover:border-[#0F766E]/40 transition-colors min-h-[40px] shrink-0"
      >
        <Smartphone className="w-4 h-4 text-[#0F766E]" />
        <span className="hidden lg:inline text-xs font-medium whitespace-nowrap">Cài ứng dụng</span>
        {isInstallable && (
          <span
            className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-[#0F766E] ring-2 ring-white"
            aria-hidden="true"
          />
        )}
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="bg-white w-full sm:max-w-sm rounded-t-3xl sm:rounded-2xl border border-zinc-200 p-6 space-y-4 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-[#0F766E] flex items-center justify-center shrink-0">
                  <Download className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-zinc-950">Cài đặt Bếp Phố</h3>
                  <p className="text-xs text-zinc-500">Mở nhanh như ứng dụng trên thiết bị</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Đóng hướng dẫn cài đặt"
                className="p-2 rounded-lg text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 min-h-[38px] min-w-[38px] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <div className="space-y-2.5 text-xs sm:text-sm text-zinc-700 bg-[#FAFAFA] border border-zinc-200 rounded-xl p-4">
                <p className="font-medium text-zinc-900">Hướng dẫn trên iPhone / iPad (Safari):</p>
                <p className="flex items-center gap-2">
                  <span>1. Chạm vào biểu tượng</span>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white border border-zinc-200 font-medium text-zinc-900">
                    <Share className="w-3.5 h-3.5 text-[#0F766E]" /> Chia sẻ
                  </span>
                  <span>ở thanh dưới.</span>
                </p>
                <p>
                  2. Cuộn xuống và chọn <strong>Thêm vào MH chính</strong> (Add to Home Screen).
                </p>
                <p>
                  3. Nhấn <strong>Thêm</strong> ở góc trên để hoàn tất.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5 text-xs sm:text-sm text-zinc-700 bg-[#FAFAFA] border border-zinc-200 rounded-xl p-4">
                <p className="font-medium text-zinc-900">Hướng dẫn cài đặt nhanh:</p>
                <p className="flex items-center gap-1.5 flex-wrap">
                  <span>1. Mở menu trình duyệt</span>
                  <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-white border border-zinc-200">
                    <MoreVertical className="w-3.5 h-3.5 text-zinc-700" />
                  </span>
                  <span>hoặc biểu tượng cài đặt trên thanh địa chỉ.</span>
                </p>
                <p>
                  2. Chọn <strong>Cài đặt ứng dụng Bếp Phố</strong> hoặc{' '}
                  <strong>Thêm vào màn hình chính</strong>.
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full min-h-[42px] rounded-xl bg-[#0F766E] text-white text-sm font-medium hover:bg-[#0D625B] transition-colors"
            >
              Đã hiểu
            </button>
          </div>
        </div>
      )}
    </>
  );
};
