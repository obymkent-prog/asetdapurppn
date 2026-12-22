import { useEffect, useMemo, useState } from 'react';
import {
  MapPin,
  User,
  Phone,
  Pencil,
  Plus,
  ArrowLeftRight,
  Trash2,
  Search,
  FileSpreadsheet,
  FileText,
  ArrowRight,
  X,
  Wallet,
  Boxes,
  Layers,
} from 'lucide-react';
import type { Asset, AssetCategory, Kitchen, TransferRecord } from '../types';
import {
  CATEGORY_DOT_CLASSES,
  CATEGORY_LABELS,
  CONDITION_LABELS,
  CONDITION_TEXT_COLORS,
  FIELD_LIMITS,
  getKitchenTheme,
  SOURCE_LABELS,
} from '../types';
import {
  formatDateShortID,
  formatNumber,
  formatRupiah,
  formatRupiahCompact,
} from '../lib/format';
import { exportToExcel, exportToPDF } from '../lib/exportUtils';

interface KitchensViewProps {
  kitchens: Kitchen[];
  assets: Asset[];
  transfers: TransferRecord[];
  activeKitchenId: string;
  onAddAssetForKitchen: (kitchenId: string) => void;
  onEditAsset: (asset: Asset) => void;
  onDeleteAsset: (asset: Asset) => void;
  onTransferAsset: (asset: Asset) => void;
  onUpdateKitchen: (
    kitchenId: string,
    payload: Pick<Kitchen, 'code' | 'name' | 'location' | 'picName' | 'picPhone' | 'capacity'>,
  ) => Promise<void>;
  onExportDone?: (message: string) => void;
}

const CATEGORIES: ('all' | AssetCategory)[] = [
  'all',
  'sarpras_dibeli',
  'sarpras_dibuat',
  'alat_masak',
  'perlengkapan',
];

export function KitchensView({
  kitchens,
  assets,
  transfers,
  activeKitchenId,
  onAddAssetForKitchen,
  onEditAsset,
  onDeleteAsset,
  onTransferAsset,
  onUpdateKitchen,
  onExportDone,
}: KitchensViewProps) {
  const [categoryFilter, setCategoryFilter] = useState<'all' | AssetCategory>('all');
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<Kitchen | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const [form, setForm] = useState({
    code: '',
    name: '',
    location: '',
    picName: '',
    picPhone: '',
    capacity: 3000,
  });

  const activeKitchen = useMemo(
    () => kitchens.find((k) => k.id === activeKitchenId) || kitchens[0] || null,
    [kitchens, activeKitchenId],
  );

  // Reset sub-filters cleanly when switching between the 6 kitchen sub-tabs
  useEffect(() => {
    setCategoryFilter('all');
    setSearch('');
  }, [activeKitchen?.id]);

  const kitchenAssets = useMemo(() => {
    if (!activeKitchen) return [];
    return assets.filter((a) => a.kitchenId === activeKitchen.id);
  }, [assets, activeKitchen]);

  const filteredAssets = useMemo(() => {
    const q = search.trim().toLowerCase();
    return kitchenAssets.filter((a) => {
      if (categoryFilter !== 'all' && a.category !== categoryFilter) return false;
      if (q) {
        return (
          a.code.toLowerCase().includes(q) ||
          a.name.toLowerCase().includes(q) ||
          a.brandOrMaterial.toLowerCase().includes(q) ||
          a.notes.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [kitchenAssets, categoryFilter, search]);

  const kitchenTransfers = useMemo(() => {
    if (!activeKitchen) return [];
    return transfers
      .filter(
        (t) =>
          t.fromKitchenId === activeKitchen.id ||
          t.toKitchenId === activeKitchen.id,
      )
      .sort((a, b) => b.transferDate.localeCompare(a.transferDate))
      .slice(0, 6);
  }, [transfers, activeKitchen]);

  const stats = useMemo(() => {
    const totalValue = kitchenAssets.reduce((s, a) => s + a.quantity * a.unitPrice, 0);
    const totalUnits = kitchenAssets.reduce((s, a) => s + a.quantity, 0);
    const boughtCount = kitchenAssets.filter((a) => a.source === 'dibeli').length;
    const madeCount = kitchenAssets.filter((a) => a.source === 'dibuat').length;
    const inCount = activeKitchen
      ? transfers.filter((t) => t.toKitchenId === activeKitchen.id).length
      : 0;
    const outCount = activeKitchen
      ? transfers.filter((t) => t.fromKitchenId === activeKitchen.id).length
      : 0;
    return {
      totalItems: kitchenAssets.length,
      totalUnits,
      totalValue,
      boughtCount,
      madeCount,
      mutationItems: inCount + outCount,
      inCount,
      outCount,
    };
  }, [kitchenAssets, transfers, activeKitchen]);

  const openEdit = (k: Kitchen) => {
    setForm({
      code: k.code,
      name: k.name,
      location: k.location,
      picName: k.picName,
      picPhone: k.picPhone,
      capacity: k.capacity,
    });
    setFormError('');
    setEditing(k);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const cleanCode = form.code.trim().toUpperCase();
    const cleanName = form.name.trim();
    if (!/^[A-Z0-9-]+$/.test(cleanCode) || cleanCode.length < 2) {
      setFormError('Kode dapur harus huruf kapital, angka, atau tanda hubung (min 2 karakter).');
      return;
    }
    if (cleanName.length < 2) {
      setFormError('Nama dapur minimal 2 karakter.');
      return;
    }
    if (
      !Number.isInteger(form.capacity) ||
      form.capacity < 0 ||
      form.capacity > FIELD_LIMITS.capacityMax
    ) {
      setFormError('Kapasitas harus berupa angka bulat antara 0 hingga 100.000.');
      return;
    }

    setSaving(true);
    setFormError('');
    try {
      await onUpdateKitchen(editing.id, {
        code: cleanCode.slice(0, FIELD_LIMITS.kitchenCode),
        name: cleanName.slice(0, FIELD_LIMITS.kitchenName),
        location: form.location.trim().slice(0, FIELD_LIMITS.location),
        picName: form.picName.trim().slice(0, FIELD_LIMITS.picName),
        picPhone: form.picPhone.trim().slice(0, FIELD_LIMITS.picPhone),
        capacity: form.capacity,
      });
      setEditing(null);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal menyimpan perubahan dapur.');
    } finally {
      setSaving(false);
    }
  };

  const handleExportKitchenExcel = () => {
    if (!activeKitchen) return;
    exportToExcel({
      kitchens: [activeKitchen],
      assets: kitchenAssets,
      transfers: transfers.filter(
        (t) =>
          t.fromKitchenId === activeKitchen.id ||
          t.toKitchenId === activeKitchen.id,
      ),
      periodLabel: 'all',
      kitchenScopeName: activeKitchen.name,
    });
    onExportDone?.(`Laporan Excel ${activeKitchen.name} berhasil diunduh.`);
  };

  const handleExportKitchenPDF = () => {
    if (!activeKitchen) return;
    exportToPDF({
      kitchens: [activeKitchen],
      assets: kitchenAssets,
      transfers: transfers.filter(
        (t) =>
          t.fromKitchenId === activeKitchen.id ||
          t.toKitchenId === activeKitchen.id,
      ),
      periodLabel: 'all',
      kitchenScopeName: activeKitchen.name,
    });
    onExportDone?.(`Laporan PDF ${activeKitchen.name} berhasil diunduh.`);
  };

  const getKitchenCode = (id: string) =>
    kitchens.find((k) => k.id === id)?.code ?? id;

  const activeKitchenIndex = kitchens.findIndex((k) => k.id === activeKitchen?.id);
  const kitchenTheme = getKitchenTheme(
    activeKitchen?.code || activeKitchen?.id,
    activeKitchenIndex >= 0 ? activeKitchenIndex : 0,
  );

  if (!activeKitchen) return null;

  return (
    <div className="space-y-5">
      {/* Selected Kitchen Profile Header */}
      <section className={`border rounded-xl overflow-hidden shadow-2xs ${kitchenTheme.cardBorder} ${kitchenTheme.headerBg}`}>
        <div className={`h-1.5 w-full ${kitchenTheme.topBar}`} />
        <div className="p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className={`w-2.5 h-2.5 rounded-xs shrink-0 ${kitchenTheme.dotBg}`} />
              <span className={`font-mono font-bold ${kitchenTheme.codeText}`}>
                {activeKitchen.code}
              </span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span className="text-slate-600 tabular-nums font-medium">
                Kapasitas {formatNumber(activeKitchen.capacity)} porsi/hari
              </span>
            </div>
            <h2 className="text-xl font-bold text-slate-900 mt-1">
              {activeKitchen.name}
            </h2>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-2 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                {activeKitchen.location || 'Alamat belum diisi'}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                {activeKitchen.picName || 'PIC belum ditetapkan'}
              </span>
              <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                {activeKitchen.picPhone || '-'}
              </span>
            </div>
          </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => openEdit(activeKitchen)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer whitespace-nowrap"
          >
            <Pencil className="w-3.5 h-3.5" />
            Edit Profil
          </button>
          <button
            type="button"
            onClick={handleExportKitchenExcel}
            disabled={kitchenAssets.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg hover:bg-emerald-100 cursor-pointer whitespace-nowrap disabled:opacity-45"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Excel
          </button>
          <button
            type="button"
            onClick={handleExportKitchenPDF}
            disabled={kitchenAssets.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer whitespace-nowrap disabled:opacity-45"
          >
            <FileText className="w-3.5 h-3.5" />
            PDF
          </button>
          <button
            type="button"
            onClick={() => onAddAssetForKitchen(activeKitchen.id)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-teal-600 rounded-lg hover:bg-teal-700 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Tambah Aset
          </button>
        </div>
        </div>
      </section>

      {/* Kitchen-Specific 4-Column Colored KPI Boxes */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-teal-50/90 border border-teal-200 rounded-xl overflow-hidden shadow-2xs flex flex-col">
          <div className="h-1 w-full bg-teal-500" />
          <div className="p-4 sm:p-5 flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-teal-800">Nilai Aset Dapur</p>
              <p className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-teal-950 mt-1">
                {formatRupiahCompact(stats.totalValue)}
              </p>
              <p className="text-[11px] font-mono tabular-nums text-teal-700/90 mt-0.5 truncate">
                {formatRupiah(stats.totalValue)}
              </p>
            </div>
            <span className="w-8 h-8 rounded-lg bg-teal-100 border border-teal-200 text-teal-700 flex items-center justify-center shrink-0">
              <Wallet className="w-4 h-4" />
            </span>
          </div>
        </div>

        <div className="bg-sky-50/90 border border-sky-200 rounded-xl overflow-hidden shadow-2xs flex flex-col">
          <div className="h-1 w-full bg-sky-500" />
          <div className="p-4 sm:p-5 flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-sky-800">Jenis / Total Unit</p>
              <p className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-sky-950 mt-1">
                {formatNumber(stats.totalItems)}
                <span className="text-sky-300 font-light mx-1.5">/</span>
                {formatNumber(stats.totalUnits)}
              </p>
              <p className="text-[11px] text-sky-700/90 mt-0.5">Tercatat di unit ini</p>
            </div>
            <span className="w-8 h-8 rounded-lg bg-sky-100 border border-sky-200 text-sky-700 flex items-center justify-center shrink-0">
              <Boxes className="w-4 h-4" />
            </span>
          </div>
        </div>

        <div className="bg-indigo-50/90 border border-indigo-200 rounded-xl overflow-hidden shadow-2xs flex flex-col">
          <div className="h-1 w-full bg-indigo-500" />
          <div className="p-4 sm:p-5 flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-indigo-800">Dibeli / Dibuat</p>
              <p className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-indigo-950 mt-1">
                {stats.boughtCount}
                <span className="text-indigo-300 font-light mx-1.5">/</span>
                {stats.madeCount}
              </p>
              <p className="text-[11px] text-indigo-700/90 mt-0.5">Asal perolehan aset</p>
            </div>
            <span className="w-8 h-8 rounded-lg bg-indigo-100 border border-indigo-200 text-indigo-700 flex items-center justify-center shrink-0">
              <Layers className="w-4 h-4" />
            </span>
          </div>
        </div>

        <div className="bg-amber-50/90 border border-amber-200 rounded-xl overflow-hidden shadow-2xs flex flex-col">
          <div className="h-1 w-full bg-amber-500" />
          <div className="p-4 sm:p-5 flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-amber-900">Item Mutasi</p>
              <p className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-amber-950 mt-1">
                {formatNumber(stats.mutationItems)}
                <span className="text-xs font-sans font-medium text-amber-800 ml-1">item</span>
              </p>
              <p className="text-[11px] mt-0.5 tabular-nums">
                <span className="text-emerald-700 font-semibold">
                  {formatNumber(stats.inCount)} barang masuk
                </span>
                <span className="mx-1.5 text-amber-400" aria-hidden="true">·</span>
                <span className="text-rose-700 font-semibold">
                  {formatNumber(stats.outCount)} barang keluar
                </span>
              </p>
            </div>
            <span className="w-8 h-8 rounded-lg bg-amber-100 border border-amber-200 text-amber-800 flex items-center justify-center shrink-0">
              <ArrowLeftRight className="w-4 h-4" />
            </span>
          </div>
        </div>
      </div>

      {/* Category Filter + Search */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-lg overflow-x-auto max-w-full shadow-2xs">
          {CATEGORIES.map((cat) => {
            const count =
              cat === 'all'
                ? kitchenAssets.length
                : kitchenAssets.filter((a) => a.category === cat).length;
            const active = categoryFilter === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-teal-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                {cat !== 'all' && (
                  <span
                    className={`w-2 h-2 rounded-xs shrink-0 ${
                      active ? 'bg-white/90' : CATEGORY_DOT_CLASSES[cat]
                    }`}
                  />
                )}
                <span>
                  {cat === 'all' ? `Semua (${count})` : `${CATEGORY_LABELS[cat]} (${count})`}
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={`Cari aset di ${activeKitchen.code}...`}
            className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600 shadow-2xs"
          />
        </div>
      </div>

      {/* Kitchen Inventory Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-100/90 text-xs font-semibold text-slate-700">
                <th className="py-3 px-4 whitespace-nowrap">Kode</th>
                <th className="py-3 px-3 whitespace-nowrap">Nama Aset & Spesifikasi</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">Qty</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">Total Nilai</th>
                <th className="py-3 px-3 whitespace-nowrap">Kondisi</th>
                <th className="py-3 px-3 whitespace-nowrap">Tgl Perolehan</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredAssets.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 px-4 text-center">
                    <p className="text-sm font-medium text-slate-700">
                      Belum ada aset pada kategori ini di {activeKitchen.name}.
                    </p>
                    <button
                      type="button"
                      onClick={() => onAddAssetForKitchen(activeKitchen.id)}
                      className="mt-3 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-teal-600 rounded-lg hover:bg-teal-700 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Tambah Aset ke {activeKitchen.code}
                    </button>
                  </td>
                </tr>
              ) : (
                filteredAssets.map((asset) => (
                  <tr
                    key={asset.id}
                    className="even:bg-slate-50/45 hover:bg-teal-50/45 transition-colors"
                  >
                    <td className="py-3 px-4 font-mono text-xs text-slate-600 whitespace-nowrap align-top">
                      {asset.code}
                    </td>
                    <td className="py-3 px-3 align-top min-w-[240px]">
                      <p className="font-medium text-slate-900 leading-snug">
                        {asset.name}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5 flex flex-wrap items-center gap-1.5">
                        <span className={`w-2 h-2 rounded-xs shrink-0 ${CATEGORY_DOT_CLASSES[asset.category]}`} />
                        <span>{CATEGORY_LABELS[asset.category]}</span>
                        <span aria-hidden="true">·</span>
                        <span>{SOURCE_LABELS[asset.source]}</span>
                        {asset.brandOrMaterial ? ` · ${asset.brandOrMaterial}` : ''}
                      </p>
                    </td>
                    <td className="py-3 px-3 text-right align-top whitespace-nowrap">
                      <span className="font-mono tabular-nums text-xs font-medium text-slate-900">
                        {formatNumber(asset.quantity)}
                      </span>{' '}
                      <span className="text-xs text-slate-500">{asset.unit}</span>
                    </td>
                    <td className="py-3 px-3 text-right align-top whitespace-nowrap">
                      <p className="font-mono tabular-nums text-xs font-medium text-slate-900">
                        {formatRupiah(asset.quantity * asset.unitPrice)}
                      </p>
                      <p className="font-mono tabular-nums text-[11px] text-slate-400">
                        @{formatRupiah(asset.unitPrice)}
                      </p>
                    </td>
                    <td className="py-3 px-3 align-top whitespace-nowrap">
                      <span
                        className={`text-xs font-medium ${CONDITION_TEXT_COLORS[asset.condition]}`}
                      >
                        {CONDITION_LABELS[asset.condition]}
                      </span>
                    </td>
                    <td className="py-3 px-3 align-top text-xs text-slate-600 tabular-nums whitespace-nowrap">
                      {formatDateShortID(asset.acquisitionDate)}
                    </td>
                    <td className="py-3 px-4 text-right align-top whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => onTransferAsset(asset)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-teal-700 hover:bg-teal-50 rounded-md transition-colors cursor-pointer"
                        >
                          <ArrowLeftRight className="w-3.5 h-3.5" />
                          Pindah
                        </button>
                        <button
                          type="button"
                          onClick={() => onEditAsset(asset)}
                          className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                          aria-label={`Edit ${asset.name}`}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteAsset(asset)}
                          className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                          aria-label={`Hapus ${asset.name}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Kitchen-Specific Recent Mutations */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-2xs">
        <div className="px-5 py-3.5 border-b border-slate-200 bg-gradient-to-r from-amber-50/70 via-slate-50/50 to-white">
          <h3 className="text-sm font-semibold text-slate-900">
            Riwayat Mutasi Masuk & Keluar ({activeKitchen.code})
          </h3>
        </div>
        {kitchenTransfers.length === 0 ? (
          <p className="px-5 py-6 text-xs text-slate-400 text-center">
            Belum ada catatan mutasi masuk atau keluar untuk {activeKitchen.name}.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {kitchenTransfers.map((t) => {
              const isIncoming = t.toKitchenId === activeKitchen.id;
              const fromTheme = getKitchenTheme(getKitchenCode(t.fromKitchenId));
              const toTheme = getKitchenTheme(getKitchenCode(t.toKitchenId));
              return (
                <div
                  key={t.id}
                  className={`px-5 py-3 flex flex-wrap items-center justify-between gap-3 text-xs ${
                    isIncoming ? 'hover:bg-emerald-50/40' : 'hover:bg-rose-50/40'
                  } transition-colors`}
                >
                  <div className="min-w-0">
                    <p className="font-medium text-slate-900">
                      <span
                        className={`mr-2 font-mono font-bold ${
                          isIncoming ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        {isIncoming ? 'MASUK' : 'KELUAR'}
                      </span>
                      {t.assetName}
                    </p>
                    <p className="text-slate-500 mt-0.5 flex flex-wrap items-center gap-1.5">
                      <span className={`font-mono font-semibold ${fromTheme.codeText}`}>
                        {getKitchenCode(t.fromKitchenId)}
                      </span>
                      <ArrowRight className="w-3 h-3 text-slate-400" />
                      <span className={`font-mono font-semibold ${toTheme.codeText}`}>
                        {getKitchenCode(t.toKitchenId)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{t.reason || 'Tanpa keterangan'}</span>
                    </p>
                  </div>
                  <div className="text-right tabular-nums whitespace-nowrap">
                    <p className="font-mono font-semibold text-slate-900">
                      {formatNumber(t.quantity)} {t.unit}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {formatDateShortID(t.transferDate)}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Edit Kitchen Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/40 backdrop-blur-[1px]">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-kitchen-title"
            className="w-full max-w-lg bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 id="edit-kitchen-title" className="text-base font-semibold text-slate-900">
                Edit Data Dapur MBG
              </h2>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded-md cursor-pointer"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-4">
              {formError && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Kode Dapur
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.kitchenCode}
                    value={form.code}
                    onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                    className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Nama Dapur MBG
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.kitchenName}
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Lokasi / Alamat
                </label>
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.location}
                  value={form.location}
                  onChange={(e) => setForm({ ...form, location: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Penanggung Jawab (PIC)
                  </label>
                  <input
                    type="text"
                    maxLength={FIELD_LIMITS.picName}
                    value={form.picName}
                    onChange={(e) => setForm({ ...form, picName: e.target.value })}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    No. Telepon
                  </label>
                  <input
                    type="text"
                    maxLength={FIELD_LIMITS.picPhone}
                    value={form.picPhone}
                    onChange={(e) => setForm({ ...form, picPhone: e.target.value })}
                    className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Kapasitas Produksi (Porsi / Hari)
                </label>
                <input
                  type="number"
                  min={0}
                  max={FIELD_LIMITS.capacityMax}
                  step={1}
                  value={form.capacity}
                  onChange={(e) =>
                    setForm({ ...form, capacity: parseInt(e.target.value || '0', 10) })
                  }
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15"
                />
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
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
                  {saving ? 'Menyimpan...' : 'Simpan Perubahan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
