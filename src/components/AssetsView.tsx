import { useMemo, useState } from 'react';
import {
  Search,
  Plus,
  ArrowLeftRight,
  Pencil,
  Trash2,
  ArrowUpDown,
  RotateCcw,
  FileSpreadsheet,
} from 'lucide-react';
import type {
  Asset,
  AssetCategory,
  AssetCondition,
  AssetSource,
  Kitchen,
} from '../types';
import {
  CATEGORY_DOT_CLASSES,
  CATEGORY_LABELS,
  CONDITION_LABELS,
  CONDITION_TEXT_COLORS,
  getKitchenTheme,
  SOURCE_LABELS,
} from '../types';
import { formatDateShortID, formatNumber, formatRupiah } from '../lib/format';
import { exportToExcel } from '../lib/exportUtils';

type SortField = 'code' | 'name' | 'quantity' | 'totalValue' | 'acquisitionDate';

interface AssetsViewProps {
  kitchens: Kitchen[];
  assets: Asset[];
  initialKitchenFilter?: string;
  initialCategoryFilter?: string;
  onAddAsset: () => void;
  onEditAsset: (asset: Asset) => void;
  onDeleteAsset: (asset: Asset) => void;
  onTransferAsset: (asset: Asset) => void;
}

export function AssetsView({
  kitchens,
  assets,
  initialKitchenFilter = 'all',
  initialCategoryFilter = 'all',
  onAddAsset,
  onEditAsset,
  onDeleteAsset,
  onTransferAsset,
}: AssetsViewProps) {
  const [search, setSearch] = useState('');
  const [kitchenFilter, setKitchenFilter] = useState(initialKitchenFilter);
  const [categoryFilter, setCategoryFilter] = useState(initialCategoryFilter);
  const [conditionFilter, setConditionFilter] = useState('all');
  const [sourceFilter, setSourceFilter] = useState('all');
  const [sortField, setSortField] = useState<SortField>('code');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

  const kitchenMap = useMemo(() => {
    const map = new Map<string, Kitchen>();
    kitchens.forEach((k) => map.set(k.id, k));
    return map;
  }, [kitchens]);

  const filteredAssets = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = assets.filter((a) => {
      if (kitchenFilter !== 'all' && a.kitchenId !== kitchenFilter) return false;
      if (categoryFilter !== 'all' && a.category !== categoryFilter) return false;
      if (conditionFilter !== 'all' && a.condition !== conditionFilter) return false;
      if (sourceFilter !== 'all' && a.source !== sourceFilter) return false;
      if (q) {
        const kName = kitchenMap.get(a.kitchenId)?.name.toLowerCase() ?? '';
        const match =
          a.code.toLowerCase().includes(q) ||
          a.name.toLowerCase().includes(q) ||
          a.brandOrMaterial.toLowerCase().includes(q) ||
          a.notes.toLowerCase().includes(q) ||
          kName.includes(q);
        if (!match) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      let cmp = 0;
      if (sortField === 'code') cmp = a.code.localeCompare(b.code);
      else if (sortField === 'name') cmp = a.name.localeCompare(b.name);
      else if (sortField === 'quantity') cmp = a.quantity - b.quantity;
      else if (sortField === 'totalValue')
        cmp = a.quantity * a.unitPrice - b.quantity * b.unitPrice;
      else if (sortField === 'acquisitionDate')
        cmp = a.acquisitionDate.localeCompare(b.acquisitionDate);
      return sortDir === 'asc' ? cmp : -cmp;
    });

    return list;
  }, [
    assets,
    search,
    kitchenFilter,
    categoryFilter,
    conditionFilter,
    sourceFilter,
    sortField,
    sortDir,
    kitchenMap,
  ]);

  const summary = useMemo(() => {
    const totalValue = filteredAssets.reduce(
      (sum, a) => sum + a.quantity * a.unitPrice,
      0,
    );
    const totalQty = filteredAssets.reduce((sum, a) => sum + a.quantity, 0);
    return { count: filteredAssets.length, totalValue, totalQty };
  }, [filteredAssets]);

  const hasActiveFilter =
    search.trim() !== '' ||
    kitchenFilter !== 'all' ||
    categoryFilter !== 'all' ||
    conditionFilter !== 'all' ||
    sourceFilter !== 'all';

  const resetFilters = () => {
    setSearch('');
    setKitchenFilter('all');
    setCategoryFilter('all');
    setConditionFilter('all');
    setSourceFilter('all');
  };

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir(field === 'totalValue' || field === 'acquisitionDate' ? 'desc' : 'asc');
    }
  };

  const handleQuickExcel = () => {
    const scopeName =
      kitchenFilter === 'all'
        ? 'Semua 6 Dapur'
        : kitchenMap.get(kitchenFilter)?.name || kitchenFilter;
    exportToExcel({
      kitchens:
        kitchenFilter === 'all'
          ? kitchens
          : kitchens.filter((k) => k.id === kitchenFilter),
      assets: filteredAssets,
      transfers: [],
      periodLabel: 'all',
      kitchenScopeName: scopeName,
    });
  };

  const categories: ('all' | AssetCategory)[] = [
    'all',
    'sarpras_dibeli',
    'sarpras_dibuat',
    'alat_masak',
    'perlengkapan',
  ];

  return (
    <div className="space-y-5">
      {/* Category Segmented Bar + Primary Action */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-lg overflow-x-auto max-w-full shadow-2xs">
          {categories.map((cat) => {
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
                <span>{cat === 'all' ? 'Semua Kategori' : CATEGORY_LABELS[cat]}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleQuickExcel}
            disabled={filteredAssets.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
            Unduh Excel
          </button>
          <button
            type="button"
            onClick={onAddAsset}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-teal-600 rounded-lg hover:bg-teal-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Tambah Aset
          </button>
        </div>
      </div>

      {/* Filter Card */}
      <div className="bg-white border border-slate-200 rounded-xl p-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari kode, nama aset, merk, atau keterangan..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15"
            />
          </div>

          <div className="md:col-span-3">
            <select
              value={kitchenFilter}
              onChange={(e) => setKitchenFilter(e.target.value)}
              aria-label="Filter dapur"
              className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:bg-white focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15"
            >
              <option value="all">Semua 6 Dapur</option>
              {kitchens.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.code} — {k.name.replace(/^Dapur\s+(?:[A-Z]+\s+)?\d+\s*-\s*/i, '')}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              value={conditionFilter}
              onChange={(e) => setConditionFilter(e.target.value)}
              aria-label="Filter kondisi"
              className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:bg-white focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15"
            >
              <option value="all">Semua Kondisi</option>
              {(Object.keys(CONDITION_LABELS) as AssetCondition[]).map((c) => (
                <option key={c} value={c}>
                  {CONDITION_LABELS[c]}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2 flex items-center gap-2">
            <select
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value)}
              aria-label="Filter asal perolehan"
              className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:bg-white focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15"
            >
              <option value="all">Semua Asal</option>
              {(Object.keys(SOURCE_LABELS) as AssetSource[]).map((s) => (
                <option key={s} value={s}>
                  {SOURCE_LABELS[s]}
                </option>
              ))}
            </select>

            {hasActiveFilter && (
              <button
                type="button"
                onClick={resetFilters}
                title="Reset filter"
                className="p-2 text-slate-500 hover:text-slate-900 border border-slate-200 rounded-lg hover:bg-slate-50 shrink-0 cursor-pointer"
                aria-label="Reset semua filter"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Unboxed Filter Summary Line */}
        <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <div className="flex flex-wrap items-center gap-2 tabular-nums">
            <span>
              Menampilkan <strong className="text-slate-900">{formatNumber(summary.count)}</strong> jenis aset
            </span>
            <span aria-hidden="true">·</span>
            <span>{formatNumber(summary.totalQty)} unit</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono text-slate-900 font-medium">
              {formatRupiah(summary.totalValue)}
            </span>
          </div>
          {hasActiveFilter && (
            <button
              type="button"
              onClick={resetFilters}
              className="text-teal-700 hover:text-teal-800 font-medium cursor-pointer"
            >
              Hapus filter
            </button>
          )}
        </div>
      </div>

      {/* High-Density Data Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-100/90 text-xs font-semibold text-slate-700">
                <th className="py-3 px-4 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('code')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                  >
                    Kode
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-3 px-3 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('name')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                  >
                    Nama Aset & Spesifikasi
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-3 px-3 whitespace-nowrap">Lokasi</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('quantity')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                  >
                    Qty
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-3 px-3 text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('totalValue')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                  >
                    Total Nilai
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-3 px-3 whitespace-nowrap">Kondisi</th>
                <th className="py-3 px-3 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('acquisitionDate')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                  >
                    Tgl Perolehan
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredAssets.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 px-4 text-center">
                    <p className="text-sm font-medium text-slate-700">
                      Tidak ada aset yang sesuai dengan filter.
                    </p>
                    <p className="text-xs text-slate-500 mt-1 mb-4">
                      Ubah kata kunci pencarian atau tambahkan aset baru ke inventaris.
                    </p>
                    <button
                      type="button"
                      onClick={onAddAsset}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-teal-600 rounded-lg hover:bg-teal-700 transition-colors cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Tambah Aset Pertama
                    </button>
                  </td>
                </tr>
              ) : (
                filteredAssets.map((asset) => {
                  const kitchen = kitchenMap.get(asset.kitchenId);
                  const kitchenTheme = getKitchenTheme(kitchen?.code || asset.kitchenId);
                  const totalValue = asset.quantity * asset.unitPrice;
                  return (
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
                        <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 mt-0.5">
                          <span className={`w-2 h-2 rounded-xs shrink-0 ${CATEGORY_DOT_CLASSES[asset.category]}`} />
                          <span>{CATEGORY_LABELS[asset.category]}</span>
                          <span aria-hidden="true">·</span>
                          <span>{SOURCE_LABELS[asset.source]}</span>
                          {asset.brandOrMaterial && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="truncate max-w-[200px]">
                                {asset.brandOrMaterial}
                              </span>
                            </>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-3 align-top whitespace-nowrap">
                        <p className={`text-xs font-mono font-semibold inline-flex items-center gap-1.5 ${kitchenTheme.codeText}`}>
                          <span className={`w-2 h-2 rounded-xs shrink-0 ${kitchenTheme.dotBg}`} />
                          {kitchen?.code || asset.kitchenId}
                        </p>
                        <p className="text-[11px] text-slate-500 truncate max-w-[140px]">
                          {kitchen?.name.replace(/^Dapur\s+(?:[A-Z]+\s+)?\d+\s*-\s*/i, '') || '-'}
                        </p>
                      </td>
                      <td className="py-3 px-3 text-right align-top whitespace-nowrap">
                        <span className="font-mono tabular-nums text-xs font-medium text-slate-900">
                          {formatNumber(asset.quantity)}
                        </span>
                        <span className="text-xs text-slate-500 ml-1">
                          {asset.unit}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right align-top whitespace-nowrap">
                        <p className="font-mono tabular-nums text-xs font-medium text-slate-900">
                          {formatRupiah(totalValue)}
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
                            title="Pindahkan ke dapur lain"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-teal-700 hover:bg-teal-50 rounded-md transition-colors cursor-pointer"
                          >
                            <ArrowLeftRight className="w-3.5 h-3.5" />
                            Pindah
                          </button>
                          <button
                            type="button"
                            onClick={() => onEditAsset(asset)}
                            title="Edit aset"
                            className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                            aria-label={`Edit ${asset.name}`}
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteAsset(asset)}
                            title="Hapus aset"
                            className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                            aria-label={`Hapus ${asset.name}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
