import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type {
  Asset,
  AssetCategory,
  AssetCondition,
  AssetSource,
  Kitchen,
} from '../types';
import {
  CATEGORY_DESCRIPTIONS,
  CATEGORY_LABELS,
  COMMON_UNITS,
  CONDITION_LABELS,
  FIELD_LIMITS,
  REGEX_RULES,
  SOURCE_LABELS,
} from '../types';
import { formatRupiah, getTodayISO, sanitizeCode } from '../lib/format';

export interface AssetFormPayload {
  code: string;
  name: string;
  category: AssetCategory;
  source: AssetSource;
  kitchenId: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  condition: AssetCondition;
  acquisitionDate: string;
  brandOrMaterial: string;
  notes: string;
}

interface AssetFormModalProps {
  open: boolean;
  editingAsset: Asset | null;
  kitchens: Kitchen[];
  existingAssets: Asset[];
  defaultKitchenId?: string;
  onClose: () => void;
  onSubmit: (payload: AssetFormPayload) => Promise<void>;
}

function suggestAssetCode(
  kitchen: Kitchen | undefined,
  assets: Asset[],
): string {
  const kCode = kitchen ? kitchen.code.replace(/[^A-Z0-9]/g, '') : 'MBG';
  const prefix = `AST-${kCode}-`;
  let maxNum = 0;
  assets.forEach((a) => {
    if (a.code.startsWith(prefix)) {
      const tail = parseInt(a.code.slice(prefix.length), 10);
      if (Number.isFinite(tail) && tail > maxNum) maxNum = tail;
    }
  });
  return `${prefix}${String(maxNum + 1).padStart(3, '0')}`;
}

export function AssetFormModal({
  open,
  editingAsset,
  kitchens,
  existingAssets,
  defaultKitchenId,
  onClose,
  onSubmit,
}: AssetFormModalProps) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState<AssetCategory>('alat_masak');
  const [source, setSource] = useState<AssetSource>('dibeli');
  const [kitchenId, setKitchenId] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [unit, setUnit] = useState('Unit');
  const [unitPrice, setUnitPrice] = useState(0);
  const [condition, setCondition] = useState<AssetCondition>('baik');
  const [acquisitionDate, setAcquisitionDate] = useState(getTodayISO());
  const [brandOrMaterial, setBrandOrMaterial] = useState('');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    if (editingAsset) {
      setCode(editingAsset.code);
      setName(editingAsset.name);
      setCategory(editingAsset.category);
      setSource(editingAsset.source);
      setKitchenId(editingAsset.kitchenId);
      setQuantity(editingAsset.quantity);
      setUnit(editingAsset.unit);
      setUnitPrice(editingAsset.unitPrice);
      setCondition(editingAsset.condition);
      setAcquisitionDate(editingAsset.acquisitionDate);
      setBrandOrMaterial(editingAsset.brandOrMaterial);
      setNotes(editingAsset.notes);
    } else {
      const targetKitchenId =
        defaultKitchenId && kitchens.some((k) => k.id === defaultKitchenId)
          ? defaultKitchenId
          : kitchens[0]?.id || '';
      const targetKitchen = kitchens.find((k) => k.id === targetKitchenId);
      setCode(suggestAssetCode(targetKitchen, existingAssets));
      setName('');
      setCategory('sarpras_dibeli');
      setSource('dibeli');
      setKitchenId(targetKitchenId);
      setQuantity(1);
      setUnit('Unit');
      setUnitPrice(0);
      setCondition('baik');
      setAcquisitionDate(getTodayISO());
      setBrandOrMaterial('');
      setNotes('');
    }
  }, [open, editingAsset, kitchens, existingAssets, defaultKitchenId]);

  if (!open) return null;

  const handleCategoryChange = (next: AssetCategory) => {
    setCategory(next);
    if (next === 'sarpras_dibeli') setSource('dibeli');
    else if (next === 'sarpras_dibuat') setSource('dibuat');
  };

  const handleKitchenChange = (nextKitchenId: string) => {
    setKitchenId(nextKitchenId);
    if (!editingAsset) {
      const k = kitchens.find((item) => item.id === nextKitchenId);
      setCode(suggestAssetCode(k, existingAssets));
    }
  };

  const sourceLocked =
    category === 'sarpras_dibeli' || category === 'sarpras_dibuat';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = sanitizeCode(code, FIELD_LIMITS.assetCode);
    const cleanName = name.trim();
    const cleanUnit = unit.trim();

    if (cleanCode.length < 2 || !REGEX_RULES.code.test(cleanCode)) {
      setError('Kode aset harus terdiri dari huruf kapital, angka, atau tanda hubung (min 2 karakter).');
      return;
    }
    if (cleanName.length < 2) {
      setError('Nama aset minimal 2 karakter.');
      return;
    }
    if (!kitchenId) {
      setError('Pilih lokasi Dapur MBG terlebih dahulu.');
      return;
    }
    if (!Number.isInteger(quantity) || quantity < 0 || quantity > FIELD_LIMITS.quantityMax) {
      setError('Jumlah (Qty) harus angka bulat antara 0 hingga 1.000.000.');
      return;
    }
    if (cleanUnit.length < 1) {
      setError('Satuan wajib diisi.');
      return;
    }
    if (!Number.isFinite(unitPrice) || unitPrice < 0 || unitPrice > FIELD_LIMITS.unitPriceMax) {
      setError('Harga satuan harus berupa angka valid (>= 0).');
      return;
    }
    if (!REGEX_RULES.date.test(acquisitionDate)) {
      setError('Format tanggal perolehan harus YYYY-MM-DD.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      await onSubmit({
        code: cleanCode,
        name: cleanName.slice(0, FIELD_LIMITS.assetName),
        category,
        source:
          category === 'sarpras_dibeli'
            ? 'dibeli'
            : category === 'sarpras_dibuat'
              ? 'dibuat'
              : source,
        kitchenId,
        quantity,
        unit: cleanUnit.slice(0, FIELD_LIMITS.unit),
        unitPrice,
        condition,
        acquisitionDate,
        brandOrMaterial: brandOrMaterial.trim().slice(0, FIELD_LIMITS.brandOrMaterial),
        notes: notes.trim().slice(0, FIELD_LIMITS.notes),
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan data aset.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/40 backdrop-blur-[1px]">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="asset-modal-title"
        className="w-full max-w-2xl bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden max-h-[92vh] flex flex-col"
      >
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between shrink-0">
          <div>
            <h2 id="asset-modal-title" className="text-base font-semibold text-slate-900">
              {editingAsset ? 'Edit Data Aset' : 'Tambah Aset Inventaris Baru'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {editingAsset
                ? 'Untuk memindahkan lokasi dapur, gunakan fitur Pindahkan Aset.'
                : 'Catat sarpras dibeli, sarpras dibuat, alat masak, atau perlengkapan dapur MBG.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md cursor-pointer"
            aria-label="Tutup"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto">
          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}

          {/* Category */}
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Kategori Aset
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {(Object.keys(CATEGORY_LABELS) as AssetCategory[]).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => handleCategoryChange(cat)}
                  className={`px-3 py-2 text-xs font-medium rounded-lg border transition-colors text-center cursor-pointer ${
                    category === cat
                      ? 'bg-teal-50 border-teal-600 text-teal-800'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {CATEGORY_LABELS[cat]}
                </button>
              ))}
            </div>
            <p className="text-[11px] text-slate-500 mt-1.5">
              {CATEGORY_DESCRIPTIONS[category]}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Kode Aset
              </label>
              <input
                type="text"
                required
                maxLength={FIELD_LIMITS.assetCode}
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="AST-MBG01-001"
                className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Nama Barang / Sarpras
              </label>
              <input
                type="text"
                required
                maxLength={FIELD_LIMITS.assetName}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Contoh: Meja Persiapan Stainless / Rice Steamer"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Lokasi Dapur MBG
              </label>
              <select
                value={kitchenId}
                disabled={Boolean(editingAsset)}
                onChange={(e) => handleKitchenChange(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15 disabled:bg-slate-50 disabled:text-slate-500"
              >
                {kitchens.map((k) => (
                  <option key={k.id} value={k.id}>
                    {k.code} — {k.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Asal Perolehan
              </label>
              <select
                value={source}
                disabled={sourceLocked}
                onChange={(e) => setSource(e.target.value as AssetSource)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15 disabled:bg-slate-50 disabled:text-slate-500"
              >
                {(Object.keys(SOURCE_LABELS) as AssetSource[]).map((s) => (
                  <option key={s} value={s}>
                    {SOURCE_LABELS[s]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Jumlah (Qty)
              </label>
              <input
                type="number"
                required
                min={0}
                max={FIELD_LIMITS.quantityMax}
                step={1}
                value={quantity}
                onChange={(e) => setQuantity(parseInt(e.target.value || '0', 10))}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Satuan
              </label>
              <input
                list="mbg-units"
                type="text"
                required
                maxLength={FIELD_LIMITS.unit}
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15"
              />
              <datalist id="mbg-units">
                {COMMON_UNITS.map((u) => (
                  <option key={u} value={u} />
                ))}
              </datalist>
            </div>

            <div className="col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Harga / Estimasi Nilai Satuan (Rp)
              </label>
              <input
                type="number"
                required
                min={0}
                max={FIELD_LIMITS.unitPriceMax}
                step={1000}
                value={unitPrice}
                onChange={(e) => setUnitPrice(parseFloat(e.target.value || '0'))}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15"
              />
              <p className="text-[11px] text-slate-500 font-mono tabular-nums mt-1">
                Total nilai: {formatRupiah((quantity || 0) * (unitPrice || 0))}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Kondisi Aset
              </label>
              <select
                value={condition}
                onChange={(e) => setCondition(e.target.value as AssetCondition)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15"
              >
                {(Object.keys(CONDITION_LABELS) as AssetCondition[]).map((c) => (
                  <option key={c} value={c}>
                    {CONDITION_LABELS[c]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Tanggal Perolehan / Pembuatan
              </label>
              <input
                type="date"
                required
                value={acquisitionDate}
                onChange={(e) => setAcquisitionDate(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Merk / Spesifikasi / Bahan Material
            </label>
            <input
              type="text"
              maxLength={FIELD_LIMITS.brandOrMaterial}
              value={brandOrMaterial}
              onChange={(e) => setBrandOrMaterial(e.target.value)}
              placeholder="Contoh: Stainless SS 304, Fomac, Cor Beton, Baja Ringan"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Catatan / Lokasi Ruang Spesifik
            </label>
            <textarea
              rows={2}
              maxLength={FIELD_LIMITS.notes}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Misal: Area pencucian ompreng, ruang pemorsian, gudang kering..."
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15 resize-none"
            />
          </div>

          <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-medium text-white bg-teal-600 rounded-lg hover:bg-teal-700 cursor-pointer disabled:opacity-50"
            >
              {saving
                ? 'Menyimpan...'
                : editingAsset
                  ? 'Simpan Perubahan'
                  : 'Tambahkan Aset'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
