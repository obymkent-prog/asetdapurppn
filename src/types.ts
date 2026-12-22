import type { Timestamp } from 'firebase/firestore';

export type AssetCategory =
  | 'sarpras_dibeli'
  | 'sarpras_dibuat'
  | 'alat_masak'
  | 'perlengkapan';

export type AssetSource = 'dibeli' | 'dibuat';

export type AssetCondition =
  | 'baik'
  | 'perlu_servis'
  | 'rusak_ringan'
  | 'rusak_berat';

export type TransferType = 'penuh' | 'sebagian';

export type NavTab =
  | 'dashboard'
  | 'assets'
  | 'kitchens'
  | 'transfers'
  | 'reports';

export interface Kitchen {
  id: string;
  code: string;
  name: string;
  location: string;
  picName: string;
  picPhone: string;
  capacity: number;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface Asset {
  id: string;
  code: string;
  name: string;
  category: AssetCategory;
  source: AssetSource;
  kitchenId: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  condition: AssetCondition;
  acquisitionDate: string; // YYYY-MM-DD
  brandOrMaterial: string;
  notes: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface TransferRecord {
  id: string;
  assetId: string;
  assetCode: string;
  assetName: string;
  category: AssetCategory;
  fromKitchenId: string;
  toKitchenId: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  transferType: TransferType;
  transferDate: string; // YYYY-MM-DD
  handledBy: string;
  reason: string;
  createdAt?: Timestamp | null;
}

// Validation limits synced verbatim with firebase-blueprint.json & firestore.rules
export const FIELD_LIMITS = {
  id: 128,
  kitchenId: 64,
  kitchenCode: 20,
  kitchenName: 100,
  location: 160,
  picName: 80,
  picPhone: 30,
  capacityMax: 100000,
  assetCode: 40,
  assetName: 120,
  quantityMax: 1000000,
  unit: 30,
  unitPriceMax: 100000000000,
  dateLength: 10,
  brandOrMaterial: 120,
  notes: 500,
  handledBy: 80,
  reason: 300,
} as const;

export const REGEX_RULES = {
  id: /^[a-zA-Z0-9_-]+$/,
  code: /^[A-Z0-9-]+$/,
  date: /^\d{4}-\d{2}-\d{2}$/,
} as const;

export const CATEGORY_LABELS: Record<AssetCategory, string> = {
  sarpras_dibeli: 'Sarpras Dibeli',
  sarpras_dibuat: 'Sarpras Dibuat',
  alat_masak: 'Alat Masak',
  perlengkapan: 'Perlengkapan',
};

export const CATEGORY_SHORT_LABELS: Record<AssetCategory, string> = {
  sarpras_dibeli: 'S. Dibeli',
  sarpras_dibuat: 'S. Dibuat',
  alat_masak: 'Alat Masak',
  perlengkapan: 'Perlengkapan',
};

export const CATEGORY_DESCRIPTIONS: Record<AssetCategory, string> = {
  sarpras_dibeli: 'Sarana & prasarana hasil pembelian/pengadaan (exhaust, chiller, AC, instalasi gas)',
  sarpras_dibuat: 'Sarana & prasarana hasil fabrikasi/konstruksi sendiri (meja las, bak cuci, rak ompreng)',
  alat_masak: 'Peralatan memasak utama (kompor kwali range, rice steamer, dandang, wajan jumbo)',
  perlengkapan: 'Perlengkapan operasional & distribusi (ompreng, trolley, food pan, APD, APAR)',
};

export const CATEGORY_COLORS: Record<AssetCategory, string> = {
  sarpras_dibeli: '#0d9488', // Teal 600
  sarpras_dibuat: '#2563eb', // Blue 600
  alat_masak: '#d97706',     // Amber 600
  perlengkapan: '#7c3aed',   // Violet 600
};

export const CATEGORY_DOT_CLASSES: Record<AssetCategory, string> = {
  sarpras_dibeli: 'bg-teal-600',
  sarpras_dibuat: 'bg-blue-600',
  alat_masak: 'bg-amber-600',
  perlengkapan: 'bg-violet-600',
};

export const CATEGORY_TEXT_COLORS: Record<AssetCategory, string> = {
  sarpras_dibeli: 'text-teal-700',
  sarpras_dibuat: 'text-blue-700',
  alat_masak: 'text-amber-700',
  perlengkapan: 'text-violet-700',
};

export interface KitchenTheme {
  id: string;
  topBar: string;
  cardBg: string;
  cardBorder: string;
  cardHover: string;
  cardSelected: string;
  codeText: string;
  iconBg: string;
  dotBg: string;
  headerBg: string;
  divider: string;
  actionText: string;
}

export const KITCHEN_THEMES: KitchenTheme[] = [
  {
    id: 'teal',
    topBar: 'bg-teal-500',
    cardBg: 'bg-teal-50/75',
    cardBorder: 'border-teal-200',
    cardHover: 'hover:border-teal-400 hover:bg-teal-50',
    cardSelected: 'border-teal-600 ring-2 ring-teal-500/25',
    codeText: 'text-teal-800',
    iconBg: 'bg-teal-100 text-teal-700',
    dotBg: 'bg-teal-500',
    headerBg: 'bg-gradient-to-r from-teal-50/90 via-white to-white',
    divider: 'border-teal-200/70',
    actionText: 'text-teal-700',
  },
  {
    id: 'sky',
    topBar: 'bg-sky-500',
    cardBg: 'bg-sky-50/75',
    cardBorder: 'border-sky-200',
    cardHover: 'hover:border-sky-400 hover:bg-sky-50',
    cardSelected: 'border-sky-600 ring-2 ring-sky-500/25',
    codeText: 'text-sky-800',
    iconBg: 'bg-sky-100 text-sky-700',
    dotBg: 'bg-sky-500',
    headerBg: 'bg-gradient-to-r from-sky-50/90 via-white to-white',
    divider: 'border-sky-200/70',
    actionText: 'text-sky-700',
  },
  {
    id: 'amber',
    topBar: 'bg-amber-500',
    cardBg: 'bg-amber-50/75',
    cardBorder: 'border-amber-200',
    cardHover: 'hover:border-amber-400 hover:bg-amber-50',
    cardSelected: 'border-amber-600 ring-2 ring-amber-500/25',
    codeText: 'text-amber-800',
    iconBg: 'bg-amber-100 text-amber-700',
    dotBg: 'bg-amber-500',
    headerBg: 'bg-gradient-to-r from-amber-50/90 via-white to-white',
    divider: 'border-amber-200/70',
    actionText: 'text-amber-700',
  },
  {
    id: 'emerald',
    topBar: 'bg-emerald-500',
    cardBg: 'bg-emerald-50/75',
    cardBorder: 'border-emerald-200',
    cardHover: 'hover:border-emerald-400 hover:bg-emerald-50',
    cardSelected: 'border-emerald-600 ring-2 ring-emerald-500/25',
    codeText: 'text-emerald-800',
    iconBg: 'bg-emerald-100 text-emerald-700',
    dotBg: 'bg-emerald-500',
    headerBg: 'bg-gradient-to-r from-emerald-50/90 via-white to-white',
    divider: 'border-emerald-200/70',
    actionText: 'text-emerald-700',
  },
  {
    id: 'indigo',
    topBar: 'bg-indigo-500',
    cardBg: 'bg-indigo-50/75',
    cardBorder: 'border-indigo-200',
    cardHover: 'hover:border-indigo-400 hover:bg-indigo-50',
    cardSelected: 'border-indigo-600 ring-2 ring-indigo-500/25',
    codeText: 'text-indigo-800',
    iconBg: 'bg-indigo-100 text-indigo-700',
    dotBg: 'bg-indigo-500',
    headerBg: 'bg-gradient-to-r from-indigo-50/90 via-white to-white',
    divider: 'border-indigo-200/70',
    actionText: 'text-indigo-700',
  },
  {
    id: 'rose',
    topBar: 'bg-rose-500',
    cardBg: 'bg-rose-50/75',
    cardBorder: 'border-rose-200',
    cardHover: 'hover:border-rose-400 hover:bg-rose-50',
    cardSelected: 'border-rose-600 ring-2 ring-rose-500/25',
    codeText: 'text-rose-800',
    iconBg: 'bg-rose-100 text-rose-700',
    dotBg: 'bg-rose-500',
    headerBg: 'bg-gradient-to-r from-rose-50/90 via-white to-white',
    divider: 'border-rose-200/70',
    actionText: 'text-rose-700',
  },
];

export function getKitchenTheme(kitchenIdOrCode?: string, fallbackIndex = 0): KitchenTheme {
  if (kitchenIdOrCode) {
    const match = kitchenIdOrCode.match(/(\d+)/);
    if (match) {
      const num = parseInt(match[1], 10);
      if (Number.isFinite(num) && num >= 1) {
        return KITCHEN_THEMES[(num - 1) % KITCHEN_THEMES.length];
      }
    }
  }
  return KITCHEN_THEMES[Math.abs(fallbackIndex) % KITCHEN_THEMES.length];
}

export const SOURCE_LABELS: Record<AssetSource, string> = {
  dibeli: 'Dibeli',
  dibuat: 'Dibuat / Fabrikasi',
};

export const CONDITION_LABELS: Record<AssetCondition, string> = {
  baik: 'Baik',
  perlu_servis: 'Perlu Servis',
  rusak_ringan: 'Rusak Ringan',
  rusak_berat: 'Rusak Berat',
};

export const CONDITION_TEXT_COLORS: Record<AssetCondition, string> = {
  baik: 'text-emerald-700',
  perlu_servis: 'text-amber-700',
  rusak_ringan: 'text-orange-700',
  rusak_berat: 'text-red-700',
};

export const COMMON_UNITS = [
  'Unit',
  'Set',
  'Pcs',
  'Buah',
  'Pasang',
  'Meter',
  'Paket',
  'Liter',
];

export const MONTH_NAMES_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];
