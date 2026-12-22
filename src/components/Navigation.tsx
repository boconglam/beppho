import React from 'react';
import { Gift, LayoutDashboard, Receipt, ShoppingBag, User, UtensilsCrossed } from 'lucide-react';
import type { UserProfile } from '../types/app';
import { PWAInstallButton } from './PWAInstallButton';

export type AppTab = 'menu' | 'loyalty' | 'orders' | 'admin';

interface NavigationProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  cartCount: number;
  onOpenCart: () => void;
  onOpenAuth: () => void;
  userProfile: UserProfile | null;
  unreadNotifications: number;
  isStaffApproved: boolean;
  pendingSellerOrders?: number;
}

export const Navigation: React.FC<NavigationProps> = ({
  activeTab,
  onSelectTab,
  cartCount,
  onOpenCart,
  onOpenAuth,
  userProfile,
  unreadNotifications,
  isStaffApproved,
  pendingSellerOrders = 0,
}) => {
  const navItems: Array<{ id: AppTab; label: string; show: boolean }> = [
    { id: 'menu', label: 'Thực đơn', show: true },
    { id: 'loyalty', label: 'Đổi quà', show: true },
    { id: 'orders', label: unreadNotifications > 0 ? `Đơn & Ưu đãi (${unreadNotifications})` : 'Đơn hàng', show: true },
    {
      id: 'admin',
      label: pendingSellerOrders > 0 ? `Quản trị (${pendingSellerOrders})` : 'Quản trị',
      show: isStaffApproved,
    },
  ];

  return (
    <>
      {/* Desktop & Mobile Top Header — Strictly 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-zinc-200 h-12 md:h-16">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-8">
          {/* Zone 1: Single text element Brand wordmark */}
          <button
            type="button"
            onClick={() => onSelectTab('menu')}
            className="font-display text-xl md:text-2xl font-bold tracking-tight text-zinc-900 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] rounded"
          >
            Bếp Phố
          </button>

          {/* Zone 2: Clean single-line text navigation links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-zinc-600" aria-label="Điều hướng chính">
            {navItems
              .filter((item) => item.show)
              .map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`py-2 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                    activeTab === item.id
                      ? 'text-zinc-950 border-[#0F766E]'
                      : 'border-transparent hover:text-zinc-900 hover:border-zinc-300'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            <button
              type="button"
              onClick={onOpenAuth}
              className="py-2 whitespace-nowrap shrink-0 transition-colors border-b-2 border-transparent hover:text-zinc-900 hover:border-zinc-300"
            >
              {userProfile ? userProfile.displayName.split(' ').slice(-1)[0] : 'Tài khoản'}
            </button>
          </nav>

          {/* Zone 3: Install Icon + Primary Action */}
          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton />
            {cartCount > 0 || userProfile ? (
              <button
                type="button"
                onClick={onOpenCart}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0F766E] text-white text-xs sm:text-sm font-medium hover:bg-[#0D625B] transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
              >
                <ShoppingBag className="w-4 h-4" />
                <span className="tabular-nums">Giỏ hàng ({cartCount})</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenAuth}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0F766E] text-white text-xs sm:text-sm font-medium hover:bg-[#0D625B] transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
              >
                <User className="w-4 h-4" />
                <span>Đăng nhập</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Fixed Bottom Thumb-Zone Navigation (48px top + 56px bottom = 104px < 15% mobile height) */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-14 bg-white/95 backdrop-blur-md border-t border-zinc-200 px-1"
        aria-label="Điều hướng di động"
      >
        <div className={`grid ${isStaffApproved ? 'grid-cols-5' : 'grid-cols-4'} h-full items-center`}>
          <button
            type="button"
            onClick={() => onSelectTab('menu')}
            className={`flex flex-col items-center justify-center min-h-[44px] ${
              activeTab === 'menu' ? 'text-[#0F766E] font-semibold' : 'text-zinc-500'
            }`}
          >
            <UtensilsCrossed className="w-5 h-5" />
            <span className="text-[11px] mt-0.5 whitespace-nowrap">Thực đơn</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectTab('loyalty')}
            className={`flex flex-col items-center justify-center min-h-[44px] ${
              activeTab === 'loyalty' ? 'text-[#0F766E] font-semibold' : 'text-zinc-500'
            }`}
          >
            <Gift className="w-5 h-5" />
            <span className="text-[11px] mt-0.5 whitespace-nowrap">Đổi quà</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectTab('orders')}
            className={`relative flex flex-col items-center justify-center min-h-[44px] ${
              activeTab === 'orders' ? 'text-[#0F766E] font-semibold' : 'text-zinc-500'
            }`}
          >
            <Receipt className="w-5 h-5" />
            <span className="text-[11px] mt-0.5 whitespace-nowrap">
              {unreadNotifications > 0 ? `Đơn (${unreadNotifications})` : 'Đơn hàng'}
            </span>
          </button>

          {isStaffApproved && (
            <button
              type="button"
              onClick={() => onSelectTab('admin')}
              className={`relative flex flex-col items-center justify-center min-h-[44px] ${
                activeTab === 'admin' ? 'text-[#0F766E] font-semibold' : 'text-zinc-500'
              }`}
            >
              <LayoutDashboard className="w-5 h-5" />
              <span className="text-[11px] mt-0.5 whitespace-nowrap">
                {pendingSellerOrders > 0 ? `Quản trị (${pendingSellerOrders})` : 'Quản trị'}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenAuth}
            className="flex flex-col items-center justify-center min-h-[44px] text-zinc-500"
          >
            <User className="w-5 h-5" />
            <span className="text-[11px] mt-0.5 whitespace-nowrap">Tài khoản</span>
          </button>
        </div>
      </nav>
    </>
  );
};
