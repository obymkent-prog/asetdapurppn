import { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { ArrowRight, ArrowLeftRight, Plus, Wallet, Boxes, Layers } from 'lucide-react';
import type { Asset, AssetCategory, Kitchen, TransferRecord } from '../types';
import {
  CATEGORY_COLORS,
  CATEGORY_DOT_CLASSES,
  CATEGORY_LABELS,
  CATEGORY_SHORT_LABELS,
  CONDITION_LABELS,
  getKitchenTheme,
} from '../types';
import {
  formatDateShortID,
  formatNumber,
  formatRupiah,
  formatRupiahCompact,
} from '../lib/format';

interface DashboardViewProps {
  kitchens: Kitchen[];
  assets: Asset[];
  transfers: TransferRecord[];
  onDrillToKitchen: (kitchenId: string) => void;
  onDrillToCategory: (category: AssetCategory) => void;
  onOpenAddAsset: () => void;
  onOpenTransfer: () => void;
  onNavigateTransfers: () => void;
}

const ALL_CATEGORIES: AssetCategory[] = [
  'sarpras_dibeli',
  'sarpras_dibuat',
  'alat_masak',
  'perlengkapan',
];

export function DashboardView({
  kitchens,
  assets,
  transfers,
  onDrillToKitchen,
  onDrillToCategory,
  onOpenAddAsset,
  onOpenTransfer,
  onNavigateTransfers,
}: DashboardViewProps) {
  const [selectedKitchenId, setSelectedKitchenId] = useState<string>('all');

  const scopedAssets = useMemo(() => {
    if (selectedKitchenId === 'all') return assets;
    return assets.filter((a) => a.kitchenId === selectedKitchenId);
  }, [assets, selectedKitchenId]);

  const metrics = useMemo(() => {
    const totalValue = scopedAssets.reduce((sum, a) => sum + a.quantity * a.unitPrice, 0);
    const totalUnits = scopedAssets.reduce((sum, a) => sum + a.quantity, 0);
    const boughtCount = scopedAssets.filter((a) => a.source === 'dibeli').length;
    const madeCount = scopedAssets.filter((a) => a.source === 'dibuat').length;

    const inTransfers =
      selectedKitchenId === 'all'
        ? transfers
        : transfers.filter((t) => t.toKitchenId === selectedKitchenId);
    const outTransfers =
      selectedKitchenId === 'all'
        ? transfers
        : transfers.filter((t) => t.fromKitchenId === selectedKitchenId);
    const mutationItems =
      selectedKitchenId === 'all'
        ? transfers.length
        : inTransfers.length + outTransfers.length;

    return {
      totalValue,
      totalItems: scopedAssets.length,
      totalUnits,
      boughtCount,
      madeCount,
      mutationItems,
      inCount: inTransfers.length,
      outCount: outTransfers.length,
    };
  }, [scopedAssets, transfers, selectedKitchenId]);

  const kitchenCardsData = useMemo(() => {
    return kitchens.map((k) => {
      const kAssets = assets.filter((a) => a.kitchenId === k.id);
      const val = (cat: AssetCategory) =>
        Math.round(
          kAssets
            .filter((a) => a.category === cat)
            .reduce((s, a) => s + a.quantity * a.unitPrice, 0) / 1_000_000,
        );
      const totalValue = kAssets.reduce((s, a) => s + a.quantity * a.unitPrice, 0);
      const categoryCounts = ALL_CATEGORIES.reduce(
        (acc, cat) => {
          acc[cat] = kAssets.filter((a) => a.category === cat).length;
          return acc;
        },
        {} as Record<AssetCategory, number>,
      );
      const categoryValues = ALL_CATEGORIES.reduce(
        (acc, cat) => {
          acc[cat] = kAssets
            .filter((a) => a.category === cat)
            .reduce((s, a) => s + a.quantity * a.unitPrice, 0);
          return acc;
        },
        {} as Record<AssetCategory, number>,
      );
      return {
        kitchen: k,
        id: k.id,
        name: k.code,
        fullName: k.name,
        sarpras_dibeli: val('sarpras_dibeli'),
        sarpras_dibuat: val('sarpras_dibuat'),
        alat_masak: val('alat_masak'),
        perlengkapan: val('perlengkapan'),
        totalValue,
        itemCount: kAssets.length,
        unitCount: kAssets.reduce((s, a) => s + a.quantity, 0),
        needAttention: kAssets.filter((a) => a.condition !== 'baik').length,
        categoryCounts,
        categoryValues,
        picName: k.picName,
        capacity: k.capacity,
      };
    });
  }, [kitchens, assets]);

  const categoryDistribution = useMemo(() => {
    return ALL_CATEGORIES.map((cat) => {
      const items = scopedAssets.filter((a) => a.category === cat);
      const value = items.reduce((s, a) => s + a.quantity * a.unitPrice, 0);
      return {
        key: cat,
        name: CATEGORY_LABELS[cat],
        value,
        count: items.length,
        color: CATEGORY_COLORS[cat],
      };
    }).filter((d) => d.value > 0 || d.count > 0);
  }, [scopedAssets]);

  const conditionSummary = useMemo(() => {
    return [
      {
        label: CONDITION_LABELS.baik,
        count: scopedAssets.filter((a) => a.condition === 'baik').length,
        colorClass: 'text-emerald-700',
        barClass: 'bg-emerald-600',
      },
      {
        label: CONDITION_LABELS.perlu_servis,
        count: scopedAssets.filter((a) => a.condition === 'perlu_servis').length,
        colorClass: 'text-amber-700',
        barClass: 'bg-amber-500',
      },
      {
        label: CONDITION_LABELS.rusak_ringan,
        count: scopedAssets.filter((a) => a.condition === 'rusak_ringan').length,
        colorClass: 'text-orange-700',
        barClass: 'bg-orange-500',
      },
      {
        label: CONDITION_LABELS.rusak_berat,
        count: scopedAssets.filter((a) => a.condition === 'rusak_berat').length,
        colorClass: 'text-red-700',
        barClass: 'bg-red-600',
      },
    ];
  }, [scopedAssets]);

  const recentTransfers = useMemo(() => {
    return [...transfers]
      .filter((t) =>
        selectedKitchenId === 'all'
          ? true
          : t.fromKitchenId === selectedKitchenId ||
            t.toKitchenId === selectedKitchenId,
      )
      .sort((a, b) => b.transferDate.localeCompare(a.transferDate))
      .slice(0, 6);
  }, [transfers, selectedKitchenId]);

  const getKitchenCode = (id: string) =>
    kitchens.find((k) => k.id === id)?.code ?? id;

  return (
    <div className="space-y-6">
      {/* Scope Filter Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="inline-flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-lg overflow-x-auto max-w-full shadow-2xs"
          role="tablist"
          aria-label="Filter ringkasan dapur"
        >
          <button
            type="button"
            onClick={() => setSelectedKitchenId('all')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              selectedKitchenId === 'all'
                ? 'bg-teal-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            Semua ({kitchens.length})
          </button>
          {kitchens.map((k, idx) => {
            const theme = getKitchenTheme(k.code || k.id, idx);
            const active = selectedKitchenId === k.id;
            return (
              <button
                key={k.id}
                type="button"
                onClick={() => setSelectedKitchenId(k.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <span className={`w-2 h-2 rounded-xs shrink-0 ${theme.dotBg}`} />
                <span>{k.code}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenTransfer}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeftRight className="w-3.5 h-3.5" />
            Pindahkan Aset
          </button>
          <button
            type="button"
            onClick={onOpenAddAsset}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-teal-600 rounded-lg hover:bg-teal-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Tambah Aset
          </button>
        </div>
      </div>

      {/* 4-Column Colored KPI Boxes */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-teal-50/90 border border-teal-200 rounded-xl overflow-hidden shadow-2xs flex flex-col">
          <div className="h-1 w-full bg-teal-500" />
          <div className="p-5 flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-teal-800">Total Nilai Aset</p>
              <p className="text-2xl font-bold text-teal-950 font-mono tabular-nums mt-1.5 tracking-tight">
                {formatRupiahCompact(metrics.totalValue)}
              </p>
              <p className="text-xs text-teal-700/90 font-mono tabular-nums mt-1 truncate">
                {formatRupiah(metrics.totalValue)}
              </p>
            </div>
            <span className="w-9 h-9 rounded-lg bg-teal-100 border border-teal-200 text-teal-700 flex items-center justify-center shrink-0">
              <Wallet className="w-4 h-4" />
            </span>
          </div>
        </div>

        <div className="bg-sky-50/90 border border-sky-200 rounded-xl overflow-hidden shadow-2xs flex flex-col">
          <div className="h-1 w-full bg-sky-500" />
          <div className="p-5 flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-sky-800">Jenis & Total Unit</p>
              <p className="text-2xl font-bold text-sky-950 font-mono tabular-nums mt-1.5 tracking-tight">
                {formatNumber(metrics.totalItems)}
                <span className="text-sm font-sans font-medium text-sky-700 ml-1.5">jenis</span>
              </p>
              <p className="text-xs text-sky-700/90 tabular-nums mt-1">
                {formatNumber(metrics.totalUnits)} total unit tercatat
              </p>
            </div>
            <span className="w-9 h-9 rounded-lg bg-sky-100 border border-sky-200 text-sky-700 flex items-center justify-center shrink-0">
              <Boxes className="w-4 h-4" />
            </span>
          </div>
        </div>

        <div className="bg-indigo-50/90 border border-indigo-200 rounded-xl overflow-hidden shadow-2xs flex flex-col">
          <div className="h-1 w-full bg-indigo-500" />
          <div className="p-5 flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-indigo-800">Asal Perolehan</p>
              <p className="text-2xl font-bold text-indigo-950 font-mono tabular-nums mt-1.5 tracking-tight">
                {metrics.boughtCount}
                <span className="text-indigo-300 font-light mx-2">/</span>
                {metrics.madeCount}
              </p>
              <p className="text-xs text-indigo-700/90 mt-1">
                Dibeli · Dibuat / Fabrikasi
              </p>
            </div>
            <span className="w-9 h-9 rounded-lg bg-indigo-100 border border-indigo-200 text-indigo-700 flex items-center justify-center shrink-0">
              <Layers className="w-4 h-4" />
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onNavigateTransfers}
          className="text-left bg-amber-50/90 border border-amber-200 rounded-xl overflow-hidden shadow-2xs hover:border-amber-400 hover:bg-amber-50 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 flex flex-col"
        >
          <div className="h-1 w-full bg-amber-500" />
          <div className="p-5 flex items-start justify-between gap-3 w-full">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-amber-900">Item Mutasi</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-amber-950 mt-1.5 tracking-tight">
                {formatNumber(metrics.mutationItems)}
                <span className="text-sm font-sans font-medium text-amber-800 ml-1.5">item</span>
              </p>
              <p className="text-xs mt-1 tabular-nums">
                <span className="text-emerald-700 font-semibold">
                  {formatNumber(metrics.inCount)} barang masuk
                </span>
                <span className="mx-1.5 text-amber-400" aria-hidden="true">·</span>
                <span className="text-rose-700 font-semibold">
                  {formatNumber(metrics.outCount)} barang keluar
                </span>
              </p>
            </div>
            <span className="w-9 h-9 rounded-lg bg-amber-100 border border-amber-200 text-amber-800 flex items-center justify-center shrink-0">
              <ArrowLeftRight className="w-4 h-4" />
            </span>
          </div>
        </button>
      </div>

      {/* Kotak Dashboard Per Dapur (6 Dapur MBG) */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Dashboard per Dapur MBG
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Klik kotak dapur untuk membuka sub tab detail dan inventaris unit tersebut
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {kitchenCardsData.map((row, idx) => {
            const isSelected = selectedKitchenId === row.id;
            const theme = getKitchenTheme(row.name || row.id, idx);
            return (
              <button
                key={row.id}
                type="button"
                onClick={() => onDrillToKitchen(row.id)}
                className={`text-left rounded-xl overflow-hidden border transition-all cursor-pointer flex flex-col shadow-2xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 ${theme.cardBg} ${
                  isSelected
                    ? theme.cardSelected
                    : `${theme.cardBorder} ${theme.cardHover}`
                }`}
              >
                {/* Thin color identity top bar */}
                <div className={`h-1.5 w-full ${theme.topBar}`} />

                <div className="p-5 flex flex-col flex-1 w-full">
                  <div className="flex items-start justify-between gap-3 w-full">
                    <div className="min-w-0">
                      <p className={`text-xs font-mono font-semibold flex items-center gap-1.5 ${theme.codeText}`}>
                        <span className={`w-2 h-2 rounded-xs shrink-0 ${theme.dotBg}`} />
                        {row.name}
                      </p>
                      <h3 className="text-base font-bold text-slate-900 mt-0.5 truncate">
                        {row.fullName}
                      </h3>
                    </div>
                    <span className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${theme.iconBg}`}>
                      <ArrowRight className="w-4 h-4" />
                    </span>
                  </div>

                  <p className="text-xs text-slate-600 mt-1 truncate">
                    PIC: {row.picName || '-'} · {formatNumber(row.capacity)} porsi/hari
                  </p>

                  {/* Crisp White Inner Metric Box */}
                  <div className={`grid grid-cols-2 gap-3 p-3 mt-3.5 bg-white/90 rounded-lg border w-full ${theme.divider}`}>
                    <div>
                      <p className="text-[11px] font-medium text-slate-500">Total Nilai Aset</p>
                      <p className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                        {formatRupiahCompact(row.totalValue)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-[11px] font-medium text-slate-500">Jenis / Total Unit</p>
                      <p className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                        {row.itemCount}
                        <span className="text-slate-300 font-light mx-1">/</span>
                        {formatNumber(row.unitCount)}
                      </p>
                    </div>
                  </div>

                  {/* Proportional Category Bar */}
                  <div className="mt-3.5 mb-3.5 w-full">
                    <div className="h-2 w-full bg-white/90 rounded-full overflow-hidden flex border border-slate-200/70">
                      {row.totalValue > 0 &&
                        ALL_CATEGORIES.map((cat) => {
                          const pct = (row.categoryValues[cat] / row.totalValue) * 100;
                          if (pct <= 0) return null;
                          return (
                            <div
                              key={cat}
                              style={{
                                width: `${pct}%`,
                                backgroundColor: CATEGORY_COLORS[cat],
                              }}
                            />
                          );
                        })}
                    </div>
                    <div className="grid grid-cols-2 gap-x-3 gap-y-1 mt-2.5 text-[11px] text-slate-700">
                      {ALL_CATEGORIES.map((cat) => (
                        <div key={cat} className="flex items-center justify-between gap-1 tabular-nums">
                          <span className="inline-flex items-center gap-1.5 truncate">
                            <span
                              className={`w-2 h-2 rounded-xs shrink-0 ${CATEGORY_DOT_CLASSES[cat]}`}
                            />
                            <span className="truncate">{CATEGORY_SHORT_LABELS[cat]}</span>
                          </span>
                          <span className="font-mono text-slate-900 font-semibold">
                            {row.categoryCounts[cat]}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className={`mt-auto pt-3 border-t w-full flex items-center justify-between text-xs ${theme.divider}`}>
                    <span
                      className={
                        row.needAttention > 0
                          ? 'text-amber-800 font-semibold'
                          : 'text-emerald-700 font-semibold'
                      }
                    >
                      {row.needAttention > 0
                        ? `${row.needAttention} item perlu perhatian`
                        : 'Semua aset baik'}
                    </span>
                    <span className={`font-semibold ${theme.actionText}`}>Buka Dapur</span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-5">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-slate-900">
              Perbandingan Nilai Aset Antar Dapur
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Rincian 4 kategori aset dalam satuan juta rupiah (klik batang untuk membuka dapur)
            </p>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={kitchenCardsData}
                margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
                onClick={(state) => {
                  if (state && typeof state.activeLabel === 'string') {
                    const found = kitchens.find((k) => k.code === state.activeLabel);
                    if (found) onDrillToKitchen(found.id);
                  }
                }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fill: '#475569', fontSize: 12 }}
                  axisLine={{ stroke: '#cbd5e1' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#64748b', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `${v} jt`}
                />
                <Tooltip
                  formatter={(value: unknown, name: unknown) => [
                    `Rp ${formatNumber(Number(value))} jt`,
                    CATEGORY_LABELS[name as AssetCategory] || String(name),
                  ]}
                  labelFormatter={(label) => {
                    const k = kitchens.find((item) => item.code === label);
                    return k ? k.name : String(label);
                  }}
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #e2e8f0',
                    fontSize: '12px',
                    boxShadow: '0 4px 12px rgba(15,23,42,0.06)',
                  }}
                />
                <Legend
                  formatter={(value) => CATEGORY_LABELS[value as AssetCategory] || value}
                  wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }}
                />
                <Bar
                  dataKey="sarpras_dibeli"
                  stackId="a"
                  fill={CATEGORY_COLORS.sarpras_dibeli}
                  className="cursor-pointer"
                />
                <Bar
                  dataKey="sarpras_dibuat"
                  stackId="a"
                  fill={CATEGORY_COLORS.sarpras_dibuat}
                  className="cursor-pointer"
                />
                <Bar
                  dataKey="alat_masak"
                  stackId="a"
                  fill={CATEGORY_COLORS.alat_masak}
                  className="cursor-pointer"
                />
                <Bar
                  dataKey="perlengkapan"
                  stackId="a"
                  fill={CATEGORY_COLORS.perlengkapan}
                  radius={[4, 4, 0, 0]}
                  className="cursor-pointer"
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 flex flex-col">
          <div className="mb-3">
            <h2 className="text-sm font-semibold text-slate-900">
              Komposisi Kategori & Kondisi
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {selectedKitchenId === 'all'
                ? 'Gabungan seluruh 6 dapur'
                : kitchens.find((k) => k.id === selectedKitchenId)?.name}
            </p>
          </div>

          {categoryDistribution.length > 0 ? (
            <div className="h-44 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={categoryDistribution}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={44}
                    outerRadius={68}
                    paddingAngle={2}
                    onClick={(_data, index) => {
                      const item = categoryDistribution[index];
                      if (item) onDrillToCategory(item.key);
                    }}
                    className="cursor-pointer"
                  >
                    {categoryDistribution.map((entry) => (
                      <Cell key={entry.key} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value: unknown) => [formatRupiah(Number(value)), 'Nilai']}
                    contentStyle={{
                      borderRadius: '8px',
                      border: '1px solid #e2e8f0',
                      fontSize: '12px',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-44 flex items-center justify-center text-xs text-slate-400">
              Belum ada data aset
            </div>
          )}

          <div className="space-y-2 pt-2 border-t border-slate-100 mt-auto">
            {categoryDistribution.map((d) => (
              <button
                key={d.key}
                type="button"
                onClick={() => onDrillToCategory(d.key)}
                className="w-full flex items-center justify-between text-xs hover:bg-slate-50 px-1.5 py-1 rounded transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2 text-slate-700">
                  <span
                    className="w-2.5 h-2.5 rounded-xs shrink-0"
                    style={{ backgroundColor: d.color }}
                  />
                  <span>{d.name}</span>
                  <span className="text-slate-400">({d.count})</span>
                </span>
                <span className="font-mono tabular-nums text-slate-900 font-medium">
                  {formatRupiahCompact(d.value)}
                </span>
              </button>
            ))}
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 space-y-1.5">
            {conditionSummary.map((c) => {
              const pct =
                scopedAssets.length > 0
                  ? Math.round((c.count / scopedAssets.length) * 100)
                  : 0;
              return (
                <div key={c.label} className="flex items-center gap-2 text-xs">
                  <span className={`w-24 shrink-0 ${c.colorClass} font-medium`}>
                    {c.label}
                  </span>
                  <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full ${c.barClass} rounded-full`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="w-8 text-right font-mono tabular-nums text-slate-600">
                    {c.count}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Recent Transfers Strip */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-2xs">
        <div className="px-5 py-4 border-b border-slate-200 bg-gradient-to-r from-amber-50/70 via-slate-50/50 to-white flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Mutasi Aset Terbaru
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Jejak perpindahan aset terbaru antar unit dapur MBG
            </p>
          </div>
          <button
            type="button"
            onClick={onNavigateTransfers}
            className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Lihat Log Audit
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {recentTransfers.length === 0 ? (
          <div className="px-5 py-8 text-center text-xs text-slate-400">
            Belum ada riwayat pemindahan aset untuk cakupan dapur ini.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3">
            {recentTransfers.map((t) => {
              const fromTheme = getKitchenTheme(getKitchenCode(t.fromKitchenId));
              const toTheme = getKitchenTheme(getKitchenCode(t.toKitchenId));
              return (
                <div
                  key={t.id}
                  className="px-5 py-4 border-b border-slate-100 md:border-r last:border-r-0 hover:bg-slate-50/70 transition-colors"
                >
                  <p className="text-sm font-medium text-slate-900 leading-snug truncate flex items-center gap-2">
                    <span className={`w-2 h-2 rounded-xs shrink-0 ${CATEGORY_DOT_CLASSES[t.category]}`} />
                    <span className="truncate">{t.assetName}</span>
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 mt-1.5">
                    <span className={`font-mono font-semibold ${fromTheme.codeText}`}>
                      {getKitchenCode(t.fromKitchenId)}
                    </span>
                    <ArrowRight className="w-3 h-3 text-slate-400" />
                    <span className={`font-mono font-semibold ${toTheme.codeText}`}>
                      {getKitchenCode(t.toKitchenId)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums text-slate-700 font-medium">
                      {formatNumber(t.quantity)} {t.unit}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{formatDateShortID(t.transferDate)}</span>
                  </div>
                  {t.reason && (
                    <p className="text-[11px] text-slate-500 mt-1 truncate">
                      {t.reason}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
