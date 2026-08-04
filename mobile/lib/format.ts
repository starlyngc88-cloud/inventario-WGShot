const copFormatter = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  maximumFractionDigits: 0,
});

const qtyFormatter = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 });

function manualCOP(value: number): string {
  const abs = Math.round(Math.abs(value));
  const digits = abs.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${value < 0 ? '-' : ''}$${digits}`;
}

export function fmtCOP(value: number): string {
  if (Number.isNaN(value)) return '$0';
  try {
    return copFormatter.format(value || 0);
  } catch {
    return manualCOP(value || 0);
  }
}

export function fmtQty(value: number): string {
  if (Number.isNaN(value)) return '0';
  try {
    return qtyFormatter.format(value || 0);
  } catch {
    return String(Math.round(value || 0));
  }
}

export function fmtShort(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1_000_000) return `${(value / 1_000_000).toFixed(1).replace('.', ',')}M`;
  if (abs >= 1_000) return `${Math.round(value / 1_000)}k`;
  return String(Math.round(value));
}

const MONTH_LABELS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

export function toDateString(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseDateString(value: string): Date {
  const [y, m, d] = value.split('-').map(Number);
  return new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1);
}

export function monthKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function monthLabel(key: string): string {
  const month = Number(key.split('-')[1]) - 1;
  return MONTH_LABELS[month] ?? key;
}

const DATE_LABELS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

export function fmtDate(value: string): string {
  const [y, m, d] = value.split('-').map(Number);
  if (!y || !m || !d) return value;
  return `${d} ${DATE_LABELS[m - 1] ?? ''} ${y}`;
}
