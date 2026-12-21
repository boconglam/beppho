import React, { useMemo, useState } from 'react';
import { MapPin, Plus, QrCode, Search } from 'lucide-react';
import { Branch, Product, ProductCategory, formatVND } from '../types/app';
import { DishIllustration } from './DishIllustration';
import { matchSmartDishVisual } from '../lib/smartDishImage';

interface StorefrontViewProps {
  branches: Branch[];
  selectedBranch: Branch;
  onSelectBranch: (branchId: string) => void;
  products: Product[];
  onAddToCart: (product: Product) => void;
  onOpenProductQr: (product: Product) => void;
  activePromoBanner?: { title: string; discountCode: string } | null;
  onApplyPromoCode?: (code: string) => void;
}

const CATEGORIES: Array<'Tất cả' | ProductCategory> = [
  'Tất cả',
  'Món chính',
  'Đồ uống',
  'Tráng miệng',
  'Combo',
];

export const StorefrontView: React.FC<StorefrontViewProps> = ({
  branches,
  selectedBranch,
  onSelectBranch,
  products,
  onAddToCart,
  onOpenProductQr,
  activePromoBanner,
  onApplyPromoCode,
}) => {
  const [category, setCategory] = useState<'Tất cả' | ProductCategory>('Tất cả');
  const [searchQuery, setSearchQuery] = useState('');
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      if (!p.isAvailable) return false;
      const matchCat = category === 'Tất cả' || p.category === category;
      const q = searchQuery.trim().toLowerCase();
      const matchQuery =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q);
      return matchCat && matchQuery;
    });
  }, [products, category, searchQuery]);

  const scrollToMenu = () => {
    document.getElementById('menu-catalog')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="space-y-10 pb-20 md:pb-12">
      {/* Slim Dismissible / Actionable Promo Line (<= 40px) */}
      {activePromoBanner && (
        <div className="bg-[#0F766E] text-white text-xs sm:text-sm py-2 px-4">
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
            <p className="truncate font-medium">
              {activePromoBanner.title} — Mã ưu đãi:{' '}
              <span className="font-mono font-semibold">{activePromoBanner.discountCode}</span>
            </p>
            {onApplyPromoCode && (
              <button
                type="button"
                onClick={() => onApplyPromoCode(activePromoBanner.discountCode)}
                className="underline underline-offset-4 whitespace-nowrap shrink-0 font-medium hover:text-emerald-100"
              >
                Áp dụng ngay
              </button>
            )}
          </div>
        </div>
      )}

      {/* Split Editorial Hero */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 md:pt-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch bg-white border border-zinc-200 rounded-2xl overflow-hidden">
          <div className="lg:col-span-6 p-6 sm:p-10 lg:p-12 flex flex-col justify-between space-y-8">
            <div className="space-y-4">
              <p className="text-xs font-medium text-zinc-500">
                Giao hàng tận nơi · Tích điểm đổi quà · Thanh toán QR từng món
              </p>
              <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-zinc-950 leading-[1.12] text-balance">
                Hương vị Việt chuẩn mực, giao nóng đến tận cửa
              </h1>
              <p className="text-base text-zinc-600 leading-relaxed max-w-xl">
                Đặt món ăn và thức uống chế biến tươi mới mỗi ngày tại hệ thống {branches.filter((b) => b.status === 'active').length} cơ sở. Tự động tích điểm thành viên và quét mã QR thanh toán trong 3 giây.
              </p>
            </div>

            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  type="button"
                  onClick={scrollToMenu}
                  className="px-6 py-3 rounded-lg bg-[#0F766E] text-white text-sm font-medium hover:bg-[#0D625B] transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
                >
                  Đặt món giao ngay
                </button>
                <div className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#F4F4F5] border border-zinc-200 text-xs text-zinc-700 min-h-[44px]">
                  <MapPin className="w-4 h-4 text-[#0F766E] shrink-0" />
                  <span className="truncate">{selectedBranch.name}</span>
                </div>
              </div>
              <p className="text-xs text-zinc-500">
                Giờ phục vụ: {selectedBranch.openHours} · Miễn phí giao hàng cho đơn từ 200.000 đ
              </p>
            </div>
          </div>

          <div className="lg:col-span-6 relative min-h-[240px] sm:min-h-[320px] lg:min-h-[420px] bg-zinc-100">
            <img
              src="/src/assets/images/hero_vietnamese_dining_1795945173321.jpg"
              alt="Mâm ẩm thực Việt Nam tại Bếp Phố gồm phở bò, bánh mì và cà phê sữa đá"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover lg:absolute lg:inset-0"
            />
            <span className="absolute bottom-2.5 right-3 bg-zinc-950/65 backdrop-blur-xs text-white/95 text-[11px] italic px-2 py-0.5 rounded-sm">
              Hình ảnh chỉ mang tính minh hoạ
            </span>
          </div>
        </div>
      </section>

      {/* Branch Selector, Category Tabs & Search Toolbar */}
      <section id="menu-catalog" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-zinc-200 pb-5">
          <div className="flex flex-wrap items-center gap-1.5 bg-[#F4F4F5] p-1 rounded-xl">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 min-h-[40px] ${
                  category === cat
                    ? 'bg-white text-zinc-950 shadow-xs'
                    : 'text-zinc-600 hover:text-zinc-950'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <label className="relative flex items-center">
              <span className="sr-only">Chọn cơ sở phục vụ</span>
              <MapPin className="w-4 h-4 text-zinc-400 absolute left-3 pointer-events-none" />
              <select
                value={selectedBranch.id}
                onChange={(e) => onSelectBranch(e.target.value)}
                className="w-full sm:w-64 pl-9 pr-8 py-2.5 bg-white border border-zinc-200 rounded-lg text-sm text-zinc-800 focus:outline-none focus:ring-2 focus:ring-[#0F766E] min-h-[44px]"
              >
                {branches
                  .filter((b) => b.status === 'active')
                  .map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
              </select>
            </label>

            <label className="relative flex items-center">
              <span className="sr-only">Tìm kiếm món ăn</span>
              <Search className="w-4 h-4 text-zinc-400 absolute left-3 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm phở, bánh mì, cà phê..."
                className="w-full sm:w-60 pl-9 pr-3 py-2.5 bg-white border border-zinc-200 rounded-lg text-sm text-zinc-800 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-[#0F766E] min-h-[44px]"
              />
            </label>
          </div>
        </div>

        {/* Product Grid */}
        {filteredProducts.length === 0 ? (
          <div className="bg-white border border-zinc-200 rounded-2xl p-10 text-center space-y-2">
            <p className="text-base font-semibold text-zinc-900">Không tìm thấy món phù hợp</p>
            <p className="text-sm text-zinc-500">Vui lòng thử từ khóa khác hoặc chọn lại danh mục Tất cả.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredProducts.map((product) => {
              const resolvedImageUrl =
                product.imageUrl || matchSmartDishVisual(product.name, product.category).imageUrl;
              const showPhoto = Boolean(resolvedImageUrl) && !failedImages[product.id];
              return (
                <article
                  key={product.id}
                  className="bg-white border border-zinc-200 rounded-2xl overflow-hidden flex flex-col justify-between transition-transform duration-200 hover:-translate-y-0.5"
                >
                  <div>
                    <div className="aspect-[4/3] w-full bg-[#F4F4F5] overflow-hidden">
                      {showPhoto ? (
                        <img
                          src={resolvedImageUrl}
                          alt={product.name}
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setFailedImages((prev) => ({ ...prev, [product.id]: true }))
                          }
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <DishIllustration category={product.category} name={product.name} />
                      )}
                    </div>
                    <p className="px-5 py-1.5 bg-zinc-50 border-b border-zinc-100 text-[11px] italic text-zinc-500">
                      Hình ảnh chỉ mang tính minh hoạ
                    </p>

                    <div className="p-5 space-y-2">
                      <div className="flex items-center gap-2 text-xs text-zinc-500">
                        <span>{product.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">{product.sku}</span>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#B45309] font-medium">+{product.pointsReward} điểm</span>
                      </div>

                      <h3 className="text-base font-semibold text-zinc-950 leading-snug">
                        {product.name}
                      </h3>

                      <p className="text-sm text-zinc-600 line-clamp-2 leading-relaxed">
                        {product.description}
                      </p>
                    </div>
                  </div>

                  <div className="px-5 pb-5 pt-2 flex items-center justify-between gap-3 border-t border-zinc-100 mt-auto">
                    <span className="font-mono-tabular text-base font-bold text-zinc-950">
                      {formatVND(product.price)}
                    </span>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenProductQr(product)}
                        title="Xem mã QR thanh toán nhanh cho món này"
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-zinc-200 bg-white text-zinc-700 text-xs font-medium hover:bg-zinc-50 transition-colors min-h-[44px] whitespace-nowrap shrink-0"
                      >
                        <QrCode className="w-4 h-4" />
                        <span>Mã QR</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onAddToCart(product)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F766E] text-white text-xs sm:text-sm font-medium hover:bg-[#0D625B] transition-colors min-h-[44px] whitespace-nowrap shrink-0"
                      >
                        <Plus className="w-4 h-4" />
                        <span>Thêm</span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
