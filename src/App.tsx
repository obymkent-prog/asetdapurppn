import { useEffect, useMemo, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { Menu, Plus, Database, Sparkles, ArrowLeftRight, Calendar, RotateCcw } from 'lucide-react';
import {
  db,
  handleFirestoreError,
  OperationType,
  testFirestoreConnection,
} from './firebase';
import type {
  Asset,
  AssetCategory,
  Kitchen,
  NavTab,
  TransferRecord,
} from './types';
import { FIELD_LIMITS } from './types';
import {
  INITIAL_ASSETS,
  INITIAL_KITCHENS,
  INITIAL_TRANSFERS,
} from './lib/seedData';
import {
  formatMonthYearID,
  generateDocId,
  getCurrentMonthYear,
  sanitizeCode,
} from './lib/format';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Sidebar } from './components/Sidebar';
import { DashboardView } from './components/DashboardView';
import { AssetsView } from './components/AssetsView';
import { KitchensView } from './components/KitchensView';
import { TransfersView } from './components/TransfersView';
import { ReportsView } from './components/ReportsView';
import {
  AssetFormModal,
  type AssetFormPayload,
} from './components/AssetFormModal';
import {
  TransferModal,
  type TransferPayload,
} from './components/TransferModal';
import { ConfirmDialog } from './components/ConfirmDialog';
import { Toast, type ToastMessage } from './components/Toast';

const PAGE_TITLES: Record<NavTab, { title: string; subtitle: string }> = {
  dashboard: {
    title: 'Ringkasan Inventaris',
    subtitle: 'Pantau nilai aset, kondisi, dan sebaran di 6 Dapur',
  },
  assets: {
    title: 'Inventaris Aset',
    subtitle: 'Kelola sarpras dibeli, sarpras dibuat, alat masak, dan perlengkapan',
  },
  kitchens: {
    title: '6 Dapur',
    subtitle: 'Profil unit, penanggung jawab, kapasitas, dan distribusi aset',
  },
  transfers: {
    title: 'Mutasi Antar Dapur',
    subtitle: 'Pindahkan aset penuh atau sebagian beserta catatan berita acara',
  },
  reports: {
    title: 'Laporan Bulanan',
    subtitle: 'Ekspor rekapitulasi inventaris dan mutasi ke Excel (.xlsx) & PDF',
  },
};

function MainApp() {
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [dbConnected, setDbConnected] = useState<boolean | null>(null);
  const [kitchens, setKitchens] = useState<Kitchen[]>([]);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [transfers, setTransfers] = useState<TransferRecord[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [seeding, setSeeding] = useState(false);

  // Drill-down filter seeds when navigating to AssetsView
  const [assetsKitchenFilter, setAssetsKitchenFilter] = useState('all');
  const [assetsCategoryFilter, setAssetsCategoryFilter] = useState('all');
  const [assetsViewKey, setAssetsViewKey] = useState(0);
  const [selectedKitchenSubTab, setSelectedKitchenSubTab] = useState<string>('');
  const [modalDefaultKitchenId, setModalDefaultKitchenId] = useState<string | undefined>(undefined);
  const [selectedPeriod, setSelectedPeriod] = useState<string>('all');
  const [periodAssetMode, setPeriodAssetMode] = useState<'cumulative' | 'exact'>('cumulative');

  // Modals
  const [assetModalOpen, setAssetModalOpen] = useState(false);
  const [editingAsset, setEditingAsset] = useState<Asset | null>(null);
  const [transferModalOpen, setTransferModalOpen] = useState(false);
  const [preselectedTransferAsset, setPreselectedTransferAsset] =
    useState<Asset | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Asset | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Toast
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const notify = (type: 'success' | 'error', text: string) => {
    setToast({ id: Date.now(), type, text });
  };

  // Initial Firestore connection validation + live listeners (bounded with limit)
  useEffect(() => {
    let active = true;
    testFirestoreConnection().then((ok) => {
      if (active) setDbConnected(ok);
    });

    let loadedKitchens = false;
    let loadedAssets = false;
    let loadedTransfers = false;
    const markLoaded = () => {
      if (loadedKitchens && loadedAssets && loadedTransfers) {
        setLoadingData(false);
      }
    };

    const stripLegacyPrefix = (value: string) =>
      value.replace(/\bDapur\s+MBG\b/gi, 'Dapur').replace(/MBG/gi, 'PPN');

    const unsubKitchens = onSnapshot(
      query(collection(db, 'kitchens'), limit(20)),
      (snap) => {
        const list: Kitchen[] = snap.docs
          .map((d) => {
            const data = d.data() as Kitchen;
            return {
              ...data,
              code: stripLegacyPrefix(data.code || ''),
              name: stripLegacyPrefix(data.name || ''),
            };
          })
          .sort((a, b) => a.code.localeCompare(b.code));
        setKitchens(list);
        setSelectedKitchenSubTab((prev) =>
          prev && list.some((k) => k.id === prev) ? prev : list[0]?.id || '',
        );
        loadedKitchens = true;
        markLoaded();
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'kitchens');
      },
    );

    const unsubAssets = onSnapshot(
      query(collection(db, 'assets'), limit(500)),
      (snap) => {
        const list: Asset[] = snap.docs.map((d) => {
          const data = d.data() as Asset;
          return {
            ...data,
            code: stripLegacyPrefix(data.code || ''),
            name: stripLegacyPrefix(data.name || ''),
          };
        });
        setAssets(list);
        loadedAssets = true;
        markLoaded();
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'assets');
      },
    );

    const unsubTransfers = onSnapshot(
      query(collection(db, 'transfers'), limit(300)),
      (snap) => {
        const list: TransferRecord[] = snap.docs.map((d) => {
          const data = d.data() as TransferRecord;
          return {
            ...data,
            assetCode: stripLegacyPrefix(data.assetCode || ''),
            assetName: stripLegacyPrefix(data.assetName || ''),
          };
        });
        setTransfers(list);
        loadedTransfers = true;
        markLoaded();
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'transfers');
      },
    );

    return () => {
      active = false;
      unsubKitchens();
      unsubAssets();
      unsubTransfers();
    };
  }, []);

  // Seed 6 kitchens (with or without sample assets) guarded by meta/seed sentinel
  const handleInitializeDatabase = async (mode: 'with_sample' | 'kitchens_only') => {
    setSeeding(true);
    try {
      const batch = writeBatch(db);
      const seedMetaRef = doc(db, 'meta', 'seed');
      batch.set(seedMetaRef, {
        seeded: true,
        mode,
        seededAt: serverTimestamp(),
      });

      INITIAL_KITCHENS.forEach((k) => {
        batch.set(doc(db, 'kitchens', k.id), {
          ...k,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      if (mode === 'with_sample') {
        INITIAL_ASSETS.forEach((a) => {
          batch.set(doc(db, 'assets', a.id), {
            ...a,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        });
        INITIAL_TRANSFERS.forEach((t) => {
          batch.set(doc(db, 'transfers', t.id), {
            ...t,
            createdAt: serverTimestamp(),
          });
        });
      }

      await batch.commit();
      notify(
        'success',
        mode === 'with_sample'
          ? '6 Dapur dan data contoh inventaris berhasil disimpan ke Firebase.'
          : '6 Dapur siap digunakan. Silakan mulai menambahkan aset.',
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'meta/seed');
    } finally {
      setSeeding(false);
    }
  };

  // Create or Update Asset
  const handleSubmitAsset = async (payload: AssetFormPayload) => {
    if (editingAsset) {
      const path = `assets/${editingAsset.id}`;
      try {
        await updateDoc(doc(db, 'assets', editingAsset.id), {
          code: payload.code,
          name: payload.name,
          category: payload.category,
          source: payload.source,
          quantity: payload.quantity,
          unit: payload.unit,
          unitPrice: payload.unitPrice,
          condition: payload.condition,
          acquisitionDate: payload.acquisitionDate,
          brandOrMaterial: payload.brandOrMaterial,
          notes: payload.notes,
          updatedAt: serverTimestamp(),
        });
        notify('success', `Data aset "${payload.name}" berhasil diperbarui.`);
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    } else {
      const newId = generateDocId('ast');
      const path = `assets/${newId}`;
      try {
        await setDoc(doc(db, 'assets', newId), {
          id: newId,
          ...payload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        notify('success', `Aset "${payload.name}" berhasil ditambahkan.`);
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, path);
      }
    }
  };

  // Delete Asset
  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    const path = `assets/${deleteTarget.id}`;
    try {
      await deleteDoc(doc(db, 'assets', deleteTarget.id));
      notify('success', `Aset "${deleteTarget.name}" telah dihapus.`);
      setDeleteTarget(null);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    } finally {
      setDeleting(false);
    }
  };

  // Update Kitchen metadata
  const handleUpdateKitchen = async (
    kitchenId: string,
    payload: Pick<
      Kitchen,
      'code' | 'name' | 'location' | 'picName' | 'picPhone' | 'capacity'
    >,
  ) => {
    const path = `kitchens/${kitchenId}`;
    try {
      await updateDoc(doc(db, 'kitchens', kitchenId), {
        ...payload,
        updatedAt: serverTimestamp(),
      });
      notify('success', `Profil ${payload.name} berhasil diperbarui.`);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  };

  // Atomic Transfer (Full or Partial Split)
  const handleTransferSubmit = async (payload: TransferPayload) => {
    const {
      asset,
      toKitchenId,
      transferType,
      quantity,
      transferDate,
      handledBy,
      reason,
    } = payload;

    const batch = writeBatch(db);
    const transferId = generateDocId('trf');
    const sourceRef = doc(db, 'assets', asset.id);
    const transferRef = doc(db, 'transfers', transferId);

    if (transferType === 'penuh' || quantity >= asset.quantity) {
      batch.update(sourceRef, {
        kitchenId: toKitchenId,
        updatedAt: serverTimestamp(),
      });
    } else {
      // Split quantity: decrement source & create new asset record in destination kitchen
      batch.update(sourceRef, {
        quantity: asset.quantity - quantity,
        updatedAt: serverTimestamp(),
      });

      const splitId = generateDocId('ast');
      const splitCode = sanitizeCode(
        `${asset.code}-M${String(Date.now()).slice(-3)}`,
        FIELD_LIMITS.assetCode,
      );
      const fromCode = kitchens.find((k) => k.id === asset.kitchenId)?.code || asset.kitchenId;
      const splitNote = asset.notes
        ? `${asset.notes} (mutasi dari ${fromCode})`.slice(0, FIELD_LIMITS.notes)
        : `Hasil pemindahan sebagian dari ${fromCode}`.slice(0, FIELD_LIMITS.notes);

      batch.set(doc(db, 'assets', splitId), {
        id: splitId,
        code: splitCode,
        name: asset.name,
        category: asset.category,
        source: asset.source,
        kitchenId: toKitchenId,
        quantity,
        unit: asset.unit,
        unitPrice: asset.unitPrice,
        condition: asset.condition,
        acquisitionDate: asset.acquisitionDate,
        brandOrMaterial: asset.brandOrMaterial,
        notes: splitNote,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    batch.set(transferRef, {
      id: transferId,
      assetId: asset.id,
      assetCode: asset.code,
      assetName: asset.name,
      category: asset.category,
      fromKitchenId: asset.kitchenId,
      toKitchenId,
      quantity,
      unit: asset.unit,
      unitPrice: asset.unitPrice,
      transferType: quantity >= asset.quantity ? 'penuh' : 'sebagian',
      transferDate,
      handledBy,
      reason,
      createdAt: serverTimestamp(),
    });

    try {
      await batch.commit();
      const targetCode =
        kitchens.find((k) => k.id === toKitchenId)?.code || toKitchenId;
      notify(
        'success',
        `${quantity} ${asset.unit} "${asset.name}" dipindahkan ke ${targetCode}.`,
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `transfers/${transferId}`);
    }
  };

  const drillToKitchen = (kitchenId: string) => {
    setSelectedKitchenSubTab(kitchenId);
    setActiveTab('kitchens');
  };

  const drillToCategory = (category: AssetCategory) => {
    setAssetsKitchenFilter('all');
    setAssetsCategoryFilter(category);
    setAssetsViewKey((k) => k + 1);
    setActiveTab('assets');
  };

  const openAddAssetModal = (kitchenId?: string) => {
    setEditingAsset(null);
    setModalDefaultKitchenId(kitchenId);
    setAssetModalOpen(true);
  };

  const openEditAssetModal = (asset: Asset) => {
    setEditingAsset(asset);
    setAssetModalOpen(true);
  };

  const openTransferModal = (asset: Asset | null = null) => {
    setPreselectedTransferAsset(asset);
    setTransferModalOpen(true);
  };

  const availablePeriods = useMemo(() => {
    const set = new Set<string>();
    set.add(getCurrentMonthYear());
    assets.forEach((a) => {
      if (a.acquisitionDate && a.acquisitionDate.length >= 7) {
        set.add(a.acquisitionDate.slice(0, 7));
      }
    });
    transfers.forEach((t) => {
      if (t.transferDate && t.transferDate.length >= 7) {
        set.add(t.transferDate.slice(0, 7));
      }
    });
    return Array.from(set).sort().reverse();
  }, [assets, transfers]);

  const periodAssets = useMemo(() => {
    if (selectedPeriod === 'all') return assets;
    return assets.filter((a) => {
      const ym = a.acquisitionDate.slice(0, 7);
      return periodAssetMode === 'cumulative'
        ? ym <= selectedPeriod
        : ym === selectedPeriod;
    });
  }, [assets, selectedPeriod, periodAssetMode]);

  const periodTransfers = useMemo(() => {
    if (selectedPeriod === 'all') return transfers;
    return transfers.filter((t) => t.transferDate.startsWith(selectedPeriod));
  }, [transfers, selectedPeriod]);

  const headerInfo = PAGE_TITLES[activeTab];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      <Sidebar
        activeTab={activeTab}
        activeKitchenId={selectedKitchenSubTab}
        kitchens={kitchens}
        onSelectTab={(tab) => {
          if (tab === 'assets' && activeTab !== 'assets') {
            setAssetsKitchenFilter('all');
            setAssetsCategoryFilter('all');
            setAssetsViewKey((k) => k + 1);
          }
          if (tab === 'kitchens' && !selectedKitchenSubTab && kitchens[0]) {
            setSelectedKitchenSubTab(kitchens[0].id);
          }
          setActiveTab(tab);
        }}
        onSelectKitchenSubTab={(kitchenId) => {
          setSelectedKitchenSubTab(kitchenId);
          setActiveTab('kitchens');
        }}
        openMobile={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        assetCount={periodAssets.length}
        kitchenCount={kitchens.length}
        transferCount={periodTransfers.length}
        dbConnected={dbConnected}
      />

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 lg:pl-64 flex flex-col">
        {/* Top Bar Contract (single row) */}
        <header className="sticky top-0 z-20 h-16 bg-white/95 backdrop-blur-sm border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-lg hover:bg-slate-100 cursor-pointer"
              aria-label="Buka menu navigasi"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-semibold text-slate-900 truncate">
                {headerInfo.title}
              </h1>
              <p className="hidden sm:block text-xs text-slate-500 truncate">
                {headerInfo.subtitle}
              </p>
            </div>
          </div>

          {kitchens.length > 0 && (
            <div className="flex items-center gap-2 shrink-0">
              {/* Global Period Selector */}
              <div className="relative flex items-center shrink-0">
                <Calendar
                  className={`w-3.5 h-3.5 absolute left-2.5 pointer-events-none ${
                    selectedPeriod !== 'all' ? 'text-teal-700' : 'text-slate-400'
                  }`}
                />
                <select
                  value={selectedPeriod}
                  onChange={(e) => setSelectedPeriod(e.target.value)}
                  aria-label="Pilih periode"
                  className={`pl-8 pr-7 py-2 text-xs rounded-lg border transition-colors cursor-pointer focus:outline-none focus:ring-2 focus:ring-teal-600/20 ${
                    selectedPeriod !== 'all'
                      ? 'bg-teal-50 border-teal-300 text-teal-900 font-semibold'
                      : 'bg-white border-slate-200 text-slate-700 font-medium hover:bg-slate-50'
                  }`}
                >
                  <option value="all">Semua Periode</option>
                  {availablePeriods.map((ym) => (
                    <option key={ym} value={ym}>
                      {formatMonthYearID(ym)}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={() => openTransferModal(null)}
                className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ArrowLeftRight className="w-3.5 h-3.5" />
                Mutasi
              </button>
              <button
                type="button"
                onClick={() => openAddAssetModal()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Tambah Aset
              </button>
            </div>
          )}
        </header>

        {/* Active Period Context Bar (only visible when a specific month is selected) */}
        {!loadingData && kitchens.length > 0 && selectedPeriod !== 'all' && (
          <div className="bg-teal-50/90 border-b border-teal-200 px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-2.5 text-xs">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="font-semibold text-teal-950 inline-flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-teal-700" />
                Periode: {formatMonthYearID(selectedPeriod)}
              </span>

              {activeTab !== 'transfers' && (
                <div className="inline-flex items-center gap-0.5 p-0.5 bg-white/90 border border-teal-200 rounded-md">
                  <button
                    type="button"
                    onClick={() => setPeriodAssetMode('cumulative')}
                    className={`px-2 py-1 text-[11px] font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                      periodAssetMode === 'cumulative'
                        ? 'bg-teal-600 text-white'
                        : 'text-teal-800 hover:bg-teal-50'
                    }`}
                  >
                    Kumulatif s.d. akhir bulan
                  </button>
                  <button
                    type="button"
                    onClick={() => setPeriodAssetMode('exact')}
                    className={`px-2 py-1 text-[11px] font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                      periodAssetMode === 'exact'
                        ? 'bg-teal-600 text-white'
                        : 'text-teal-800 hover:bg-teal-50'
                    }`}
                  >
                    Khusus bulan ini
                  </button>
                </div>
              )}
            </div>

            <div className="flex items-center gap-3 tabular-nums">
              <span className="text-teal-800">
                <strong className="font-semibold">{periodAssets.length}</strong> aset ·{' '}
                <strong className="font-semibold">{periodTransfers.length}</strong> mutasi
              </span>
              <button
                type="button"
                onClick={() => setSelectedPeriod('all')}
                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-teal-800 bg-white border border-teal-200 rounded-md hover:bg-teal-100/70 transition-colors cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3 h-3" />
                Semua Periode
              </button>
            </div>
          </div>
        )}

        {/* Viewport Body */}
        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-[1440px] w-full mx-auto">
          {loadingData ? (
            <div className="space-y-6 animate-pulse">
              <div className="h-24 bg-white border border-slate-200 rounded-xl" />
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-8 h-80 bg-white border border-slate-200 rounded-xl" />
                <div className="lg:col-span-4 h-80 bg-white border border-slate-200 rounded-xl" />
              </div>
            </div>
          ) : kitchens.length === 0 ? (
            <section className="max-w-2xl mx-auto my-8 bg-white border border-slate-200 rounded-xl p-8 text-center">
              <div className="w-12 h-12 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center mx-auto mb-4">
                <Database className="w-6 h-6" />
              </div>
              <h2 className="text-xl font-semibold text-slate-900 mb-2">
                Siapkan Database 6 Dapur
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed max-w-lg mx-auto mb-6">
                Database Firebase Firestore sudah terhubung langsung dan siap digunakan tanpa login multi-user. Pilih inisialisasi awal untuk membuat 6 unit Dapur (SPPG 01 sampai 06).
              </p>

              <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
                <button
                  type="button"
                  disabled={seeding}
                  onClick={() => handleInitializeDatabase('with_sample')}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-teal-600 rounded-lg hover:bg-teal-700 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Sparkles className="w-4 h-4" />
                  {seeding
                    ? 'Menyiapkan database...'
                    : 'Muat 6 Dapur + Data Contoh'}
                </button>
                <button
                  type="button"
                  disabled={seeding}
                  onClick={() => handleInitializeDatabase('kitchens_only')}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-50"
                >
                  Buat 6 Dapur Kosong
                </button>
              </div>

              <p className="text-xs text-slate-400 mt-5">
                Data contoh mencakup sarpras dibeli, sarpras dibuat, alat masak, perlengkapan, dan contoh mutasi antar dapur.
              </p>
            </section>
          ) : (
            <>
              {activeTab === 'dashboard' && (
                <DashboardView
                  kitchens={kitchens}
                  assets={periodAssets}
                  transfers={periodTransfers}
                  onDrillToKitchen={drillToKitchen}
                  onDrillToCategory={drillToCategory}
                  onOpenAddAsset={() => openAddAssetModal()}
                  onOpenTransfer={() => openTransferModal(null)}
                  onNavigateTransfers={() => setActiveTab('transfers')}
                />
              )}

              {activeTab === 'assets' && (
                <AssetsView
                  key={assetsViewKey}
                  kitchens={kitchens}
                  assets={periodAssets}
                  initialKitchenFilter={assetsKitchenFilter}
                  initialCategoryFilter={assetsCategoryFilter}
                  onAddAsset={() => openAddAssetModal()}
                  onEditAsset={openEditAssetModal}
                  onDeleteAsset={(asset) => setDeleteTarget(asset)}
                  onTransferAsset={(asset) => openTransferModal(asset)}
                />
              )}

              {activeTab === 'kitchens' && (
                <KitchensView
                  kitchens={kitchens}
                  assets={periodAssets}
                  transfers={periodTransfers}
                  activeKitchenId={selectedKitchenSubTab}
                  onAddAssetForKitchen={(kitchenId) => openAddAssetModal(kitchenId)}
                  onEditAsset={openEditAssetModal}
                  onDeleteAsset={(asset) => setDeleteTarget(asset)}
                  onTransferAsset={(asset) => openTransferModal(asset)}
                  onUpdateKitchen={handleUpdateKitchen}
                  onExportDone={(msg) => notify('success', msg)}
                />
              )}

              {activeTab === 'transfers' && (
                <TransfersView
                  kitchens={kitchens}
                  transfers={transfers}
                  selectedPeriod={selectedPeriod}
                  onChangePeriod={setSelectedPeriod}
                  onOpenNewTransfer={() => openTransferModal(null)}
                  onExportDone={(msg) => notify('success', msg)}
                />
              )}

              {activeTab === 'reports' && (
                <ReportsView
                  kitchens={kitchens}
                  assets={assets}
                  transfers={transfers}
                  selectedPeriod={selectedPeriod}
                  periodAssetMode={periodAssetMode}
                  onChangePeriod={setSelectedPeriod}
                  onChangeAssetMode={setPeriodAssetMode}
                  onExportDone={(msg) => notify('success', msg)}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Modals & Dialogs */}
      <AssetFormModal
        open={assetModalOpen}
        editingAsset={editingAsset}
        kitchens={kitchens}
        existingAssets={assets}
        defaultKitchenId={
          modalDefaultKitchenId
            ? modalDefaultKitchenId
            : activeTab === 'kitchens' && selectedKitchenSubTab
              ? selectedKitchenSubTab
              : activeTab === 'assets' && assetsKitchenFilter !== 'all'
                ? assetsKitchenFilter
                : undefined
        }
        onClose={() => {
          setAssetModalOpen(false);
          setEditingAsset(null);
          setModalDefaultKitchenId(undefined);
        }}
        onSubmit={handleSubmitAsset}
      />

      <TransferModal
        open={transferModalOpen}
        assets={assets}
        kitchens={kitchens}
        preselectedAsset={preselectedTransferAsset}
        onClose={() => {
          setTransferModalOpen(false);
          setPreselectedTransferAsset(null);
        }}
        onSubmit={handleTransferSubmit}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Hapus Aset dari Inventaris?"
        description={
          deleteTarget
            ? `Aset "${deleteTarget.name}" (${deleteTarget.code}) akan dihapus permanen dari database Firebase Firestore. Riwayat mutasi sebelumnya tetap tersimpan.`
            : ''
        }
        confirmLabel="Hapus Permanen"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MainApp />
    </ErrorBoundary>
  );
}
