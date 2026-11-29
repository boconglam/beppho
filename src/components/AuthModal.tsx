import React, { useState } from 'react';
import { Award, CheckCircle2, Clock, LogOut, ShieldCheck, UserCheck, UserPlus, X } from 'lucide-react';
import {
  Branch,
  RequestedRole,
  UserProfile,
  getRoleLabel,
} from '../types/app';

export interface CustomerRegDraft {
  displayName: string;
  phone: string;
  address: string;
  isLoyaltyMember: boolean;
}

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  userProfile: UserProfile | null;
  branches: Branch[];
  onSignInGoogle: (draft?: CustomerRegDraft) => Promise<void>;
  onSignInApple: (draft?: CustomerRegDraft) => Promise<void>;
  onSignOut: () => Promise<void>;
  onUpdateCustomerProfile: (payload: CustomerRegDraft) => Promise<void>;
  onRequestStaffRole: (payload: {
    displayName: string;
    phone: string;
    requestedRole: RequestedRole;
    branchId: string;
  }) => Promise<void>;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  userProfile,
  branches,
  onSignInGoogle,
  onSignInApple,
  onSignOut,
  onUpdateCustomerProfile,
  onRequestStaffRole,
}) => {
  const [guestTab, setGuestTab] = useState<'login' | 'register'>('login');
  const [mode, setMode] = useState<'customer' | 'staff'>('customer');
  const [displayName, setDisplayName] = useState(userProfile?.displayName || '');
  const [phone, setPhone] = useState(userProfile?.phone || '');
  const [address, setAddress] = useState(userProfile?.address || '');
  const [joinLoyalty, setJoinLoyalty] = useState(true);
  const [requestedRole, setRequestedRole] = useState<RequestedRole>('staff');
  const [branchId, setBranchId] = useState(branches[0]?.id || 'branch_q1_hcm');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  React.useEffect(() => {
    if (userProfile) {
      setDisplayName(userProfile.displayName || '');
      setPhone(userProfile.phone || '');
      setAddress(userProfile.address || '');
      if (userProfile.branchId) setBranchId(userProfile.branchId);
    }
  }, [userProfile]);

  if (!isOpen) return null;

  const getDraftIfRegistering = (): CustomerRegDraft | undefined => {
    if (guestTab !== 'register') return undefined;
    return {
      displayName: displayName.trim(),
      phone: phone.trim(),
      address: address.trim(),
      isLoyaltyMember: joinLoyalty,
    };
  };

  const validateRegisterDraft = (): boolean => {
    if (guestTab !== 'register') return true;
    if (!displayName.trim()) {
      setFeedback({ type: 'err', text: 'Vui lòng nhập họ và tên khách hàng.' });
      return false;
    }
    if (phone.trim().length < 8) {
      setFeedback({ type: 'err', text: 'Vui lòng nhập số điện thoại hợp lệ (ít nhất 8 số).' });
      return false;
    }
    return true;
  };

  const handleGoogle = async () => {
    setFeedback(null);
    if (!validateRegisterDraft()) return;
    setBusy(true);
    try {
      await onSignInGoogle(getDraftIfRegistering());
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Đăng nhập Google thất bại.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleApple = async () => {
    setFeedback(null);
    if (!validateRegisterDraft()) return;
    setBusy(true);
    try {
      await onSignInApple(getDraftIfRegistering());
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('operation-not-allowed') || msg.includes('not-enabled')) {
        setFeedback({
          type: 'err',
          text: 'Đăng nhập Apple chưa được kích hoạt trên hệ thống xác thực. Vui lòng tiếp tục với tài khoản Google hoặc liên hệ quản trị viên.',
        });
      } else {
        setFeedback({
          type: 'err',
          text: msg || 'Đăng nhập Apple thất bại.',
        });
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSaveCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setBusy(true);
    try {
      await onUpdateCustomerProfile({
        displayName: displayName.trim(),
        phone: phone.trim(),
        address: address.trim(),
        isLoyaltyMember: true,
      });
      setFeedback({ type: 'ok', text: 'Đã cập nhật hồ sơ Khách hàng thân thiết.' });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Không thể lưu thông tin.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitStaffRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!displayName.trim() || phone.trim().length < 8) {
      setFeedback({ type: 'err', text: 'Vui lòng nhập họ tên và số điện thoại hợp lệ.' });
      return;
    }
    setBusy(true);
    try {
      await onRequestStaffRole({
        displayName: displayName.trim(),
        phone: phone.trim(),
        requestedRole,
        branchId,
      });
      setFeedback({
        type: 'ok',
        text: `Đã ghi nhận yêu cầu phân quyền "${getRoleLabel(requestedRole)}". Vui lòng chờ quản trị viên phê duyệt.`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Không thể gửi yêu cầu phân quyền.',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl border border-zinc-200 p-6 space-y-5 max-h-[92vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-zinc-950">
              {userProfile ? 'Tài khoản thành viên' : guestTab === 'login' ? 'Đăng nhập' : 'Đăng ký khách hàng'}
            </h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              Xác thực nhanh bằng tài khoản Google hoặc Apple
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng tài khoản"
            className="p-2 rounded-lg text-zinc-500 hover:bg-zinc-100 min-h-[44px] min-w-[44px] flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {feedback && (
          <div
            className={`p-3.5 rounded-xl border text-xs leading-relaxed ${
              feedback.type === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-red-50 border-red-200 text-red-700'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {!userProfile ? (
          <div className="space-y-4">
            {/* Switch between Sign In and Customer Registration */}
            <div className="grid grid-cols-2 gap-1.5 p-1 bg-zinc-100 rounded-xl">
              <button
                type="button"
                onClick={() => {
                  setGuestTab('login');
                  setFeedback(null);
                }}
                className={`py-2 px-3 rounded-lg text-xs font-medium min-h-[40px] ${
                  guestTab === 'login' ? 'bg-white text-zinc-950 shadow-xs' : 'text-zinc-600'
                }`}
              >
                Đăng nhập
              </button>
              <button
                type="button"
                onClick={() => {
                  setGuestTab('register');
                  setFeedback(null);
                }}
                className={`py-2 px-3 rounded-lg text-xs font-medium min-h-[40px] ${
                  guestTab === 'register' ? 'bg-white text-zinc-950 shadow-xs' : 'text-zinc-600'
                }`}
              >
                Đăng ký khách hàng
              </button>
            </div>

            {guestTab === 'login' ? (
              <p className="text-xs text-zinc-600 leading-relaxed">
                Đăng nhập để đặt món giao hàng tận nơi, theo dõi đơn hàng theo thời gian thực và tích điểm đổi quà tại tất cả cơ sở Bếp Phố.
              </p>
            ) : (
              <div className="space-y-3 bg-[#FAFAFA] border border-zinc-200 rounded-xl p-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-zinc-900">
                  <UserPlus className="w-4 h-4 text-[#0F766E]" />
                  <span>Thông tin đăng ký khách hàng</span>
                </div>
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-zinc-700">Họ và tên</span>
                  <input
                    type="text"
                    required
                    maxLength={120}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Nguyễn Văn A"
                    className="w-full px-3 py-2 bg-white border border-zinc-200 rounded-lg text-sm min-h-[42px]"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-zinc-700">Số điện thoại nhận hàng</span>
                  <input
                    type="tel"
                    required
                    maxLength={20}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0901234567"
                    className="w-full px-3 py-2 bg-white border border-zinc-200 rounded-lg text-sm min-h-[42px]"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-zinc-700">Địa chỉ giao hàng mặc định</span>
                  <input
                    type="text"
                    maxLength={250}
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Số nhà, đường, quận/huyện..."
                    className="w-full px-3 py-2 bg-white border border-zinc-200 rounded-lg text-sm min-h-[42px]"
                  />
                </label>
                <label className="flex items-center gap-2 text-xs text-zinc-700 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={joinLoyalty}
                    onChange={(e) => setJoinLoyalty(e.target.checked)}
                    className="w-4 h-4 accent-[#0F766E]"
                  />
                  <span>Đăng ký chương trình Khách hàng thân thiết tích điểm đổi quà</span>
                </label>
              </div>
            )}

            <div className="space-y-2.5">
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleGoogle()}
                className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-[#0F766E] text-white text-sm font-medium hover:bg-[#0D625B] disabled:opacity-60 transition-colors flex items-center justify-center gap-2.5"
              >
                <span>
                  {busy
                    ? 'Đang xác thực...'
                    : guestTab === 'register'
                    ? 'Hoàn tất đăng ký với Google'
                    : 'Tiếp tục với tài khoản Google'}
                </span>
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={() => void handleApple()}
                className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-zinc-950 text-white text-sm font-medium hover:bg-zinc-800 disabled:opacity-60 transition-colors flex items-center justify-center gap-2.5"
              >
                <span>
                  {guestTab === 'register'
                    ? 'Hoàn tất đăng ký với Apple'
                    : 'Tiếp tục với tài khoản Apple'}
                </span>
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            {/* Account Summary */}
            <div className="bg-[#FAFAFA] border border-zinc-200 rounded-xl p-4 space-y-2">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-zinc-950 truncate">{userProfile.displayName}</p>
                  <p className="text-xs text-zinc-500 truncate">
                    {userProfile.email} · {userProfile.provider === 'google' ? 'Google' : 'Apple'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void onSignOut()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-200 bg-white text-xs font-medium text-zinc-700 hover:bg-zinc-50 min-h-[36px] shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Đăng xuất</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-zinc-200 text-xs">
                {userProfile.role !== 'customer' && (
                  <span className="inline-flex items-center gap-1 font-medium text-zinc-900">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#0F766E]" />
                    Vai trò: {getRoleLabel(userProfile.role)}
                  </span>
                )}
                {userProfile.approvalStatus === 'pending' && (
                  <span className="inline-flex items-center gap-1 text-amber-700 font-medium">
                    <Clock className="w-3.5 h-3.5" />
                    Chờ duyệt quyền {getRoleLabel(userProfile.requestedRole)}
                  </span>
                )}
                {userProfile.approvalStatus === 'rejected' && (
                  <span className="text-red-700 font-medium">Yêu cầu quyền bị từ chối</span>
                )}
                <span className="inline-flex items-center gap-1 text-[#B45309] font-medium">
                  <Award className="w-3.5 h-3.5" />
                  {userProfile.loyaltyPoints} điểm ({userProfile.tier})
                </span>
              </div>
            </div>

            {mode === 'customer' || userProfile.role === 'super_admin' ? (
              <div className="space-y-4">
                <form onSubmit={handleSaveCustomer} className="space-y-3">
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-zinc-700">Họ và tên</span>
                  <input
                    type="text"
                    required
                    maxLength={120}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="w-full px-3 py-2.5 border border-zinc-200 rounded-lg text-sm min-h-[44px]"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-zinc-700">Số điện thoại liên hệ</span>
                  <input
                    type="tel"
                    maxLength={20}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0901234567"
                    className="w-full px-3 py-2.5 border border-zinc-200 rounded-lg text-sm min-h-[44px]"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-zinc-700">Địa chỉ giao hàng mặc định</span>
                  <input
                    type="text"
                    maxLength={250}
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Số nhà, đường, quận/huyện..."
                    className="w-full px-3 py-2.5 border border-zinc-200 rounded-lg text-sm min-h-[44px]"
                  />
                </label>
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-lg bg-[#0F766E] text-white text-sm font-medium hover:bg-[#0D625B] disabled:opacity-60 flex items-center justify-center gap-2"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{userProfile.isLoyaltyMember ? 'Cập nhật hồ sơ thành viên' : 'Đăng ký Khách hàng thân thiết'}</span>
                </button>
                </form>
                {userProfile.role !== 'super_admin' && (
                  <div className="pt-3 border-t border-zinc-200 text-center">
                    <button
                      type="button"
                      onClick={() => {
                        setMode('staff');
                        setFeedback(null);
                      }}
                      className="text-xs text-zinc-500 hover:text-zinc-900 underline underline-offset-2"
                    >
                      Bạn là nhân sự cửa hàng? Đăng ký tài khoản làm việc tại đây
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <form onSubmit={handleSubmitStaffRequest} className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs text-zinc-600">
                    Gửi yêu cầu cấp quyền làm việc tại cơ sở.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('customer');
                      setFeedback(null);
                    }}
                    className="text-xs font-medium text-[#0F766E] hover:underline shrink-0"
                  >
                    Quay lại hồ sơ
                  </button>
                </div>
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-zinc-700">Họ và tên nhân sự</span>
                  <input
                    type="text"
                    required
                    maxLength={120}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="w-full px-3 py-2.5 border border-zinc-200 rounded-lg text-sm min-h-[44px]"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-zinc-700">Số điện thoại nội bộ</span>
                  <input
                    type="tel"
                    required
                    maxLength={20}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0901234567"
                    className="w-full px-3 py-2.5 border border-zinc-200 rounded-lg text-sm min-h-[44px]"
                  />
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-zinc-700">Vị trí làm việc</span>
                    <select
                      value={requestedRole}
                      onChange={(e) => setRequestedRole(e.target.value as RequestedRole)}
                      className="w-full px-3 py-2.5 border border-zinc-200 rounded-lg text-sm bg-white min-h-[44px]"
                    >
                      <option value="staff">Nhân viên phục vụ / Bếp</option>
                      <option value="cashier">Thủ quỹ (POS / Thu tiền)</option>
                      <option value="accountant">Kế toán (Doanh thu / Excel)</option>
                      <option value="admin">Quản lý cơ sở</option>
                    </select>
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-zinc-700">Cơ sở làm việc</span>
                    <select
                      value={branchId}
                      onChange={(e) => setBranchId(e.target.value)}
                      className="w-full px-3 py-2.5 border border-zinc-200 rounded-lg text-sm bg-white min-h-[44px]"
                    >
                      {branches.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-lg bg-zinc-900 text-white text-sm font-medium hover:bg-zinc-800 disabled:opacity-60 flex items-center justify-center gap-2"
                >
                  <UserCheck className="w-4 h-4" />
                  <span>Gửi yêu cầu phân quyền</span>
                </button>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
