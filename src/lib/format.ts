import { MONTH_NAMES_ID } from '../types';

export function formatRupiah(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(safe);
}

export function formatRupiahCompact(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  if (Math.abs(safe) >= 1_000_000_000) {
    return `Rp ${(safe / 1_000_000_000).toFixed(2).replace('.', ',')} M`;
  }
  if (Math.abs(safe) >= 1_000_000) {
    return `Rp ${(safe / 1_000_000).toFixed(1).replace('.', ',')} jt`;
  }
  if (Math.abs(safe) >= 1_000) {
    return `Rp ${(safe / 1_000).toFixed(0)} rb`;
  }
  return formatRupiah(safe);
}

export function formatNumber(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat('id-ID').format(safe);
}

export function formatDateID(isoDate: string): string {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate || '-';
  const [year, month, day] = isoDate.split('-').map(Number);
  if (!year || !month || !day || month < 1 || month > 12) return isoDate;
  return `${day} ${MONTH_NAMES_ID[month - 1]} ${year}`;
}

export function formatDateShortID(isoDate: string): string {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate || '-';
  const [year, month, day] = isoDate.split('-').map(Number);
  if (!year || !month || !day || month < 1 || month > 12) return isoDate;
  const shortMonth = MONTH_NAMES_ID[month - 1].slice(0, 3);
  return `${day} ${shortMonth} ${year}`;
}

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentMonthYear(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

export function formatMonthYearID(ym: string): string {
  if (!ym || ym === 'all') return 'Semua Periode';
  const [y, m] = ym.split('-').map(Number);
  if (!y || !m || m < 1 || m > 12) return ym;
  return `${MONTH_NAMES_ID[m - 1]} ${y}`;
}

export function sanitizeCode(raw: string, maxLen: number): string {
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, maxLen);
}

export function generateDocId(prefix: string): string {
  const ts = Date.now().toString(36);
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${ts}-${rand}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
}
