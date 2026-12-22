import { useMemo, useState } from 'react';
import { FileSpreadsheet, FileText, Calendar, Boxes, Wallet, ArrowLeftRight } from 'lucide-react';
import type { Asset, AssetCategory, Kitchen, TransferRecord } from '../types';
import {
  CATEGORY_DOT_CLASSES,
  CATEGORY_LABELS,
  CONDITION_LABELS,
  CONDITION_TEXT_COLORS,
  getKitchenTheme,
} from '../types';
import {
  formatDateShortID,
  formatMonthYearID,
  formatNumber,
  formatRupiah,
  getCurrentMonthYear,
} from '../lib/format';
import { exportToExcel, exportToPDF } from '../lib/exportUtils';

interface ReportsViewProps {
  kitchens: Kitchen[];
  assets: Asset[];
  transfers: TransferRecord[];
  selectedPeriod: string;
  periodAssetMode: 'cumulative' | 'exact';
  onChangePeriod: (period: string) => void;
  onChangeAssetMode: (mode: 'cumulative' | 'exact') => void;
  onExportDone: (message: string) => void;
}

const ALL_CATEGORIES: AssetCategory[] = [
  'sarpras_dibeli',
  'sarpras_dibuat',
  'alat_masak',
  'perlengkapan',
];

export function ReportsView({
  kitchens,
  assets,
  transfers,
  selectedPeriod,
  periodAssetMode,
  onChangePeriod,
  onChangeAssetMode,
  onExportDone,
}: ReportsViewProps) {
  const periodMode: 'all' | 'month' = selectedPeriod === 'all' ? 'all' : 'month';
  const selectedMonth = selectedPeriod === 'all' ? getCurrentMonthYear() : selectedPeriod;
  const setPeriodMode = (mode: 'all' | 'month') => {
    if (mode === 'all') {
      onChangePeriod('all');
    } else if (selectedPeriod === 'all') {
      onChangePeriod(getCurrentMonthYear());
    }
  };
  const setSelectedMonth = (ym: string) => {
    if (ym) onChangePeriod(ym);
  };
  const [kitchenScope, setKitchenScope] = useState('all');
  const [selectedCategories, setSelectedCategories] =
    useState<AssetCategory[]>(ALL_CATEGORIES);
  const [preparedBy, setPreparedBy] = useState('');

  const toggleCategory = (cat: AssetCategory) => {
    setSelectedCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat],
    );
  };

  const scopedKitchens = useMemo(
    () =>
      kitchenScope === 'all'
        ? kitchens
        : kitchens.filter((k) => k.id === kitchenScope),
    [kitchens, kitchenScope],
  );

  const reportAssets = useMemo(() => {
    return assets.filter((a) => {
      if (kitchenScope !== 'all' && a.kitchenId !== kitchenScope) return false;
      if (!selectedCategories.includes(a.category)) return false;
      if (periodMode === 'month') {
        const ym = a.acquisitionDate.slice(0, 7);
        if (periodAssetMode === 'cumulative' ? ym > selectedMonth : ym !== selectedMonth) {
          return false;
        }
      }
      return true;
    });
  }, [assets, kitchenScope, selectedCategories, periodMode, selectedMonth, periodAssetMode]);

  const reportTransfers = useMemo(() => {
    return transfers.filter((t) => {
      if (
        kitchenScope !== 'all' &&
        t.fromKitchenId !== kitchenScope &&
        t.toKitchenId !== kitchenScope
      ) {
        return false;
      }
      if (!selectedCategories.includes(t.category)) return false;
      if (periodMode === 'month' && !t.transferDate.startsWith(selectedMonth)) {
        return false;
      }
      return true;
    });
  }, [transfers, kitchenScope, selectedCategories, periodMode, selectedMonth]);

  const stats = useMemo(() => {
    const totalValue = reportAssets.reduce((s, a) => s + a.quantity * a.unitPrice, 0);
    const totalUnits = reportAssets.reduce((s, a) => s + a.quantity, 0);
    return {
      totalItems: reportAssets.length,
      totalUnits,
      totalValue,
      totalTransfers: reportTransfers.length,
    };
  }, [reportAssets, reportTransfers]);

  const periodValue = periodMode === 'month' ? selectedMonth : 'all';
  const scopeName =
    kitchenScope === 'all'
      ? `Semua ${kitchens.length} Dapur`
      : kitchens.find((k) => k.id === kitchenScope)?.name || kitchenScope;

  const handleExcel = () => {
    exportToExcel({
      kitchens: scopedKitchens,
      assets: reportAssets,
      transfers: reportTransfers,
      periodLabel: periodValue,
      kitchenScopeName: scopeName,
      preparedBy: preparedBy.trim() || undefined,
    });
    onExportDone(`Laporan Excel (${formatMonthYearID(periodValue)}) berhasil diunduh.`);
  };

  const handlePDF = () => {
    exportToPDF({
      kitchens: scopedKitchens,
      assets: reportAssets,
      transfers: reportTransfers,
      periodLabel: periodValue,
      kitchenScopeName: scopeName,
      preparedBy: preparedBy.trim() || undefined,
    });
    onExportDone(`Laporan PDF (${formatMonthYearID(periodValue)}) berhasil diunduh.`);
  };

  const disableExport = selectedCategories.length === 0 || reportAssets.length === 0;

  return (
    <div className="space-y-6">
      {/* Configuration Panel */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-2xs">
        <div className="h-1 w-full bg-gradient-to-r from-teal-500 via-sky-500 to-indigo-500" />
        <div className="p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Konfigurasi Laporan Bulanan
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Ekspor rekapitulasi 6 dapur, rincian inventaris, dan riwayat mutasi ke format Excel (.xlsx) atau PDF siap cetak.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleExcel}
              disabled={disableExport}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg hover:bg-emerald-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45"
            >
              <FileSpreadsheet className="w-4 h-4" />
              Unduh Excel (.xlsx)
            </button>
            <button
              type="button"
              onClick={handlePDF}
              disabled={disableExport}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45"
            >
              <FileText className="w-4 h-4" />
              Unduh PDF (.pdf)
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Mode Periode
            </label>
            <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setPeriodMode('month')}
                className={`py-1.5 text-xs font-medium rounded-md cursor-pointer transition-colors ${
                  periodMode === 'month'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600'
                }`}
              >
                Per Bulan
              </button>
              <button
                type="button"
                onClick={() => setPeriodMode('all')}
                className={`py-1.5 text-xs font-medium rounded-md cursor-pointer transition-colors ${
                  periodMode === 'all'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600'
                }`}
              >
                Semua
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Bulan & Tahun Laporan
            </label>
            <input
              type="month"
              disabled={periodMode === 'all'}
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600 disabled:bg-slate-50 disabled:text-slate-400"
            />
            {periodMode === 'month' && (
              <button
                type="button"
                onClick={() =>
                  onChangeAssetMode(periodAssetMode === 'cumulative' ? 'exact' : 'cumulative')
                }
                className="mt-1 text-[11px] font-medium text-teal-700 hover:text-teal-800 cursor-pointer"
              >
                {periodAssetMode === 'cumulative'
                  ? 'Mode: Kumulatif s.d. akhir bulan (ubah)'
                  : 'Mode: Khusus bulan ini (ubah)'}
              </button>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Cakupan Dapur
            </label>
            <select
              value={kitchenScope}
              onChange={(e) => setKitchenScope(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
            >
              <option value="all">Semua 6 Dapur</option>
              {kitchens.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.code} — {k.name.replace(/^Dapur\s+(?:[A-Z]+\s+)?\d+\s*-\s*/i, '')}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Nama Penyusun (PDF)
            </label>
            <input
              type="text"
              value={preparedBy}
              onChange={(e) => setPreparedBy(e.target.value)}
              placeholder="Pengelola Inventaris Aset"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-2">
            Kategori yang Disertakan
          </label>
          <div className="flex flex-wrap gap-2">
            {ALL_CATEGORIES.map((cat) => {
              const checked = selectedCategories.includes(cat);
              return (
                <label
                  key={cat}
                  className={`inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-lg border cursor-pointer transition-colors ${
                    checked
                      ? 'bg-teal-50 border-teal-600 text-teal-800'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleCategory(cat)}
                    className="accent-teal-600"
                  />
                  <span className={`w-2 h-2 rounded-xs shrink-0 ${CATEGORY_DOT_CLASSES[cat]}`} />
                  {CATEGORY_LABELS[cat]}
                </label>
              );
            })}
          </div>
        </div>
        </div>
      </section>

      {/* Colored Preview KPI Boxes */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-teal-50/90 border border-teal-200 rounded-xl overflow-hidden shadow-2xs flex flex-col">
          <div className="h-1 w-full bg-teal-500" />
          <div className="p-5 flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-teal-800">Periode Laporan</p>
              <p className="text-base font-bold text-teal-950 mt-1">
                {formatMonthYearID(periodValue)}
              </p>
            </div>
            <span className="w-8 h-8 rounded-lg bg-teal-100 border border-teal-200 text-teal-700 flex items-center justify-center shrink-0">
              <Calendar className="w-4 h-4" />
            </span>
          </div>
        </div>

        <div className="bg-sky-50/90 border border-sky-200 rounded-xl overflow-hidden shadow-2xs flex flex-col">
          <div className="h-1 w-full bg-sky-500" />
          <div className="p-5 flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-sky-800">Total Aset Termasuk</p>
              <p className="text-base font-bold font-mono tabular-nums text-sky-950 mt-1">
                {formatNumber(stats.totalItems)} jenis · {formatNumber(stats.totalUnits)} unit
              </p>
            </div>
            <span className="w-8 h-8 rounded-lg bg-sky-100 border border-sky-200 text-sky-700 flex items-center justify-center shrink-0">
              <Boxes className="w-4 h-4" />
            </span>
          </div>
        </div>

        <div className="bg-indigo-50/90 border border-indigo-200 rounded-xl overflow-hidden shadow-2xs flex flex-col">
          <div className="h-1 w-full bg-indigo-500" />
          <div className="p-5 flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-indigo-800">Total Nilai Inventaris</p>
              <p className="text-base font-bold font-mono tabular-nums text-indigo-950 mt-1">
                {formatRupiah(stats.totalValue)}
              </p>
            </div>
            <span className="w-8 h-8 rounded-lg bg-indigo-100 border border-indigo-200 text-indigo-700 flex items-center justify-center shrink-0">
              <Wallet className="w-4 h-4" />
            </span>
          </div>
        </div>

        <div className="bg-amber-50/90 border border-amber-200 rounded-xl overflow-hidden shadow-2xs flex flex-col">
          <div className="h-1 w-full bg-amber-500" />
          <div className="p-5 flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-amber-900">Mutasi Tercatat</p>
              <p className="text-base font-bold font-mono tabular-nums text-amber-950 mt-1">
                {formatNumber(stats.totalTransfers)} transaksi
              </p>
            </div>
            <span className="w-8 h-8 rounded-lg bg-amber-100 border border-amber-200 text-amber-800 flex items-center justify-center shrink-0">
              <ArrowLeftRight className="w-4 h-4" />
            </span>
          </div>
        </div>
      </div>

      {/* Live Preview Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-2xs">
        <div className="px-5 py-4 border-b border-slate-200 bg-gradient-to-r from-sky-50/70 via-slate-50/50 to-white">
          <h3 className="text-sm font-semibold text-slate-900">
            Pratinjau Data yang Akan Diekspor ({reportAssets.length} baris)
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            {periodMode === 'month'
              ? periodAssetMode === 'cumulative'
                ? `Posisi aset kumulatif sampai akhir ${formatMonthYearID(selectedMonth)} & mutasi selama bulan tersebut.`
                : `Aset yang diperoleh dan mutasi yang terjadi khusus pada ${formatMonthYearID(selectedMonth)}.`
              : 'Seluruh data aset dan riwayat mutasi tanpa filter bulan.'}
          </p>
        </div>
        <div className="overflow-x-auto max-h-96 overflow-y-auto">
          <table className="w-full text-left border-collapse">
            <thead className="sticky top-0 bg-slate-100 border-b border-slate-200 text-xs font-semibold text-slate-700">
              <tr>
                <th className="py-2.5 px-4">Kode</th>
                <th className="py-2.5 px-3">Nama Aset</th>
                <th className="py-2.5 px-3">Kategori</th>
                <th className="py-2.5 px-3">Dapur</th>
                <th className="py-2.5 px-3 text-right">Qty</th>
                <th className="py-2.5 px-3 text-right">Total Nilai</th>
                <th className="py-2.5 px-3">Kondisi</th>
                <th className="py-2.5 px-4">Tgl Perolehan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {reportAssets.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-400">
                    Tidak ada data aset sesuai filter laporan yang dipilih.
                  </td>
                </tr>
              ) : (
                reportAssets.map((a) => {
                  const k = kitchens.find((item) => item.id === a.kitchenId);
                  const kTheme = getKitchenTheme(k?.code || a.kitchenId);
                  return (
                    <tr key={a.id} className="even:bg-slate-50/45 hover:bg-teal-50/40 transition-colors">
                      <td className="py-2.5 px-4 font-mono text-slate-600 whitespace-nowrap">
                        {a.code}
                      </td>
                      <td className="py-2.5 px-3 font-medium text-slate-900">
                        {a.name}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5">
                          <span className={`w-2 h-2 rounded-xs shrink-0 ${CATEGORY_DOT_CLASSES[a.category]}`} />
                          {CATEGORY_LABELS[a.category]}
                        </span>
                      </td>
                      <td className={`py-2.5 px-3 font-mono font-semibold whitespace-nowrap ${kTheme.codeText}`}>
                        {k?.code || a.kitchenId}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                        {formatNumber(a.quantity)} {a.unit}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums font-medium text-slate-900 whitespace-nowrap">
                        {formatRupiah(a.quantity * a.unitPrice)}
                      </td>
                      <td className={`py-2.5 px-3 whitespace-nowrap font-medium ${CONDITION_TEXT_COLORS[a.condition]}`}>
                        {CONDITION_LABELS[a.condition]}
                      </td>
                      <td className="py-2.5 px-4 tabular-nums text-slate-600 whitespace-nowrap">
                        {formatDateShortID(a.acquisitionDate)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
