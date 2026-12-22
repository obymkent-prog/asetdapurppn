import {
  LayoutDashboard,
  Package,
  Building2,
  ArrowLeftRight,
  FileSpreadsheet,
  ChevronDown,
  X,
  Database,
} from 'lucide-react';
import { useState } from 'react';
import type { Kitchen, NavTab } from '../types';
import { getKitchenTheme } from '../types';

interface SidebarProps {
  activeTab: NavTab;
  activeKitchenId: string;
  kitchens: Kitchen[];
  onSelectTab: (tab: NavTab) => void;
  onSelectKitchenSubTab: (kitchenId: string) => void;
  openMobile: boolean;
  onCloseMobile: () => void;
  assetCount: number;
  kitchenCount: number;
  transferCount: number;
  dbConnected: boolean | null;
}

const NAV_ITEMS: { id: NavTab; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'dashboard', label: 'Ringkasan', icon: LayoutDashboard },
  { id: 'assets', label: 'Inventaris Aset', icon: Package },
  { id: 'kitchens', label: '6 Dapur', icon: Building2 },
  { id: 'transfers', label: 'Mutasi Aset', icon: ArrowLeftRight },
  { id: 'reports', label: 'Laporan Bulanan', icon: FileSpreadsheet },
];

export function Sidebar({
  activeTab,
  activeKitchenId,
  kitchens,
  onSelectTab,
  onSelectKitchenSubTab,
  openMobile,
  onCloseMobile,
  assetCount,
  kitchenCount,
  transferCount,
  dbConnected,
}: SidebarProps) {
  const [kitchensExpanded, setKitchensExpanded] = useState(true);

  const getCount = (id: NavTab): number | null => {
    if (id === 'assets') return assetCount;
    if (id === 'kitchens') return kitchenCount;
    if (id === 'transfers') return transferCount;
    return null;
  };

  const handleClick = (id: NavTab) => {
    if (id === 'kitchens') {
      setKitchensExpanded((prev) => (activeTab === 'kitchens' ? !prev : true));
    }
    onSelectTab(id);
    onCloseMobile();
  };

  const handleSubKitchenClick = (kitchenId: string) => {
    onSelectKitchenSubTab(kitchenId);
    onCloseMobile();
  };

  return (
    <>
      {openMobile && (
        <div
          className="fixed inset-0 z-30 bg-slate-950/35 lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-slate-900 border-r border-slate-800 flex flex-col transition-transform duration-200 ease-out lg:translate-x-0 ${
          openMobile ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Subtle top accent stripe */}
        <div className="h-1 w-full bg-gradient-to-r from-teal-400 via-sky-400 to-indigo-400 shrink-0" />

        {/* Brand */}
        <div className="h-15 px-6 flex items-center justify-between border-b border-slate-800 shrink-0">
          <button
            type="button"
            onClick={() => handleClick('dashboard')}
            className="flex items-center gap-2.5 text-left cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400 rounded"
          >
            <span className="w-10 h-9 rounded-lg bg-white border border-slate-700/60 p-0.5 flex items-center justify-center shrink-0 overflow-hidden shadow-xs">
              <img
                src="/assets/aistudio/Logo_PPN_7028391e.png"
                alt="Logo PPN Group"
                className="w-full h-full object-contain"
              />
            </span>
            <span className="text-base font-bold tracking-tight text-white">
              Aset Dapur PPN
            </span>
          </button>
          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden p-1.5 text-slate-400 hover:text-white rounded-md cursor-pointer"
            aria-label="Tutup menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto" aria-label="Navigasi utama">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            const count = getCount(item.id);
            const isKitchens = item.id === 'kitchens';

            return (
              <div key={item.id}>
                <button
                  type="button"
                  onClick={() => handleClick(item.id)}
                  className={`w-full flex items-center justify-between px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400 ${
                    active
                      ? 'bg-teal-500/20 text-teal-200 ring-1 ring-inset ring-teal-400/30'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        active ? 'text-teal-300' : 'text-slate-400'
                      }`}
                    />
                    <span>{item.label}</span>
                  </span>
                  <span className="flex items-center gap-1.5">
                    {count !== null && (
                      <span
                        className={`text-xs font-mono tabular-nums ${
                          active ? 'text-teal-200 font-semibold' : 'text-slate-400'
                        }`}
                      >
                        {count}
                      </span>
                    )}
                    {isKitchens && kitchens.length > 0 && (
                      <ChevronDown
                        className={`w-3.5 h-3.5 text-slate-400 transition-transform ${
                          kitchensExpanded ? 'rotate-180' : ''
                        }`}
                      />
                    )}
                  </span>
                </button>

                {/* Sub-tabs with the 6 Kitchen names and color markers */}
                {isKitchens && kitchens.length > 0 && kitchensExpanded && (
                  <div className="mt-1 ml-4 pl-3 border-l border-slate-700/80 space-y-0.5">
                    {kitchens.map((k, idx) => {
                      const subActive =
                        activeTab === 'kitchens' && activeKitchenId === k.id;
                      const theme = getKitchenTheme(k.code || k.id, idx);
                      return (
                        <button
                          key={k.id}
                          type="button"
                          onClick={() => handleSubKitchenClick(k.id)}
                          title={k.name}
                          className={`w-full flex items-center gap-2 text-left px-2.5 py-1.5 text-xs rounded-md transition-colors cursor-pointer ${
                            subActive
                              ? 'bg-slate-800 text-white font-semibold ring-1 ring-inset ring-slate-700'
                              : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/60'
                          }`}
                        >
                          <span className={`w-2 h-2 rounded-xs shrink-0 ${theme.dotBg}`} />
                          <span className="truncate">{k.name}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        {/* Quiet DB Footer (Real connection state only) */}
        <div className="px-5 py-4 border-t border-slate-800 bg-slate-950/30 shrink-0">
          <div className="flex items-center gap-2.5 text-xs text-slate-300">
            <Database
              className={`w-3.5 h-3.5 shrink-0 ${
                dbConnected === false ? 'text-rose-400' : 'text-teal-400'
              }`}
            />
            <span className="truncate">
              {dbConnected === false
                ? 'Firestore terputus'
                : dbConnected === true
                  ? 'Firestore tersinkron'
                  : 'Menghubungkan...'}
            </span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1">
            Akses terbuka · 6 unit SPPG
          </p>
        </div>
      </aside>
    </>
  );
}
