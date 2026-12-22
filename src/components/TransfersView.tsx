import { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  ArrowRight,
  ArrowUpDown,
  Eye,
  FileDown,
  FileSpreadsheet,
  FileText,
  RotateCcw,
  Search,
  X,
  Boxes,
  Layers,
  Wallet,
} from 'lucide-react';
import type { AssetCategory, Kitchen, TransferRecord, TransferType } from '../types';
import { CATEGORY_DOT_CLASSES, CATEGORY_LABELS, getKitchenTheme } from '../types';
import {
  formatDateID,
  formatDateShortID,
  formatMonthYearID,
  formatNumber,
  formatRupiah,
  formatRupiahCompact,
} from '../lib/format';
import {
  exportSingleTransferPDF,
  exportTransfersAuditExcel,
  exportTransfersAuditPDF,
} from '../lib/exportUtils';

type SortField = 'transferDate' | 'fromKitchen' | 'toKitchen' | 'quantity' | 'value';

interface TransfersViewProps {
  kitchens: Kitchen[];
  transfers: TransferRecord[];
  selectedPeriod: string;
  onChangePeriod: (period: string) => void;
  onOpenNewTransfer: () => void;
  onExportDone?: (message: string) => void;
}

function formatServerTime(ts: TransferRecord['createdAt']): string {
  if (!ts) return 'Tercatat di Firestore';
  try {
    const date = typeof ts.toDate === 'function' ? ts.toDate() : null;
    if (!date) return 'Tercatat di Firestore';
    return date.toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return 'Tercatat di Firestore';
  }
}

export function TransfersView({
  kitchens,
  transfers,
  selectedPeriod,
  onChangePeriod,
  onOpenNewTransfer,
  onExportDone,
}: TransfersViewProps) {
  const [subView, setSubView] = useState<'log' | 'recap'>('log');
  const [search, setSearch] = useState('');
  const [fromFilter, setFromFilter] = useState('all');
  const [toFilter, setToFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | AssetCategory>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | TransferType>('all');
  const monthFilter = selectedPeriod;
  const setMonthFilter = onChangePeriod;
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortField, setSortField] = useState<SortField>('transferDate');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [detailItem, setDetailItem] = useState<TransferRecord | null>(null);

  const kitchenMap = useMemo(() => {
    const map = new Map<string, Kitchen>();
    kitchens.forEach((k) => map.set(k.id, k));
    return map;
  }, [kitchens]);

  const availableMonths = useMemo(() => {
    const set = new Set<string>();
    transfers.forEach((t) => {
      if (t.transferDate && t.transferDate.length >= 7) {
        set.add(t.transferDate.slice(0, 7));
      }
    });
    return Array.from(set).sort().reverse();
  }, [transfers]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = transfers.filter((t) => {
      if (fromFilter !== 'all' && t.fromKitchenId !== fromFilter) return false;
      if (toFilter !== 'all' && t.toKitchenId !== toFilter) return false;
      if (categoryFilter !== 'all' && t.category !== categoryFilter) return false;
      if (typeFilter !== 'all' && t.transferType !== typeFilter) return false;
      if (monthFilter !== 'all' && !t.transferDate.startsWith(monthFilter)) return false;
      if (dateFrom && t.transferDate < dateFrom) return false;
      if (dateTo && t.transferDate > dateTo) return false;
      if (q) {
        const fromName = kitchenMap.get(t.fromKitchenId)?.name.toLowerCase() ?? '';
        const toName = kitchenMap.get(t.toKitchenId)?.name.toLowerCase() ?? '';
        const match =
          t.id.toLowerCase().includes(q) ||
          t.assetCode.toLowerCase().includes(q) ||
          t.assetName.toLowerCase().includes(q) ||
          t.handledBy.toLowerCase().includes(q) ||
          t.reason.toLowerCase().includes(q) ||
          fromName.includes(q) ||
          toName.includes(q);
        if (!match) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      let cmp = 0;
      if (sortField === 'transferDate') {
        cmp = a.transferDate.localeCompare(b.transferDate);
      } else if (sortField === 'fromKitchen') {
        const aCode = kitchenMap.get(a.fromKitchenId)?.code ?? a.fromKitchenId;
        const bCode = kitchenMap.get(b.fromKitchenId)?.code ?? b.fromKitchenId;
        cmp = aCode.localeCompare(bCode);
      } else if (sortField === 'toKitchen') {
        const aCode = kitchenMap.get(a.toKitchenId)?.code ?? a.toKitchenId;
        const bCode = kitchenMap.get(b.toKitchenId)?.code ?? b.toKitchenId;
        cmp = aCode.localeCompare(bCode);
      } else if (sortField === 'quantity') {
        cmp = a.quantity - b.quantity;
      } else if (sortField === 'value') {
        cmp = a.quantity * a.unitPrice - b.quantity * b.unitPrice;
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });

    return list;
  }, [
    transfers,
    search,
    fromFilter,
    toFilter,
    categoryFilter,
    typeFilter,
    monthFilter,
    dateFrom,
    dateTo,
    sortField,
    sortDir,
    kitchenMap,
  ]);

  const stats = useMemo(() => {
    const totalQty = filtered.reduce((sum, t) => sum + t.quantity, 0);
    const totalValue = filtered.reduce((sum, t) => sum + t.quantity * t.unitPrice, 0);
    const fullCount = filtered.filter((t) => t.transferType === 'penuh').length;
    const splitCount = filtered.length - fullCount;
    return {
      count: filtered.length,
      totalQty,
      totalValue,
      fullCount,
      splitCount,
    };
  }, [filtered]);

  const kitchenRecap = useMemo(() => {
    return kitchens.map((k) => {
      const outList = filtered.filter((t) => t.fromKitchenId === k.id);
      const inList = filtered.filter((t) => t.toKitchenId === k.id);
      const outQty = outList.reduce((s, t) => s + t.quantity, 0);
      const inQty = inList.reduce((s, t) => s + t.quantity, 0);
      const outValue = outList.reduce((s, t) => s + t.quantity * t.unitPrice, 0);
      const inValue = inList.reduce((s, t) => s + t.quantity * t.unitPrice, 0);
      return {
        kitchen: k,
        outCount: outList.length,
        outQty,
        outValue,
        inCount: inList.length,
        inQty,
        inValue,
        netValue: inValue - outValue,
      };
    });
  }, [kitchens, filtered]);

  const hasFilter =
    search !== '' ||
    fromFilter !== 'all' ||
    toFilter !== 'all' ||
    categoryFilter !== 'all' ||
    typeFilter !== 'all' ||
    monthFilter !== 'all' ||
    dateFrom !== '' ||
    dateTo !== '';

  const resetFilters = () => {
    setSearch('');
    setFromFilter('all');
    setToFilter('all');
    setCategoryFilter('all');
    setTypeFilter('all');
    setMonthFilter('all');
    setDateFrom('');
    setDateTo('');
  };

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir(field === 'fromKitchen' || field === 'toKitchen' ? 'asc' : 'desc');
    }
  };

  const buildFilterLabel = (): string => {
    const parts: string[] = [];
    if (monthFilter !== 'all') parts.push(formatMonthYearID(monthFilter));
    else if (dateFrom || dateTo) parts.push(`${dateFrom || 'Awal'} s.d. ${dateTo || 'Sekarang'}`);
    else parts.push('Semua Periode');
    if (fromFilter !== 'all') parts.push(`Asal: ${kitchenMap.get(fromFilter)?.code || fromFilter}`);
    if (toFilter !== 'all') parts.push(`Tujuan: ${kitchenMap.get(toFilter)?.code || toFilter}`);
    if (categoryFilter !== 'all') parts.push(CATEGORY_LABELS[categoryFilter]);
    if (typeFilter !== 'all') parts.push(typeFilter === 'penuh' ? 'Pindah Penuh' : 'Sebagian');
    return parts.join(' · ');
  };

  const handleExportExcel = () => {
    exportTransfersAuditExcel(filtered, kitchens, buildFilterLabel());
    onExportDone?.(`Log audit mutasi (${filtered.length} catatan) diekspor ke Excel.`);
  };

  const handleExportPDF = () => {
    exportTransfersAuditPDF(filtered, kitchens, buildFilterLabel());
    onExportDone?.(`Log audit mutasi (${filtered.length} catatan) diekspor ke PDF.`);
  };

  return (
    <div className="space-y-5">
      {/* Top Action Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="inline-flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-lg shadow-2xs"
          role="tablist"
          aria-label="Tampilan log mutasi"
        >
          <button
            type="button"
            onClick={() => setSubView('log')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              subView === 'log'
                ? 'bg-teal-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            Log Transaksi ({filtered.length})
          </button>
          <button
            type="button"
            onClick={() => setSubView('recap')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              subView === 'recap'
                ? 'bg-teal-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            Rekap Arus 6 Dapur
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExportExcel}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg hover:bg-emerald-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Ekspor Excel
          </button>
          <button
            type="button"
            onClick={handleExportPDF}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45"
          >
            <FileText className="w-3.5 h-3.5" />
            Ekspor PDF
          </button>
          <button
            type="button"
            onClick={onOpenNewTransfer}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-teal-600 rounded-lg hover:bg-teal-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeftRight className="w-3.5 h-3.5" />
            Pindahkan Aset
          </button>
        </div>
      </div>

      {/* Audit Colored KPI Boxes */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-teal-50/90 border border-teal-200 rounded-xl overflow-hidden shadow-2xs flex flex-col">
          <div className="h-1 w-full bg-teal-500" />
          <div className="p-4 sm:p-5 flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-teal-800">Transaksi Tercatat</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-teal-950 mt-1">
                {formatNumber(stats.count)}
              </p>
              <p className="text-xs text-teal-700/90 mt-0.5">Catatan audit permanen</p>
            </div>
            <span className="w-8 h-8 rounded-lg bg-teal-100 border border-teal-200 text-teal-700 flex items-center justify-center shrink-0">
              <ArrowLeftRight className="w-4 h-4" />
            </span>
          </div>
        </div>

        <div className="bg-sky-50/90 border border-sky-200 rounded-xl overflow-hidden shadow-2xs flex flex-col">
          <div className="h-1 w-full bg-sky-500" />
          <div className="p-4 sm:p-5 flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-sky-800">Total Unit Dipindah</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-sky-950 mt-1">
                {formatNumber(stats.totalQty)}
              </p>
              <p className="text-xs text-sky-700/90 mt-0.5">Akumulasi lintas kategori</p>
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
              <p className="text-xs font-semibold text-indigo-800">Nilai Aset Bermutasi</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-indigo-950 mt-1">
                {formatRupiahCompact(stats.totalValue)}
              </p>
              <p className="text-xs text-indigo-700/90 font-mono tabular-nums mt-0.5 truncate">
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
          <div className="p-4 sm:p-5 flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-amber-900">Tipe Pemindahan</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-amber-950 mt-1">
                {stats.fullCount}
                <span className="text-amber-300 font-light mx-2">/</span>
                {stats.splitCount}
              </p>
              <p className="text-xs text-amber-800/90 mt-0.5">Penuh · Sebagian (split)</p>
            </div>
            <span className="w-8 h-8 rounded-lg bg-amber-100 border border-amber-200 text-amber-800 flex items-center justify-center shrink-0">
              <Layers className="w-4 h-4" />
            </span>
          </div>
        </div>
      </div>

      {/* Audit Filter Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-4 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari no. ref, kode/nama aset, petugas, keterangan..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-teal-600"
            />
          </div>
          <div className="md:col-span-2">
            <select
              value={fromFilter}
              onChange={(e) => setFromFilter(e.target.value)}
              aria-label="Filter dapur asal"
              className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-teal-600"
            >
              <option value="all">Semua Asal</option>
              {kitchens.map((k) => (
                <option key={k.id} value={k.id}>
                  Asal: {k.code}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-2">
            <select
              value={toFilter}
              onChange={(e) => setToFilter(e.target.value)}
              aria-label="Filter dapur tujuan"
              className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-teal-600"
            >
              <option value="all">Semua Tujuan</option>
              {kitchens.map((k) => (
                <option key={k.id} value={k.id}>
                  Tujuan: {k.code}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-2">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as 'all' | AssetCategory)}
              aria-label="Filter jenis aset"
              className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-teal-600"
            >
              <option value="all">Semua Jenis Aset</option>
              {(Object.keys(CATEGORY_LABELS) as AssetCategory[]).map((cat) => (
                <option key={cat} value={cat}>
                  {CATEGORY_LABELS[cat]}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-2">
            <select
              value={monthFilter}
              onChange={(e) => {
                setMonthFilter(e.target.value);
                if (e.target.value !== 'all') {
                  setDateFrom('');
                  setDateTo('');
                }
              }}
              aria-label="Filter bulan mutasi"
              className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-teal-600"
            >
              <option value="all">Semua Bulan</option>
              {availableMonths.map((ym) => (
                <option key={ym} value={ym}>
                  {formatMonthYearID(ym)}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex items-center gap-1 p-0.5 bg-slate-100 rounded-md">
              {(['all', 'penuh', 'sebagian'] as const).map((tp) => (
                <button
                  key={tp}
                  type="button"
                  onClick={() => setTypeFilter(tp)}
                  className={`px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer ${
                    typeFilter === tp
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tp === 'all' ? 'Semua Tipe' : tp === 'penuh' ? 'Penuh' : 'Sebagian'}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 text-xs text-slate-500">
              <span>Rentang:</span>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => {
                  setDateFrom(e.target.value);
                  if (e.target.value) setMonthFilter('all');
                }}
                aria-label="Tanggal mulai"
                className="px-2 py-1 text-xs font-mono bg-slate-50 border border-slate-200 rounded-md text-slate-800 focus:outline-none focus:border-teal-600"
              />
              <span>–</span>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => {
                  setDateTo(e.target.value);
                  if (e.target.value) setMonthFilter('all');
                }}
                aria-label="Tanggal akhir"
                className="px-2 py-1 text-xs font-mono bg-slate-50 border border-slate-200 rounded-md text-slate-800 focus:outline-none focus:border-teal-600"
              />
            </div>
          </div>

          {hasFilter && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-800 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Filter
            </button>
          )}
        </div>
      </div>

      {/* Main Content: Log Table OR Kitchen Flow Recap */}
      {subView === 'log' ? (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-2xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-100/90 text-xs font-semibold text-slate-700">
                  <th className="py-3 px-4 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleSort('transferDate')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                    >
                      Tanggal & No. Ref
                      <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-3 px-3 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleSort('fromKitchen')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                    >
                      Asal Dapur
                      <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-3 px-3 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleSort('toKitchen')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                    >
                      Tujuan Dapur
                      <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-3 px-3 whitespace-nowrap">Jenis & Nama Aset</th>
                  <th className="py-3 px-3 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleSort('quantity')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                    >
                      Jumlah
                      <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-3 px-3 whitespace-nowrap">Keterangan Mutasi</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 px-4 text-center">
                      <p className="text-sm font-medium text-slate-700">
                        Tidak ada catatan pemindahan aset yang sesuai.
                      </p>
                      <p className="text-xs text-slate-500 mt-1 mb-4">
                        Ubah filter audit atau buat pemindahan aset baru antar 6 Dapur.
                      </p>
                      <button
                        type="button"
                        onClick={onOpenNewTransfer}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-teal-600 rounded-lg hover:bg-teal-700 cursor-pointer"
                      >
                        <ArrowLeftRight className="w-3.5 h-3.5" />
                        Buat Mutasi Baru
                      </button>
                    </td>
                  </tr>
                ) : (
                  filtered.map((t) => {
                    const fromK = kitchenMap.get(t.fromKitchenId);
                    const toK = kitchenMap.get(t.toKitchenId);
                    const fromTheme = getKitchenTheme(fromK?.code || t.fromKitchenId);
                    const toTheme = getKitchenTheme(toK?.code || t.toKitchenId);
                    return (
                      <tr
                        key={t.id}
                        className="even:bg-slate-50/45 hover:bg-teal-50/45 transition-colors"
                      >
                        <td className="py-3 px-4 align-top whitespace-nowrap">
                          <p className="text-xs font-medium text-slate-900 tabular-nums">
                            {formatDateShortID(t.transferDate)}
                          </p>
                          <p className="text-[11px] font-mono text-slate-400 mt-0.5">
                            {t.id.slice(0, 14).toUpperCase()}
                          </p>
                        </td>
                        <td className="py-3 px-3 align-top whitespace-nowrap">
                          <p className={`text-xs font-mono font-semibold inline-flex items-center gap-1.5 ${fromTheme.codeText}`}>
                            <span className={`w-2 h-2 rounded-xs shrink-0 ${fromTheme.dotBg}`} />
                            {fromK?.code || t.fromKitchenId}
                          </p>
                          <p className="text-[11px] text-slate-500 truncate max-w-[130px]">
                            {fromK?.name.replace(/^Dapur\s+(?:[A-Z]+\s+)?\d+\s*-\s*/i, '') || '-'}
                          </p>
                        </td>
                        <td className="py-3 px-3 align-top whitespace-nowrap">
                          <p className={`text-xs font-mono font-semibold inline-flex items-center gap-1 ${toTheme.codeText}`}>
                            <ArrowRight className="w-3 h-3 text-slate-400 shrink-0" />
                            <span className={`w-2 h-2 rounded-xs shrink-0 ${toTheme.dotBg}`} />
                            {toK?.code || t.toKitchenId}
                          </p>
                          <p className="text-[11px] text-slate-500 truncate max-w-[130px]">
                            {toK?.name.replace(/^Dapur\s+(?:[A-Z]+\s+)?\d+\s*-\s*/i, '') || '-'}
                          </p>
                        </td>
                        <td className="py-3 px-3 align-top min-w-[200px]">
                          <p className="font-medium text-slate-900 text-xs leading-snug">
                            {t.assetName}
                          </p>
                          <p className="text-[11px] text-slate-500 mt-0.5 flex flex-wrap items-center gap-1.5">
                            <span className={`w-2 h-2 rounded-xs shrink-0 ${CATEGORY_DOT_CLASSES[t.category]}`} />
                            <span>{CATEGORY_LABELS[t.category]}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono">{t.assetCode}</span>
                            <span aria-hidden="true">·</span>
                            <span className={t.transferType === 'penuh' ? 'text-teal-700 font-medium' : 'text-amber-700 font-medium'}>
                              {t.transferType === 'penuh' ? 'Penuh' : 'Sebagian'}
                            </span>
                          </p>
                        </td>
                        <td className="py-3 px-3 text-right align-top whitespace-nowrap">
                          <p className="font-mono tabular-nums text-xs font-semibold text-slate-900">
                            {formatNumber(t.quantity)} {t.unit}
                          </p>
                          <p className="font-mono tabular-nums text-[11px] text-slate-400">
                            {formatRupiah(t.quantity * t.unitPrice)}
                          </p>
                        </td>
                        <td className="py-3 px-3 align-top max-w-[250px]">
                          <p className="text-xs text-slate-800 leading-snug">
                            {t.reason || 'Tanpa keterangan tambahan'}
                          </p>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            Petugas: {t.handledBy || '-'}
                          </p>
                        </td>
                        <td className="py-3 px-4 text-right align-top whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setDetailItem(t)}
                              className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                              title="Lihat detail audit"
                              aria-label={`Detail audit ${t.assetName}`}
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => exportSingleTransferPDF(t, kitchens)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors cursor-pointer"
                            >
                              <FileDown className="w-3.5 h-3.5" />
                              BA PDF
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
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-2xs">
          <div className="px-5 py-4 border-b border-slate-200 bg-gradient-to-r from-indigo-50/70 via-slate-50/50 to-white">
            <h2 className="text-sm font-semibold text-slate-900">
              Rekapitulasi Arus Mutasi per Dapur
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Ringkasan aset keluar dan masuk berdasarkan filter aktif ({buildFilterLabel()})
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold text-slate-700">
                  <th className="py-3 px-5 bg-slate-100/90">Dapur</th>
                  <th className="py-3 px-3 text-right bg-rose-50/80 text-rose-900">Keluar (Trx)</th>
                  <th className="py-3 px-3 text-right bg-rose-50/80 text-rose-900">Unit Keluar</th>
                  <th className="py-3 px-3 text-right bg-rose-50/80 text-rose-900">Nilai Keluar</th>
                  <th className="py-3 px-3 text-right bg-emerald-50/80 text-emerald-900">Masuk (Trx)</th>
                  <th className="py-3 px-3 text-right bg-emerald-50/80 text-emerald-900">Unit Masuk</th>
                  <th className="py-3 px-3 text-right bg-emerald-50/80 text-emerald-900">Nilai Masuk</th>
                  <th className="py-3 px-5 text-right bg-indigo-50/80 text-indigo-900">Selisih Nilai</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {kitchenRecap.map((r, idx) => {
                  const theme = getKitchenTheme(r.kitchen.code || r.kitchen.id, idx);
                  return (
                    <tr key={r.kitchen.id} className="even:bg-slate-50/45 hover:bg-teal-50/40 transition-colors">
                      <td className="py-3 px-5">
                        <p className="font-semibold text-slate-900 flex items-center gap-2">
                          <span className={`w-2 h-2 rounded-xs shrink-0 ${theme.dotBg}`} />
                          {r.kitchen.name}
                        </p>
                        <p className={`text-[11px] font-mono ${theme.codeText} pl-4`}>
                          {r.kitchen.code} · <span className="text-slate-500">PIC: {r.kitchen.picName}</span>
                        </p>
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-rose-800">
                        {formatNumber(r.outCount)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-rose-800">
                        {formatNumber(r.outQty)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-rose-800">
                        {formatRupiah(r.outValue)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-emerald-800">
                        {formatNumber(r.inCount)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-emerald-800">
                        {formatNumber(r.inQty)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-emerald-800">
                        {formatRupiah(r.inValue)}
                      </td>
                      <td
                        className={`py-3 px-5 text-right font-mono tabular-nums font-bold ${
                          r.netValue > 0
                            ? 'text-emerald-700'
                            : r.netValue < 0
                              ? 'text-rose-700'
                              : 'text-slate-500'
                        }`}
                      >
                        {r.netValue > 0 ? '+' : ''}
                        {formatRupiah(r.netValue)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Immutable Audit Detail Modal */}
      {detailItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/40 backdrop-blur-[1px]">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="audit-detail-title"
            className="w-full max-w-lg bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h2 id="audit-detail-title" className="text-base font-semibold text-slate-900">
                  Detail Audit Mutasi Aset
                </h2>
                <p className="text-xs font-mono text-slate-500 mt-0.5">
                  REF: {detailItem.id.toUpperCase()}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailItem(null)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md cursor-pointer"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-sm">
              <div className="flex items-center justify-between gap-4 bg-slate-50 border border-slate-200 rounded-lg p-3.5">
                <div className="min-w-0">
                  <p className="text-[11px] text-slate-500">Asal Dapur</p>
                  <p className="font-mono font-semibold text-slate-900">
                    {kitchenMap.get(detailItem.fromKitchenId)?.code || detailItem.fromKitchenId}
                  </p>
                  <p className="text-xs text-slate-600 truncate">
                    {kitchenMap.get(detailItem.fromKitchenId)?.name}
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-teal-600 shrink-0" />
                <div className="min-w-0 text-right">
                  <p className="text-[11px] text-slate-500">Tujuan Dapur</p>
                  <p className="font-mono font-semibold text-teal-700">
                    {kitchenMap.get(detailItem.toKitchenId)?.code || detailItem.toKitchenId}
                  </p>
                  <p className="text-xs text-slate-600 truncate">
                    {kitchenMap.get(detailItem.toKitchenId)?.name}
                  </p>
                </div>
              </div>

              <dl className="divide-y divide-slate-100 text-xs">
                <div className="py-2.5 flex justify-between gap-4">
                  <dt className="text-slate-500">Tanggal Pemindahan</dt>
                  <dd className="font-medium text-slate-900 tabular-nums">
                    {formatDateID(detailItem.transferDate)}
                  </dd>
                </div>
                <div className="py-2.5 flex justify-between gap-4">
                  <dt className="text-slate-500">Waktu Catat (Server)</dt>
                  <dd className="font-mono text-slate-700 tabular-nums">
                    {formatServerTime(detailItem.createdAt)}
                  </dd>
                </div>
                <div className="py-2.5 flex justify-between gap-4">
                  <dt className="text-slate-500">Nama & Kode Aset</dt>
                  <dd className="text-right font-medium text-slate-900">
                    {detailItem.assetName}
                    <span className="block font-mono text-[11px] text-slate-500 font-normal">
                      {detailItem.assetCode}
                    </span>
                  </dd>
                </div>
                <div className="py-2.5 flex justify-between gap-4">
                  <dt className="text-slate-500">Jenis Aset / Tipe</dt>
                  <dd className="text-slate-900">
                    {CATEGORY_LABELS[detailItem.category]} ·{' '}
                    {detailItem.transferType === 'penuh' ? 'Pindah Penuh' : 'Pindah Sebagian'}
                  </dd>
                </div>
                <div className="py-2.5 flex justify-between gap-4">
                  <dt className="text-slate-500">Jumlah Dipindahkan</dt>
                  <dd className="font-mono tabular-nums font-semibold text-slate-900">
                    {formatNumber(detailItem.quantity)} {detailItem.unit}
                  </dd>
                </div>
                <div className="py-2.5 flex justify-between gap-4">
                  <dt className="text-slate-500">Estimasi Nilai</dt>
                  <dd className="font-mono tabular-nums font-semibold text-slate-900">
                    {formatRupiah(detailItem.quantity * detailItem.unitPrice)}
                  </dd>
                </div>
                <div className="py-2.5 flex justify-between gap-4">
                  <dt className="text-slate-500">Petugas Pengelola</dt>
                  <dd className="text-slate-900 font-medium">
                    {detailItem.handledBy || '-'}
                  </dd>
                </div>
                <div className="py-2.5">
                  <dt className="text-slate-500 mb-1">Keterangan Mutasi</dt>
                  <dd className="text-slate-800 leading-relaxed bg-slate-50 border border-slate-100 rounded-lg p-3">
                    {detailItem.reason || 'Tidak ada keterangan tambahan.'}
                  </dd>
                </div>
              </dl>

              <p className="text-[11px] text-slate-400">
                Catatan ini bersifat permanen (tidak dapat diubah atau dihapus) untuk menjamin keakuratan audit dan pelaporan bulanan.
              </p>
            </div>

            <div className="px-6 py-3.5 border-t border-slate-200 flex items-center justify-end gap-2 bg-slate-50/50">
              <button
                type="button"
                onClick={() => setDetailItem(null)}
                className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                Tutup
              </button>
              <button
                type="button"
                onClick={() => exportSingleTransferPDF(detailItem, kitchens)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 cursor-pointer"
              >
                <FileDown className="w-3.5 h-3.5" />
                Unduh Berita Acara PDF
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
