import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, X } from 'lucide-react';
import type { Asset, Kitchen, TransferType } from '../types';
import { CATEGORY_LABELS, FIELD_LIMITS, REGEX_RULES } from '../types';
import { formatNumber, formatRupiah, getTodayISO } from '../lib/format';

export interface TransferPayload {
  asset: Asset;
  toKitchenId: string;
  transferType: TransferType;
  quantity: number;
  transferDate: string;
  handledBy: string;
  reason: string;
}

interface TransferModalProps {
  open: boolean;
  assets: Asset[];
  kitchens: Kitchen[];
  preselectedAsset: Asset | null;
  onClose: () => void;
  onSubmit: (payload: TransferPayload) => Promise<void>;
}

export function TransferModal({
  open,
  assets,
  kitchens,
  preselectedAsset,
  onClose,
  onSubmit,
}: TransferModalProps) {
  const [selectedAssetId, setSelectedAssetId] = useState('');
  const [toKitchenId, setToKitchenId] = useState('');
  const [transferType, setTransferType] = useState<TransferType>('penuh');
  const [quantity, setQuantity] = useState(1);
  const [transferDate, setTransferDate] = useState(getTodayISO());
  const [handledBy, setHandledBy] = useState('');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const transferableAssets = useMemo(
    () => assets.filter((a) => a.quantity > 0),
    [assets],
  );

  const selectedAsset = useMemo(
    () => transferableAssets.find((a) => a.id === selectedAssetId) || null,
    [transferableAssets, selectedAssetId],
  );

  const fromKitchen = useMemo(
    () => kitchens.find((k) => k.id === selectedAsset?.kitchenId) || null,
    [kitchens, selectedAsset],
  );

  const targetKitchens = useMemo(
    () => kitchens.filter((k) => k.id !== selectedAsset?.kitchenId),
    [kitchens, selectedAsset],
  );

  useEffect(() => {
    if (!open) return;
    setError('');
    const initialAsset =
      preselectedAsset && preselectedAsset.quantity > 0
        ? preselectedAsset
        : transferableAssets[0] || null;
    setSelectedAssetId(initialAsset?.id || '');
    setTransferType('penuh');
    setQuantity(initialAsset?.quantity || 1);
    const firstTarget = kitchens.find((k) => k.id !== initialAsset?.kitchenId);
    setToKitchenId(firstTarget?.id || '');
    setTransferDate(getTodayISO());
    setHandledBy('');
    setReason('');
  }, [open, preselectedAsset, transferableAssets, kitchens]);

  const handleAssetChange = (id: string) => {
    setSelectedAssetId(id);
    const nextAsset = transferableAssets.find((a) => a.id === id);
    if (nextAsset) {
      setQuantity(nextAsset.quantity);
      setTransferType('penuh');
      if (toKitchenId === nextAsset.kitchenId) {
        const firstOther = kitchens.find((k) => k.id !== nextAsset.kitchenId);
        setToKitchenId(firstOther?.id || '');
      }
    }
  };

  const handleTypeChange = (nextType: TransferType) => {
    setTransferType(nextType);
    if (selectedAsset) {
      if (nextType === 'penuh') {
        setQuantity(selectedAsset.quantity);
      } else {
        setQuantity(Math.max(1, Math.min(quantity, selectedAsset.quantity - 1)));
      }
    }
  };

  if (!open) return null;

  const canSplit = Boolean(selectedAsset && selectedAsset.quantity > 1);
  const toKitchen = kitchens.find((k) => k.id === toKitchenId) || null;
  const remainingQty = selectedAsset
    ? transferType === 'penuh'
      ? 0
      : Math.max(0, selectedAsset.quantity - quantity)
    : 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAsset) {
      setError('Pilih aset yang akan dipindahkan.');
      return;
    }
    if (!toKitchenId || toKitchenId === selectedAsset.kitchenId) {
      setError('Pilih dapur tujuan yang berbeda dari dapur asal.');
      return;
    }
    if (
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      quantity > selectedAsset.quantity
    ) {
      setError(`Jumlah pindah harus antara 1 hingga ${selectedAsset.quantity}.`);
      return;
    }
    if (transferType === 'sebagian' && quantity >= selectedAsset.quantity) {
      setError('Untuk memindahkan seluruh jumlah, pilih mode Pindah Penuh.');
      return;
    }
    if (!REGEX_RULES.date.test(transferDate)) {
      setError('Format tanggal mutasi tidak valid.');
      return;
    }
    if (reason.trim().length < 5) {
      setError('Keterangan / alasan mutasi wajib diisi minimal 5 karakter untuk keperluan audit.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      await onSubmit({
        asset: selectedAsset,
        toKitchenId,
        transferType:
          quantity === selectedAsset.quantity ? 'penuh' : transferType,
        quantity,
        transferDate,
        handledBy: handledBy.trim().slice(0, FIELD_LIMITS.handledBy),
        reason: reason.trim().slice(0, FIELD_LIMITS.reason),
      });
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Gagal memproses pemindahan aset.',
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/40 backdrop-blur-[1px]">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="transfer-modal-title"
        className="w-full max-w-xl bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden max-h-[92vh] flex flex-col"
      >
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between shrink-0">
          <div>
            <h2 id="transfer-modal-title" className="text-base font-semibold text-slate-900">
              Pindahkan Aset Antar Dapur
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Seluruh perubahan stok dan riwayat mutasi dicatat otomatis di Firestore.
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

          {transferableAssets.length === 0 ? (
            <p className="text-sm text-slate-600 py-6 text-center">
              Belum ada aset dengan jumlah &gt; 0 yang dapat dipindahkan.
            </p>
          ) : (
            <>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Pilih Aset yang Dipindahkan
                </label>
                <select
                  value={selectedAssetId}
                  disabled={Boolean(preselectedAsset)}
                  onChange={(e) => handleAssetChange(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15 disabled:bg-slate-50"
                >
                  {transferableAssets.map((a) => {
                    const k = kitchens.find((item) => item.id === a.kitchenId);
                    return (
                      <option key={a.id} value={a.id}>
                        {a.code} — {a.name} ({k?.code || a.kitchenId} · {formatNumber(a.quantity)} {a.unit})
                      </option>
                    );
                  })}
                </select>
                {selectedAsset && (
                  <p className="text-xs text-slate-500 mt-1.5">
                    {CATEGORY_LABELS[selectedAsset.category]} · Tersedia{' '}
                    <span className="font-mono tabular-nums text-slate-900 font-medium">
                      {formatNumber(selectedAsset.quantity)} {selectedAsset.unit}
                    </span>{' '}
                    · @{formatRupiah(selectedAsset.unitPrice)}
                  </p>
                )}
              </div>

              {/* From -> To Visual Route */}
              {selectedAsset && (
                <div className="grid grid-cols-1 sm:grid-cols-11 gap-3 items-end bg-slate-50 border border-slate-200 rounded-lg p-3.5">
                  <div className="sm:col-span-5">
                    <p className="text-[11px] font-medium text-slate-500 mb-1">
                      Dapur Asal
                    </p>
                    <p className="text-sm font-semibold text-slate-900 font-mono">
                      {fromKitchen?.code || selectedAsset.kitchenId}
                    </p>
                    <p className="text-xs text-slate-600 truncate">
                      {fromKitchen?.name.replace(/^Dapur\s+(?:[A-Z]+\s+)?\d+\s*-\s*/i, '')}
                    </p>
                  </div>
                  <div className="sm:col-span-1 flex items-center justify-center py-1">
                    <ArrowRight className="w-4 h-4 text-teal-600" />
                  </div>
                  <div className="sm:col-span-5">
                    <label className="block text-[11px] font-medium text-slate-500 mb-1">
                      Dapur Tujuan
                    </label>
                    <select
                      value={toKitchenId}
                      onChange={(e) => setToKitchenId(e.target.value)}
                      required
                      className="w-full px-2.5 py-1.5 text-sm bg-white border border-slate-200 rounded-md focus:outline-none focus:border-teal-600"
                    >
                      {targetKitchens.map((k) => (
                        <option key={k.id} value={k.id}>
                          {k.code} — {k.name.replace(/^Dapur\s+(?:[A-Z]+\s+)?\d+\s*-\s*/i, '')}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              {/* Transfer Mode */}
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Jenis Pemindahan
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleTypeChange('penuh')}
                    className={`px-3 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                      transferType === 'penuh'
                        ? 'bg-teal-50 border-teal-600 text-teal-800'
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    Pindah Penuh (Seluruh Qty)
                  </button>
                  <button
                    type="button"
                    disabled={!canSplit}
                    onClick={() => handleTypeChange('sebagian')}
                    className={`px-3 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                      transferType === 'sebagian'
                        ? 'bg-teal-50 border-teal-600 text-teal-800'
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    Pindah Sebagian (Split Qty)
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Jumlah Dipindahkan ({selectedAsset?.unit || 'Unit'})
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={
                      transferType === 'sebagian' && selectedAsset
                        ? selectedAsset.quantity - 1
                        : selectedAsset?.quantity || 1
                    }
                    step={1}
                    disabled={transferType === 'penuh'}
                    value={quantity}
                    onChange={(e) => setQuantity(parseInt(e.target.value || '1', 10))}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600 disabled:bg-slate-50 disabled:text-slate-600"
                  />
                  {selectedAsset && (
                    <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
                      Sisa di {fromKitchen?.code}:{' '}
                      <strong className="text-slate-800">{formatNumber(remainingQty)}</strong> · Masuk ke{' '}
                      {toKitchen?.code || '-'}:{' '}
                      <strong className="text-teal-700">{formatNumber(quantity)}</strong>{' '}
                      {selectedAsset.unit}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Tanggal Pemindahan
                  </label>
                  <input
                    type="date"
                    required
                    value={transferDate}
                    onChange={(e) => setTransferDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Petugas Pengelola / Kurir
                </label>
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.handledBy}
                  value={handledBy}
                  onChange={(e) => setHandledBy(e.target.value)}
                  placeholder="Nama petugas yang menyerahkan/menerima"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Keterangan / Alasan Mutasi <span className="text-red-600">*</span>
                </label>
                <textarea
                  rows={2}
                  required
                  minLength={5}
                  maxLength={FIELD_LIMITS.reason}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Wajib diisi untuk jejak audit, misal: Penambahan kapasitas porsi wilayah tujuan..."
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600 resize-none"
                />
              </div>
            </>
          )}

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
              disabled={saving || transferableAssets.length === 0}
              className="px-4 py-2 text-sm font-medium text-white bg-teal-600 rounded-lg hover:bg-teal-700 cursor-pointer disabled:opacity-50"
            >
              {saving ? 'Memproses...' : 'Konfirmasi Pemindahan'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
