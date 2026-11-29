import type { ProductCategory } from '../types/app';

export interface DishImagePreset {
  id: string;
  label: string;
  category: ProductCategory;
  imageUrl: string;
  keywords: string[];
}

export const DISH_IMAGE_PRESETS: DishImagePreset[] = [
  {
    id: 'pho_bo',
    label: 'Phở / Bún nước / Hủ tiếu',
    category: 'Món chính',
    imageUrl: '/src/assets/images/dish_pho_bo_1795945172679.jpg',
    keywords: [
      'pho',
      'bun bo',
      'bun rieu',
      'bun ca',
      'bun moc',
      'hu tieu',
      'mi quang',
      'mi van than',
      'mi cay',
      'mi nuoc',
      'banh canh',
      'mien ga',
      'chao',
      'sup',
      'bo kho',
      'bo wagyu',
    ],
  },
  {
    id: 'bun_cha',
    label: 'Bún chả / Bún thịt nướng / Bún trộn',
    category: 'Món chính',
    imageUrl: '/src/assets/images/dish_bun_cha_1795951407039.jpg',
    keywords: [
      'bun cha',
      'bun thit nuong',
      'bun dau',
      'bun mam',
      'bun tron',
      'bun nam bo',
      'mi xao',
      'mien xao',
      'cao lau',
      'banh hoi',
      'cha nuong',
    ],
  },
  {
    id: 'banh_mi',
    label: 'Bánh mì / Bánh cuốn / Ăn nhẹ',
    category: 'Món chính',
    imageUrl: '/src/assets/images/dish_banh_mi_1795945174264.jpg',
    keywords: [
      'banh mi',
      'banh my',
      'sandwich',
      'burger',
      'pate',
      'xoi',
      'banh bao',
      'banh cuon',
      'banh uot',
      'banh xeo',
      'bo ne',
      'op la',
    ],
  },
  {
    id: 'com_tam',
    label: 'Cơm tấm / Cơm gà / Cơm văn phòng',
    category: 'Món chính',
    imageUrl: '/src/assets/images/dish_com_tam_1795945174386.jpg',
    keywords: [
      'com tam',
      'com suon',
      'com ga',
      'com chien',
      'com rang',
      'com van phong',
      'com tho',
      'com nieu',
      'suon nuong',
      'ga xoi mo',
      'ga nuong',
      'thit kho',
      'ca kho',
      'com',
    ],
  },
  {
    id: 'goi_cuon',
    label: 'Gỏi cuốn / Nem / Khai vị',
    category: 'Món chính',
    imageUrl: '/src/assets/images/dish_goi_cuon_1795951407693.jpg',
    keywords: [
      'goi cuon',
      'cuon',
      'nem',
      'cha gio',
      'salad',
      'nom',
      'goi',
      'khai vi',
      'banh trang',
      'ha cao',
      'dimsum',
    ],
  },
  {
    id: 'lau_nuong',
    label: 'Lẩu / Nướng / Hải sản',
    category: 'Món chính',
    imageUrl: '/src/assets/images/dish_lau_nuong_1795951408143.jpg',
    keywords: [
      'lau',
      'nuong',
      'bbq',
      'hai san',
      'tom',
      'muc',
      'cua',
      'bo nuong',
      'ba chi',
      'ech',
      'bit tet',
      'steak',
    ],
  },
  {
    id: 'ca_phe',
    label: 'Cà phê / Bạc xỉu / Espresso',
    category: 'Đồ uống',
    imageUrl: '/src/assets/images/drink_ca_phe_sua_1795945174585.jpg',
    keywords: [
      'ca phe',
      'cafe',
      'coffee',
      'bac xiu',
      'den da',
      'sua da',
      'espresso',
      'latte',
      'cappuccino',
      'americano',
      'cold brew',
      'cacao',
      'socola',
      'chocolate',
    ],
  },
  {
    id: 'tra_dao',
    label: 'Trà trái cây / Nước ép / Sinh tố',
    category: 'Đồ uống',
    imageUrl: '/src/assets/images/drink_tra_dao_1795945175443.jpg',
    keywords: [
      'tra dao',
      'tra vai',
      'tra tac',
      'tra chanh',
      'tra sen',
      'tra o long',
      'tra hoa qua',
      'tra trai cay',
      'nuoc ep',
      'sinh to',
      'da xay',
      'soda',
      'chanh day',
      'cam ep',
      'nuoc mia',
      'dua hau',
      'nuoc',
      'tra',
    ],
  },
  {
    id: 'tra_sua',
    label: 'Trà sữa / Matcha / Sữa tươi',
    category: 'Đồ uống',
    imageUrl: '/src/assets/images/drink_tra_sua_1795951408523.jpg',
    keywords: [
      'tra sua',
      'tran chau',
      'matcha',
      'sua tuoi',
      'duong den',
      'kem cheese',
      'hong tra sua',
      'oolong sua',
      'milk tea',
      'boba',
      'sua chua',
    ],
  },
  {
    id: 'che_ngot',
    label: 'Chè / Tàu hũ / Thanh mát',
    category: 'Tráng miệng',
    imageUrl: '/src/assets/images/dessert_che_ngot_1795951409801.jpg',
    keywords: [
      'che',
      'khuc bach',
      'tau hu',
      'tao pho',
      'thach',
      'rau cau',
      'suong sa',
      'hat sen',
      'nhan nhuc',
      'sam bo luong',
      'trai cay dam',
    ],
  },
  {
    id: 'banh_flan',
    label: 'Bánh flan / Bánh ngọt / Kem',
    category: 'Tráng miệng',
    imageUrl: '/src/assets/images/dessert_banh_flan_1795951409031.jpg',
    keywords: [
      'flan',
      'caramen',
      'caramel',
      'tiramisu',
      'mousse',
      'panna cotta',
      'cheesecake',
      'banh ngot',
      'banh kem',
      'kem',
      'croissant',
      'brownie',
      'pudding',
      'trang mieng',
    ],
  },
  {
    id: 'combo_dining',
    label: 'Combo / Set nhóm / Gia đình',
    category: 'Combo',
    imageUrl: '/src/assets/images/hero_vietnamese_dining_1795945173321.jpg',
    keywords: [
      'combo',
      'set',
      'met',
      'gia dinh',
      'nhom',
      'cap doi',
      'mam',
      'tron vi',
      'tiet kiem',
      'phan an',
    ],
  },
];

export function normalizeVietnamese(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export interface SmartDishMatch {
  imageUrl: string;
  label: string;
  suggestedCategory: ProductCategory;
  matchedByKeyword: boolean;
}

export function matchSmartDishVisual(
  dishName: string,
  fallbackCategory: ProductCategory = 'Món chính'
): SmartDishMatch {
  const normalized = normalizeVietnamese(dishName);

  if (normalized.length > 0) {
    let bestPreset: DishImagePreset | null = null;
    let bestScore = 0;

    for (const preset of DISH_IMAGE_PRESETS) {
      let score = 0;
      for (const kw of preset.keywords) {
        if (normalized.includes(kw)) {
          // Longer phrase matches (e.g. "tra sua" > "tra", "banh flan" > "banh") get higher priority
          score = Math.max(score, kw.length + (kw.includes(' ') ? 8 : 0));
        }
      }
      if (score > bestScore) {
        bestScore = score;
        bestPreset = preset;
      }
    }

    if (bestPreset && bestScore > 0) {
      return {
        imageUrl: bestPreset.imageUrl,
        label: bestPreset.label,
        suggestedCategory: bestPreset.category,
        matchedByKeyword: true,
      };
    }
  }

  // Fallback by selected category
  const categoryDefaults: Record<ProductCategory, string> = {
    'Món chính': 'com_tam',
    'Đồ uống': 'tra_dao',
    'Tráng miệng': 'che_ngot',
    Combo: 'combo_dining',
  };
  const fallbackId = categoryDefaults[fallbackCategory] || 'com_tam';
  const fallbackPreset =
    DISH_IMAGE_PRESETS.find((p) => p.id === fallbackId) || DISH_IMAGE_PRESETS[0];

  return {
    imageUrl: fallbackPreset.imageUrl,
    label: fallbackPreset.label,
    suggestedCategory: fallbackCategory,
    matchedByKeyword: false,
  };
}
