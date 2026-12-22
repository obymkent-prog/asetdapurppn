import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { Asset, Kitchen, TransferRecord } from '../types';
import {
  CATEGORY_LABELS,
  CONDITION_LABELS,
  SOURCE_LABELS,
} from '../types';
import { formatDateID, formatMonthYearID, formatNumber, formatRupiah } from './format';

export interface ExportOptions {
  kitchens: Kitchen[];
  assets: Asset[];
  transfers: TransferRecord[];
  periodLabel: string; // e.g. '2026-12' or 'all'
  kitchenScopeName: string; // e.g. 'Semua 6 Dapur MBG'
  preparedBy?: string;
}

function getKitchenLabel(kitchens: Kitchen[], id: string): string {
  const k = kitchens.find((item) => item.id === id);
  return k ? `${k.code} - ${k.name}` : id;
}

function getKitchenCode(kitchens: Kitchen[], id: string): string {
  const k = kitchens.find((item) => item.id === id);
  return k ? k.code : id;
}

function buildKitchenSummaryRows(kitchens: Kitchen[], assets: Asset[]) {
  return kitchens.map((k) => {
    const kAssets = assets.filter((a) => a.kitchenId === k.id);
    const totalItems = kAssets.length;
    const totalQty = kAssets.reduce((sum, a) => sum + a.quantity, 0);
    const totalValue = kAssets.reduce((sum, a) => sum + a.quantity * a.unitPrice, 0);
    const sarprasDibeli = kAssets
      .filter((a) => a.category === 'sarpras_dibeli')
      .reduce((sum, a) => sum + a.quantity * a.unitPrice, 0);
    const sarprasDibuat = kAssets
      .filter((a) => a.category === 'sarpras_dibuat')
      .reduce((sum, a) => sum + a.quantity * a.unitPrice, 0);
    const alatMasak = kAssets
      .filter((a) => a.category === 'alat_masak')
      .reduce((sum, a) => sum + a.quantity * a.unitPrice, 0);
    const perlengkapan = kAssets
      .filter((a) => a.category === 'perlengkapan')
      .reduce((sum, a) => sum + a.quantity * a.unitPrice, 0);
    const needAttention = kAssets.filter((a) => a.condition !== 'baik').length;

    return {
      kode: k.code,
      nama: k.name,
      pic: k.picName,
      kapasitas: k.capacity,
      totalItems,
      totalQty,
      sarprasDibeli,
      sarprasDibuat,
      alatMasak,
      perlengkapan,
      totalValue,
      needAttention,
    };
  });
}

export function exportToExcel(options: ExportOptions): void {
  const { kitchens, assets, transfers, periodLabel, kitchenScopeName } = options;
  const wb = XLSX.utils.book_new();
  const formattedPeriod = formatMonthYearID(periodLabel);

  // Sheet 1: Ringkasan Per Dapur
  const summaryRows = buildKitchenSummaryRows(kitchens, assets);
  const grandTotalValue = assets.reduce((s, a) => s + a.quantity * a.unitPrice, 0);
  const grandTotalQty = assets.reduce((s, a) => s + a.quantity, 0);

  const summarySheetData = [
    ['LAPORAN INVENTARIS ASET DAPUR MBG'],
    [`Periode: ${formattedPeriod}`, '', `Cakupan: ${kitchenScopeName}`],
    [`Tanggal Cetak: ${new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}`],
    [],
    [
      'Kode Dapur',
      'Nama Dapur MBG',
      'Penanggung Jawab',
      'Kapasitas (Porsi/Hari)',
      'Jumlah Jenis Aset',
      'Total Unit',
      'Nilai Sarpras Dibeli (Rp)',
      'Nilai Sarpras Dibuat (Rp)',
      'Nilai Alat Masak (Rp)',
      'Nilai Perlengkapan (Rp)',
      'Total Nilai Aset (Rp)',
      'Item Perlu Perhatian',
    ],
    ...summaryRows.map((r) => [
      r.kode,
      r.nama,
      r.pic,
      r.kapasitas,
      r.totalItems,
      r.totalQty,
      r.sarprasDibeli,
      r.sarprasDibuat,
      r.alatMasak,
      r.perlengkapan,
      r.totalValue,
      r.needAttention,
    ]),
    [],
    [
      'TOTAL',
      `${kitchens.length} Dapur`,
      '',
      summaryRows.reduce((s, r) => s + r.kapasitas, 0),
      assets.length,
      grandTotalQty,
      summaryRows.reduce((s, r) => s + r.sarprasDibeli, 0),
      summaryRows.reduce((s, r) => s + r.sarprasDibuat, 0),
      summaryRows.reduce((s, r) => s + r.alatMasak, 0),
      summaryRows.reduce((s, r) => s + r.perlengkapan, 0),
      grandTotalValue,
      summaryRows.reduce((s, r) => s + r.needAttention, 0),
    ],
  ];
  const wsSummary = XLSX.utils.aoa_to_sheet(summarySheetData);
  wsSummary['!cols'] = [
    { wch: 12 }, { wch: 30 }, { wch: 20 }, { wch: 18 }, { wch: 16 },
    { wch: 12 }, { wch: 22 }, { wch: 22 }, { wch: 20 }, { wch: 20 },
    { wch: 22 }, { wch: 18 },
  ];
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Ringkasan Dapur');

  // Sheet 2: Daftar Aset Lengkap
  const assetSheetData = [
    ['No', 'Kode Aset', 'Nama Aset', 'Kategori', 'Asal Perolehan', 'Lokasi Dapur', 'Qty', 'Satuan', 'Harga Satuan (Rp)', 'Total Nilai (Rp)', 'Kondisi', 'Tgl Perolehan', 'Merk / Material', 'Keterangan'],
    ...assets.map((a, idx) => [
      idx + 1,
      a.code,
      a.name,
      CATEGORY_LABELS[a.category],
      SOURCE_LABELS[a.source],
      getKitchenLabel(kitchens, a.kitchenId),
      a.quantity,
      a.unit,
      a.unitPrice,
      a.quantity * a.unitPrice,
      CONDITION_LABELS[a.condition],
      a.acquisitionDate,
      a.brandOrMaterial || '-',
      a.notes || '-',
    ]),
  ];
  const wsAssets = XLSX.utils.aoa_to_sheet(assetSheetData);
  wsAssets['!cols'] = [
    { wch: 5 }, { wch: 16 }, { wch: 34 }, { wch: 16 }, { wch: 18 },
    { wch: 28 }, { wch: 8 }, { wch: 10 }, { wch: 18 }, { wch: 18 },
    { wch: 14 }, { wch: 13 }, { wch: 28 }, { wch: 36 },
  ];
  XLSX.utils.book_append_sheet(wb, wsAssets, 'Daftar Aset');

  // Sheet 3: Riwayat Mutasi
  const transferSheetData = [
    ['No', 'Tanggal Mutasi', 'Kode Aset', 'Nama Aset', 'Kategori', 'Dari Dapur', 'Ke Dapur', 'Jenis', 'Qty Dipindah', 'Satuan', 'Nilai Aset (Rp)', 'Petugas', 'Alasan / Keterangan'],
    ...transfers.map((t, idx) => [
      idx + 1,
      t.transferDate,
      t.assetCode,
      t.assetName,
      CATEGORY_LABELS[t.category],
      getKitchenLabel(kitchens, t.fromKitchenId),
      getKitchenLabel(kitchens, t.toKitchenId),
      t.transferType === 'penuh' ? 'Penuh' : 'Sebagian',
      t.quantity,
      t.unit,
      t.quantity * t.unitPrice,
      t.handledBy || '-',
      t.reason || '-',
    ]),
  ];
  const wsTransfers = XLSX.utils.aoa_to_sheet(transferSheetData);
  wsTransfers['!cols'] = [
    { wch: 5 }, { wch: 14 }, { wch: 16 }, { wch: 32 }, { wch: 16 },
    { wch: 26 }, { wch: 26 }, { wch: 12 }, { wch: 12 }, { wch: 10 },
    { wch: 18 }, { wch: 20 }, { wch: 36 },
  ];
  XLSX.utils.book_append_sheet(wb, wsTransfers, 'Riwayat Mutasi');

  const slugPeriod = periodLabel === 'all' ? 'semua-periode' : periodLabel;
  XLSX.writeFile(wb, `Laporan-Aset-Dapur-MBG-${slugPeriod}.xlsx`);
}

export function exportToPDF(options: ExportOptions): void {
  const { kitchens, assets, transfers, periodLabel, kitchenScopeName, preparedBy } = options;
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const formattedPeriod = formatMonthYearID(periodLabel);
  const printDate = new Date().toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  // Top Header Band
  doc.setFillColor(15, 23, 42); // Slate 900
  doc.rect(0, 0, pageWidth, 28, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(16);
  doc.setFont('helvetica', 'bold');
  doc.text('LAPORAN INVENTARIS ASET DAPUR MBG', 14, 12);
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(203, 213, 225);
  doc.text(`Periode Laporan: ${formattedPeriod}   |   Cakupan: ${kitchenScopeName}   |   Dicetak: ${printDate}`, 14, 20);

  // Accent Line
  doc.setFillColor(13, 148, 136); // Teal 600
  doc.rect(0, 28, pageWidth, 1.5, 'F');

  // KPI Summary Boxes
  const totalValue = assets.reduce((s, a) => s + a.quantity * a.unitPrice, 0);
  const totalQty = assets.reduce((s, a) => s + a.quantity, 0);
  const totalDibeli = assets.filter((a) => a.source === 'dibeli').length;
  const totalDibuat = assets.filter((a) => a.source === 'dibuat').length;
  const needAttention = assets.filter((a) => a.condition !== 'baik').length;

  const kpis = [
    { label: 'TOTAL NILAI ASET', value: formatRupiah(totalValue) },
    { label: 'JENIS / TOTAL UNIT', value: `${formatNumber(assets.length)} Jenis / ${formatNumber(totalQty)} Unit` },
    { label: 'DIBELI / DIBUAT', value: `${totalDibeli} Dibeli · ${totalDibuat} Dibuat` },
    { label: 'PERLU PERHATIAN', value: `${needAttention} Item (${transfers.length} Mutasi)` },
  ];

  const boxWidth = (pageWidth - 28 - 12) / 4;
  kpis.forEach((k, i) => {
    const x = 14 + i * (boxWidth + 4);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(x, 35, boxWidth, 16, 1.5, 1.5, 'FD');
    doc.setTextColor(100, 116, 139);
    doc.setFontSize(7.5);
    doc.setFont('helvetica', 'bold');
    doc.text(k.label, x + 4, 41);
    doc.setTextColor(15, 23, 42);
    doc.setFontSize(10.5);
    doc.setFont('helvetica', 'bold');
    doc.text(k.value, x + 4, 47.5);
  });

  // Table 1: Rekapitulasi Per Dapur MBG
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text('1. Rekapitulasi Aset per Dapur MBG', 14, 60);

  const summaryRows = buildKitchenSummaryRows(kitchens, assets);
  autoTable(doc, {
    startY: 63,
    margin: { left: 14, right: 14 },
    head: [[
      'Kode', 'Nama Dapur MBG', 'PIC', 'Kapasitas', 'Jenis', 'Unit',
      'Sarpras Dibeli', 'Sarpras Dibuat', 'Alat Masak', 'Perlengkapan', 'Total Nilai', 'Perhatian',
    ]],
    body: summaryRows.map((r) => [
      r.kode,
      r.nama,
      r.pic,
      `${formatNumber(r.kapasitas)}`,
      formatNumber(r.totalItems),
      formatNumber(r.totalQty),
      formatRupiah(r.sarprasDibeli),
      formatRupiah(r.sarprasDibuat),
      formatRupiah(r.alatMasak),
      formatRupiah(r.perlengkapan),
      formatRupiah(r.totalValue),
      `${r.needAttention} item`,
    ]),
    theme: 'grid',
    styles: { fontSize: 7.5, cellPadding: 2, textColor: [15, 23, 42] },
    headStyles: { fillColor: [30, 41, 59], textColor: [255, 255, 255], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles: {
      3: { halign: 'right' },
      4: { halign: 'right' },
      5: { halign: 'right' },
      6: { halign: 'right' },
      7: { halign: 'right' },
      8: { halign: 'right' },
      9: { halign: 'right' },
      10: { halign: 'right', fontStyle: 'bold' },
      11: { halign: 'center' },
    },
  });

  // Table 2: Daftar Detail Aset
  const afterSummaryY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 120;
  let nextY = afterSummaryY + 10;
  if (nextY > 170) {
    doc.addPage();
    nextY = 18;
  }

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text(`2. Daftar Rincian Aset Inventaris (${assets.length} Item)`, 14, nextY);

  autoTable(doc, {
    startY: nextY + 3,
    margin: { left: 14, right: 14 },
    head: [[
      'No', 'Kode', 'Nama Aset', 'Kategori', 'Asal', 'Dapur',
      'Qty', 'Harga Satuan', 'Total Nilai', 'Kondisi', 'Tgl Perolehan',
    ]],
    body: assets.map((a, idx) => [
      idx + 1,
      a.code,
      a.name,
      CATEGORY_LABELS[a.category],
      SOURCE_LABELS[a.source],
      getKitchenCode(kitchens, a.kitchenId),
      `${formatNumber(a.quantity)} ${a.unit}`,
      formatRupiah(a.unitPrice),
      formatRupiah(a.quantity * a.unitPrice),
      CONDITION_LABELS[a.condition],
      formatDateID(a.acquisitionDate),
    ]),
    theme: 'striped',
    styles: { fontSize: 7.3, cellPadding: 2, textColor: [15, 23, 42] },
    headStyles: { fillColor: [13, 148, 136], textColor: [255, 255, 255], fontStyle: 'bold' },
    columnStyles: {
      0: { halign: 'center', cellWidth: 9 },
      6: { halign: 'right' },
      7: { halign: 'right' },
      8: { halign: 'right', fontStyle: 'bold' },
    },
  });

  // Table 3: Riwayat Mutasi Antar Dapur
  const afterAssetsY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 140;
  let trfY = afterAssetsY + 10;
  if (trfY > 165) {
    doc.addPage();
    trfY = 18;
  }

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text(`3. Riwayat Pemindahan / Mutasi Aset (${transfers.length} Transaksi)`, 14, trfY);

  if (transfers.length > 0) {
    autoTable(doc, {
      startY: trfY + 3,
      margin: { left: 14, right: 14 },
      head: [[
        'No', 'Tanggal', 'Kode Aset', 'Nama Aset', 'Dari', 'Ke', 'Jenis', 'Qty', 'Petugas', 'Alasan',
      ]],
      body: transfers.map((t, idx) => [
        idx + 1,
        formatDateID(t.transferDate),
        t.assetCode,
        t.assetName,
        getKitchenCode(kitchens, t.fromKitchenId),
        getKitchenCode(kitchens, t.toKitchenId),
        t.transferType === 'penuh' ? 'Penuh' : 'Sebagian',
        `${formatNumber(t.quantity)} ${t.unit}`,
        t.handledBy || '-',
        t.reason || '-',
      ]),
      theme: 'grid',
      styles: { fontSize: 7.3, cellPadding: 2, textColor: [15, 23, 42] },
      headStyles: { fillColor: [30, 41, 59], textColor: [255, 255, 255], fontStyle: 'bold' },
      columnStyles: {
        0: { halign: 'center', cellWidth: 9 },
        7: { halign: 'right' },
      },
    });
  } else {
    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100, 116, 139);
    doc.text('Tidak ada catatan mutasi aset pada periode ini.', 14, trfY + 7);
  }

  // Signature Block
  const finalY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? trfY + 12;
  let sigY = finalY + 14;
  if (sigY > 170) {
    doc.addPage();
    sigY = 24;
  }

  doc.setFontSize(9);
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'normal');
  doc.text(`Mengetahui,`, 30, sigY);
  doc.text(`Disusun oleh,`, pageWidth - 65, sigY);
  doc.setFont('helvetica', 'bold');
  doc.text(`Koordinator SPPG / Dapur MBG`, 30, sigY + 20);
  doc.text(preparedBy || 'Pengelola Inventaris Aset', pageWidth - 65, sigY + 20);
  doc.setDrawColor(148, 163, 184);
  doc.line(30, sigY + 16, 86, sigY + 16);
  doc.line(pageWidth - 65, sigY + 16, pageWidth - 15, sigY + 16);

  // Page numbering
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(7.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(148, 163, 184);
    doc.text(
      `Aset Dapur MBG — Halaman ${i} dari ${pageCount}`,
      pageWidth / 2,
      doc.internal.pageSize.getHeight() - 7,
      { align: 'center' },
    );
  }

  const slugPeriod = periodLabel === 'all' ? 'semua-periode' : periodLabel;
  doc.save(`Laporan-Bulanan-Aset-MBG-${slugPeriod}.pdf`);
}

export function exportSingleTransferPDF(
  transfer: TransferRecord,
  kitchens: Kitchen[],
): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const fromKitchen = kitchens.find((k) => k.id === transfer.fromKitchenId);
  const toKitchen = kitchens.find((k) => k.id === transfer.toKitchenId);

  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 210, 28, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text('BERITA ACARA PEMINDAHAN ASET DAPUR MBG', 14, 13);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(203, 213, 225);
  doc.text(`No. Ref: ${transfer.id.toUpperCase()}  |  Tanggal: ${formatDateID(transfer.transferDate)}`, 14, 21);

  doc.setFillColor(13, 148, 136);
  doc.rect(0, 28, 210, 1.5, 'F');

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(
    'Pada hari ini telah dilaksanakan pemindahan/mutasi aset inventaris antar unit Dapur MBG dengan rincian sebagai berikut:',
    14,
    40,
    { maxWidth: 182 },
  );

  autoTable(doc, {
    startY: 50,
    margin: { left: 14, right: 14 },
    head: [['Atribut', 'Keterangan']],
    body: [
      ['Kode Aset', transfer.assetCode],
      ['Nama Aset', transfer.assetName],
      ['Kategori', CATEGORY_LABELS[transfer.category]],
      ['Jenis Pemindahan', transfer.transferType === 'penuh' ? 'Pindah Penuh (Seluruh Qty)' : 'Pindah Sebagian (Split Qty)'],
      ['Jumlah Dipindahkan', `${formatNumber(transfer.quantity)} ${transfer.unit}`],
      ['Estimasi Nilai Aset', formatRupiah(transfer.quantity * transfer.unitPrice)],
      ['Dapur Asal', fromKitchen ? `${fromKitchen.code} — ${fromKitchen.name}` : transfer.fromKitchenId],
      ['Dapur Tujuan', toKitchen ? `${toKitchen.code} — ${toKitchen.name}` : transfer.toKitchenId],
      ['Petugas Pengelola', transfer.handledBy || '-'],
      ['Alasan / Catatan', transfer.reason || '-'],
    ],
    theme: 'grid',
    headStyles: { fillColor: [30, 41, 59], textColor: [255, 255, 255] },
    columnStyles: { 0: { cellWidth: 55, fontStyle: 'bold' } },
    styles: { fontSize: 9.5, cellPadding: 3.5 },
  });

  const sigY = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 150) + 22;
  doc.setFontSize(9.5);
  doc.text('Yang Menyerahkan (Dapur Asal)', 20, sigY);
  doc.text('Yang Menerima (Dapur Tujuan)', 130, sigY);

  doc.line(20, sigY + 24, 78, sigY + 24);
  doc.line(130, sigY + 24, 188, sigY + 24);

  doc.setFont('helvetica', 'bold');
  doc.text(fromKitchen?.picName || 'PIC Dapur Asal', 20, sigY + 30);
  doc.text(toKitchen?.picName || 'PIC Dapur Tujuan', 130, sigY + 30);

  doc.save(`BA-Mutasi-${transfer.assetCode}-${transfer.transferDate}.pdf`);
}

function buildKitchenFlowRows(transfers: TransferRecord[], kitchens: Kitchen[]) {
  return kitchens.map((k) => {
    const outList = transfers.filter((t) => t.fromKitchenId === k.id);
    const inList = transfers.filter((t) => t.toKitchenId === k.id);
    const outQty = outList.reduce((s, t) => s + t.quantity, 0);
    const inQty = inList.reduce((s, t) => s + t.quantity, 0);
    const outVal = outList.reduce((s, t) => s + t.quantity * t.unitPrice, 0);
    const inVal = inList.reduce((s, t) => s + t.quantity * t.unitPrice, 0);
    return {
      kode: k.code,
      nama: k.name,
      pic: k.picName,
      outCount: outList.length,
      outQty,
      outVal,
      inCount: inList.length,
      inQty,
      inVal,
      netVal: inVal - outVal,
    };
  });
}

function formatAuditTimestamp(ts: TransferRecord['createdAt']): string {
  if (!ts) return '-';
  try {
    const date = typeof ts.toDate === 'function' ? ts.toDate() : null;
    if (!date) return '-';
    return date.toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '-';
  }
}

export function exportTransfersAuditExcel(
  transfers: TransferRecord[],
  kitchens: Kitchen[],
  filterLabel: string,
): void {
  const wb = XLSX.utils.book_new();
  const printDate = new Date().toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  // Sheet 1: Log Audit Mutasi Lengkap
  const logSheetData = [
    ['BUKU LOG AUDIT PEMINDAHAN / MUTASI ASET DAPUR MBG'],
    [`Filter Aktif: ${filterLabel}`, '', `Tanggal Cetak: ${printDate}`],
    [],
    [
      'No',
      'No. Referensi',
      'Tanggal Mutasi',
      'Waktu Input (Server)',
      'Asal Dapur',
      'Tujuan Dapur',
      'Kode Aset',
      'Nama Aset',
      'Jenis / Kategori Aset',
      'Tipe Mutasi',
      'Jumlah',
      'Satuan',
      'Harga Satuan (Rp)',
      'Total Nilai (Rp)',
      'Petugas',
      'Keterangan Mutasi',
    ],
    ...transfers.map((t, idx) => [
      idx + 1,
      t.id.toUpperCase(),
      t.transferDate,
      formatAuditTimestamp(t.createdAt),
      getKitchenLabel(kitchens, t.fromKitchenId),
      getKitchenLabel(kitchens, t.toKitchenId),
      t.assetCode,
      t.assetName,
      CATEGORY_LABELS[t.category],
      t.transferType === 'penuh' ? 'Pindah Penuh' : 'Pindah Sebagian',
      t.quantity,
      t.unit,
      t.unitPrice,
      t.quantity * t.unitPrice,
      t.handledBy || '-',
      t.reason || '-',
    ]),
  ];
  const wsLog = XLSX.utils.aoa_to_sheet(logSheetData);
  wsLog['!cols'] = [
    { wch: 5 }, { wch: 22 }, { wch: 14 }, { wch: 20 }, { wch: 28 },
    { wch: 28 }, { wch: 16 }, { wch: 34 }, { wch: 18 }, { wch: 16 },
    { wch: 10 }, { wch: 10 }, { wch: 18 }, { wch: 18 }, { wch: 20 },
    { wch: 40 },
  ];
  XLSX.utils.book_append_sheet(wb, wsLog, 'Log Audit Mutasi');

  // Sheet 2: Rekap Arus per Dapur
  const flowRows = buildKitchenFlowRows(transfers, kitchens);
  const flowSheetData = [
    ['REKAPITULASI ARUS MUTASI PER DAPUR MBG'],
    [`Filter Aktif: ${filterLabel}`],
    [],
    [
      'Kode Dapur',
      'Nama Dapur MBG',
      'PIC',
      'Transaksi Keluar',
      'Unit Keluar',
      'Nilai Keluar (Rp)',
      'Transaksi Masuk',
      'Unit Masuk',
      'Nilai Masuk (Rp)',
      'Selisih Nilai (Masuk - Keluar)',
    ],
    ...flowRows.map((r) => [
      r.kode,
      r.nama,
      r.pic,
      r.outCount,
      r.outQty,
      r.outVal,
      r.inCount,
      r.inQty,
      r.inVal,
      r.netVal,
    ]),
  ];
  const wsFlow = XLSX.utils.aoa_to_sheet(flowSheetData);
  wsFlow['!cols'] = [
    { wch: 12 }, { wch: 30 }, { wch: 20 }, { wch: 15 }, { wch: 12 },
    { wch: 20 }, { wch: 15 }, { wch: 12 }, { wch: 20 }, { wch: 26 },
  ];
  XLSX.utils.book_append_sheet(wb, wsFlow, 'Rekap Arus Dapur');

  const stamp = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(wb, `Log-Audit-Mutasi-MBG-${stamp}.xlsx`);
}

export function exportTransfersAuditPDF(
  transfers: TransferRecord[],
  kitchens: Kitchen[],
  filterLabel: string,
): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const printDate = new Date().toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 28, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(15);
  doc.setFont('helvetica', 'bold');
  doc.text('BUKU LOG AUDIT PEMINDAHAN ASET DAPUR MBG', 14, 12);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(203, 213, 225);
  doc.text(`Cakupan Filter: ${filterLabel}   |   Tanggal Cetak: ${printDate}`, 14, 20);

  doc.setFillColor(13, 148, 136);
  doc.rect(0, 28, pageWidth, 1.5, 'F');

  const totalQty = transfers.reduce((s, t) => s + t.quantity, 0);
  const totalVal = transfers.reduce((s, t) => s + t.quantity * t.unitPrice, 0);
  const fullCount = transfers.filter((t) => t.transferType === 'penuh').length;
  const splitCount = transfers.length - fullCount;

  const kpis = [
    { label: 'TOTAL TRANSAKSI', value: `${formatNumber(transfers.length)} mutasi` },
    { label: 'TOTAL UNIT DIPINDAH', value: `${formatNumber(totalQty)} unit` },
    { label: 'ESTIMASI NILAI MUTASI', value: formatRupiah(totalVal) },
    { label: 'PENUH / SEBAGIAN', value: `${fullCount} penuh · ${splitCount} sebagian` },
  ];
  const boxWidth = (pageWidth - 28 - 12) / 4;
  kpis.forEach((k, i) => {
    const x = 14 + i * (boxWidth + 4);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(x, 35, boxWidth, 15, 1.5, 1.5, 'FD');
    doc.setTextColor(100, 116, 139);
    doc.setFontSize(7.5);
    doc.setFont('helvetica', 'bold');
    doc.text(k.label, x + 4, 41);
    doc.setTextColor(15, 23, 42);
    doc.setFontSize(10);
    doc.text(k.value, x + 4, 46.8);
  });

  // Table 1: Log Transaksi
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(10.5);
  doc.setFont('helvetica', 'bold');
  doc.text(`1. Rincian Log Pemindahan Aset (${transfers.length} catatan)`, 14, 58);

  autoTable(doc, {
    startY: 61,
    margin: { left: 14, right: 14 },
    head: [[
      'No', 'Tanggal', 'Asal Dapur', 'Tujuan Dapur', 'Jenis Aset', 'Nama & Kode Aset', 'Jumlah', 'Nilai (Rp)', 'Petugas', 'Keterangan Mutasi',
    ]],
    body: transfers.map((t, idx) => [
      idx + 1,
      formatDateID(t.transferDate),
      getKitchenCode(kitchens, t.fromKitchenId),
      getKitchenCode(kitchens, t.toKitchenId),
      CATEGORY_LABELS[t.category],
      `${t.assetName}\n(${t.assetCode} · ${t.transferType === 'penuh' ? 'Penuh' : 'Sebagian'})`,
      `${formatNumber(t.quantity)} ${t.unit}`,
      formatRupiah(t.quantity * t.unitPrice),
      t.handledBy || '-',
      t.reason || '-',
    ]),
    theme: 'grid',
    styles: { fontSize: 7.3, cellPadding: 2, textColor: [15, 23, 42] },
    headStyles: { fillColor: [30, 41, 59], textColor: [255, 255, 255], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles: {
      0: { halign: 'center', cellWidth: 8 },
      6: { halign: 'right' },
      7: { halign: 'right', fontStyle: 'bold' },
    },
  });

  // Table 2: Rekap Arus per Dapur
  const afterLogY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 120;
  let flowY = afterLogY + 10;
  if (flowY > 155) {
    doc.addPage();
    flowY = 18;
  }

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(10.5);
  doc.setFont('helvetica', 'bold');
  doc.text('2. Rekapitulasi Arus Mutasi per Dapur MBG', 14, flowY);

  const flowRows = buildKitchenFlowRows(transfers, kitchens);
  autoTable(doc, {
    startY: flowY + 3,
    margin: { left: 14, right: 14 },
    head: [[
      'Kode', 'Nama Dapur MBG', 'Keluar (Trx)', 'Unit Keluar', 'Nilai Keluar', 'Masuk (Trx)', 'Unit Masuk', 'Nilai Masuk', 'Selisih Nilai',
    ]],
    body: flowRows.map((r) => [
      r.kode,
      r.nama,
      formatNumber(r.outCount),
      formatNumber(r.outQty),
      formatRupiah(r.outVal),
      formatNumber(r.inCount),
      formatNumber(r.inQty),
      formatRupiah(r.inVal),
      formatRupiah(r.netVal),
    ]),
    theme: 'striped',
    styles: { fontSize: 7.5, cellPadding: 2, textColor: [15, 23, 42] },
    headStyles: { fillColor: [13, 148, 136], textColor: [255, 255, 255], fontStyle: 'bold' },
    columnStyles: {
      2: { halign: 'right' },
      3: { halign: 'right' },
      4: { halign: 'right' },
      5: { halign: 'right' },
      6: { halign: 'right' },
      7: { halign: 'right' },
      8: { halign: 'right', fontStyle: 'bold' },
    },
  });

  const sigY = Math.min(
    ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? flowY + 20) + 12,
    176,
  );
  if (sigY > 170) {
    doc.addPage();
  }
  const actualSigY = sigY > 170 ? 24 : sigY;
  doc.setFontSize(9);
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'normal');
  doc.text('Pemeriksa / Auditor,', 30, actualSigY);
  doc.text('Pengelola Inventaris Aset,', pageWidth - 70, actualSigY);
  doc.setDrawColor(148, 163, 184);
  doc.line(30, actualSigY + 16, 86, actualSigY + 16);
  doc.line(pageWidth - 70, actualSigY + 16, pageWidth - 15, actualSigY + 16);

  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(7.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(148, 163, 184);
    doc.text(
      `Log Audit Mutasi Aset Dapur MBG — Halaman ${i} dari ${pageCount}`,
      pageWidth / 2,
      doc.internal.pageSize.getHeight() - 7,
      { align: 'center' },
    );
  }

  const stamp = new Date().toISOString().slice(0, 10);
  doc.save(`Log-Audit-Mutasi-MBG-${stamp}.pdf`);
}

