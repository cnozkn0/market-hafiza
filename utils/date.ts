const MONTHS_TR = [
  'Ocak',
  'Şubat',
  'Mart',
  'Nisan',
  'Mayıs',
  'Haziran',
  'Temmuz',
  'Ağustos',
  'Eylül',
  'Ekim',
  'Kasım',
  'Aralık',
];

/** Parse YYYY-MM-DD as local calendar date. */
export function parseISODate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function toISODate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatDateLong(iso: string): string {
  const date = parseISODate(iso);
  return `${date.getDate()} ${MONTHS_TR[date.getMonth()]} ${date.getFullYear()}`;
}

export function formatDateShort(iso: string): string {
  const date = parseISODate(iso);
  return `${date.getDate()} ${MONTHS_TR[date.getMonth()]}`;
}

export function daysAgoLabel(iso: string, now = new Date()): string {
  const target = parseISODate(iso);
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfTarget = new Date(target.getFullYear(), target.getMonth(), target.getDate());
  const diffDays = Math.round(
    (startOfToday.getTime() - startOfTarget.getTime()) / (1000 * 60 * 60 * 24),
  );

  if (diffDays <= 0) return 'Bugün';
  if (diffDays === 1) return '1 gün önce';
  return `${diffDays} gün önce`;
}

export function addMonths(iso: string, months: number): string {
  const date = parseISODate(iso);
  date.setMonth(date.getMonth() + months);
  return toISODate(date);
}

export function daysBefore(iso: string, days: number): string {
  const date = parseISODate(iso);
  date.setDate(date.getDate() - days);
  return toISODate(date);
}

export function todayISO(): string {
  return toISODate(new Date());
}
