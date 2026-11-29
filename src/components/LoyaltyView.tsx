import React, { useState } from 'react';
import { Award, CheckCircle2, Gift, Sparkles, Ticket } from 'lucide-react';
import { Redemption, Reward, UserProfile, formatVND } from '../types/app';

interface LoyaltyViewProps {
  userProfile: UserProfile | null;
  rewards: Reward[];
  redemptions: Redemption[];
  onOpenAuth: () => void;
  onJoinLoyalty: () => Promise<void>;
  onRedeemReward: (reward: Reward) => Promise<void>;
  onUseVoucherInCart: () => void;
}

export const LoyaltyView: React.FC<LoyaltyViewProps> = ({
  userProfile,
  rewards,
  redemptions,
  onOpenAuth,
  onJoinLoyalty,
  onRedeemReward,
  onUseVoucherInCart,
}) => {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const handleRedeem = async (reward: Reward) => {
    if (!userProfile) {
      onOpenAuth();
      return;
    }
    setFeedback(null);
    setBusyId(reward.id);
    try {
      await onRedeemReward(reward);
      setFeedback({ type: 'ok', text: `Đổi thành công "${reward.title}". Voucher đã lưu vào ví ưu đãi.` });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Không thể đổi quà lúc này.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleJoin = async () => {
    setBusyId('join');
    try {
      await onJoinLoyalty();
      setFeedback({ type: 'ok', text: 'Chúc mừng bạn đã trở thành Khách hàng thân thiết của Bếp Phố!' });
    } finally {
      setBusyId(null);
    }
  };

  const nextTierThreshold =
    !userProfile || userProfile.totalSpent < 1500000
      ? 1500000
      : userProfile.totalSpent < 4000000
      ? 4000000
      : 10000000;
  const progressPct = userProfile
    ? Math.min(100, Math.round((userProfile.totalSpent / nextTierThreshold) * 100))
    : 0;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-24 md:pb-12 space-y-8">
      {/* Loyalty Membership Card */}
      <section className="bg-white border border-zinc-200 rounded-2xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-3 max-w-xl">
          <div className="flex items-center gap-2 text-xs font-medium text-[#B45309]">
            <Award className="w-4 h-4" />
            <span>Chương trình Khách hàng thân thiết</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-zinc-950 text-balance">
            Tích điểm mỗi đơn hàng, đổi món ngon miễn phí
          </h1>
          <p className="text-sm text-zinc-600 leading-relaxed">
            Mỗi 10.000 đ chi tiêu tích lũy ngay 1 điểm thưởng. Thăng hạng Bạc, Vàng, Kim Cương để nhận ưu đãi tự động gửi qua thông báo.
          </p>
        </div>

        {!userProfile ? (
          <div className="bg-[#FAFAFA] border border-zinc-200 rounded-xl p-5 sm:min-w-[320px] space-y-3">
            <p className="text-sm font-semibold text-zinc-900">Đăng ký Khách hàng thân thiết</p>
            <p className="text-xs text-zinc-600">Đăng nhập bằng Google hoặc Apple để mở thẻ thành viên và bắt đầu tích điểm.</p>
            <button
              type="button"
              onClick={onOpenAuth}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-lg bg-[#0F766E] text-white text-sm font-medium hover:bg-[#0D625B] transition-colors"
            >
              Đăng nhập / Đăng ký ngay
            </button>
          </div>
        ) : (
          <div className="bg-[#0F766E] text-white rounded-2xl p-6 sm:min-w-[340px] space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs text-emerald-100">Hội viên · Hạng {userProfile.tier}</p>
                <p className="text-lg font-semibold mt-0.5">{userProfile.displayName}</p>
              </div>
              <div className="text-right">
                <p className="text-xs text-emerald-100">Điểm khả dụng</p>
                <p className="font-mono-tabular text-2xl font-bold">{userProfile.loyaltyPoints}</p>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs text-emerald-100">
                <span>Chi tiêu tích lũy: <span className="font-mono-tabular">{formatVND(userProfile.totalSpent)}</span></span>
                <span className="font-mono-tabular">{progressPct}%</span>
              </div>
              <div className="h-2 bg-emerald-950/30 rounded-full overflow-hidden">
                <div className="h-full bg-white rounded-full transition-all" style={{ width: `${progressPct}%` }} />
              </div>
            </div>

            {!userProfile.isLoyaltyMember && (
              <button
                type="button"
                disabled={busyId === 'join'}
                onClick={() => void handleJoin()}
                className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-white text-[#0F766E] text-xs font-semibold hover:bg-emerald-50 transition-colors"
              >
                Kích hoạt thẻ Khách hàng thân thiết
              </button>
            )}
          </div>
        )}
      </section>

      {feedback && (
        <div
          className={`p-4 rounded-xl border text-sm flex items-center gap-2 ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Redeemable Rewards */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-semibold text-zinc-950">Kho quà tặng &amp; Voucher đổi điểm</h2>
          <span className="text-xs text-zinc-500">Đổi trực tiếp, sử dụng ngay trong giỏ hàng</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {rewards
            .filter((r) => r.active)
            .map((reward) => {
              const canAfford = (userProfile?.loyaltyPoints || 0) >= reward.pointsCost;
              return (
                <div
                  key={reward.id}
                  className="bg-white border border-zinc-200 rounded-2xl p-5 flex flex-col justify-between space-y-5"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs text-zinc-500">
                      <span>{reward.type === 'free_item' ? 'Món tặng' : 'Voucher giảm giá'}</span>
                      <span className="font-mono-tabular font-semibold text-[#B45309]">
                        {reward.pointsCost} điểm
                      </span>
                    </div>
                    <h3 className="text-base font-semibold text-zinc-950 leading-snug">{reward.title}</h3>
                    <p className="text-xs text-zinc-600 leading-relaxed">{reward.description}</p>
                  </div>

                  <button
                    type="button"
                    disabled={busyId === reward.id || (Boolean(userProfile) && !canAfford)}
                    onClick={() => void handleRedeem(reward)}
                    className={`w-full min-h-[44px] px-4 py-2.5 rounded-lg text-xs sm:text-sm font-medium transition-colors flex items-center justify-center gap-2 ${
                      !userProfile || canAfford
                        ? 'bg-[#0F766E] text-white hover:bg-[#0D625B]'
                        : 'bg-zinc-100 text-zinc-400 cursor-not-allowed'
                    }`}
                  >
                    <Gift className="w-4 h-4" />
                    <span>
                      {busyId === reward.id
                        ? 'Đang đổi...'
                        : !userProfile
                        ? 'Đăng nhập để đổi'
                        : canAfford
                        ? 'Đổi quà ngay'
                        : `Cần thêm ${reward.pointsCost - (userProfile?.loyaltyPoints || 0)} điểm`}
                    </span>
                  </button>
                </div>
              );
            })}
        </div>
      </section>

      {/* Redeemed Wallet */}
      {userProfile && (
        <section className="space-y-4">
          <h2 className="text-xl font-semibold text-zinc-950">Ví ưu đãi đã đổi</h2>
          {redemptions.length === 0 ? (
            <div className="bg-white border border-zinc-200 rounded-2xl p-8 text-center text-sm text-zinc-500">
              Bạn chưa đổi voucher nào. Tích lũy điểm từ đơn hàng để nhận ưu đãi đầu tiên.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {redemptions.map((item) => (
                <div
                  key={item.id}
                  className="bg-white border border-zinc-200 rounded-xl p-4 flex items-center justify-between gap-4"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-1.5 text-xs text-zinc-500">
                      <Ticket className="w-3.5 h-3.5 text-[#0F766E]" />
                      <span className="font-mono font-medium">{item.voucherCode}</span>
                      <span>·</span>
                      <span>{item.used ? 'Đã sử dụng' : 'Chưa dùng'}</span>
                    </div>
                    <p className="text-sm font-semibold text-zinc-900 truncate">{item.rewardTitle}</p>
                    <p className="font-mono-tabular text-xs text-[#0F766E]">
                      Trị giá {formatVND(item.discountAmount)}
                    </p>
                  </div>
                  {!item.used && (
                    <button
                      type="button"
                      onClick={onUseVoucherInCart}
                      className="px-3 py-2 rounded-lg bg-zinc-900 text-white text-xs font-medium hover:bg-zinc-800 whitespace-nowrap shrink-0 min-h-[40px]"
                    >
                      Dùng ngay
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
};
