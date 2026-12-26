import { fmtDate, parseDateString, toDateString } from '@/lib/format';

export type PeriodPreset = 'day' | 'week' | 'month' | 'year' | 'custom';

export interface Period {
  preset: PeriodPreset;
  from: string;
  to: string;
}

export const PERIOD_OPTIONS: { value: PeriodPreset; label: string }[] = [
  { value: 'day', label: 'Hoy' },
  { value: 'week', label: 'Semana' },
  { value: 'month', label: 'Mes' },
  { value: 'year', label: 'Año' },
  { value: 'custom', label: 'Personalizado' },
];

export const PERIOD_NAMES: Record<PeriodPreset, string> = {
  day: 'Hoy',
  week: 'Semana',
  month: 'Mes',
  year: 'Año',
  custom: 'Personalizado',
};

const MONTH_NAMES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];

function startOfWeek(date: Date): Date {
  const day = date.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + diff);
}

export function dayPeriod(reference = new Date()): Period {
  const value = toDateString(reference);
  return { preset: 'day', from: value, to: value };
}

export function weekPeriod(reference = new Date()): Period {
  const start = startOfWeek(reference);
  const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6);
  return { preset: 'week', from: toDateString(start), to: toDateString(end) };
}

export function monthPeriod(year: number, month: number): Period {
  return {
    preset: 'month',
    from: toDateString(new Date(year, month, 1)),
    to: toDateString(new Date(year, month + 1, 0)),
  };
}

export function currentMonthPeriod(reference = new Date()): Period {
  return monthPeriod(reference.getFullYear(), reference.getMonth());
}

export function yearPeriod(year: number): Period {
  return { preset: 'year', from: `${year}-01-01`, to: `${year}-12-31` };
}

export function currentYearPeriod(reference = new Date()): Period {
  return yearPeriod(reference.getFullYear());
}

export function customPeriod(from: string, to: string): Period {
  return { preset: 'custom', from, to };
}

export function periodForPreset(preset: PeriodPreset, current: Period): Period {
  const today = new Date();
  switch (preset) {
    case 'day':
      return dayPeriod(today);
    case 'week':
      return weekPeriod(today);
    case 'month':
      return currentMonthPeriod(today);
    case 'year':
      return currentYearPeriod(today);
    case 'custom':
      return { ...current, preset: 'custom' };
    default:
      return current;
  }
}

export function shiftPeriod(period: Period, delta: number): Period {
  const start = parseDateString(period.from);
  switch (period.preset) {
    case 'day':
      return dayPeriod(new Date(start.getFullYear(), start.getMonth(), start.getDate() + delta));
    case 'week':
      return weekPeriod(new Date(start.getFullYear(), start.getMonth(), start.getDate() + delta * 7));
    case 'month':
      return monthPeriod(start.getFullYear(), start.getMonth() + delta);
    case 'year':
      return yearPeriod(start.getFullYear() + delta);
    default:
      return period;
  }
}

export function periodLabel(period: Period): string {
  if (period.preset === 'month') {
    const start = parseDateString(period.from);
    return `${MONTH_NAMES[start.getMonth()]} ${start.getFullYear()}`;
  }
  if (period.preset === 'year') return period.from.slice(0, 4);
  if (period.from === period.to) return fmtDate(period.from);
  const from = parseDateString(period.from);
  const to = parseDateString(period.to);
  if (from.getFullYear() === to.getFullYear() && from.getMonth() === to.getMonth()) {
    return `${from.getDate()} – ${fmtDate(period.to)}`;
  }
  return `${fmtDate(period.from)} – ${fmtDate(period.to)}`;
}

export function isCurrentPeriod(period: Period): boolean {
  const today = toDateString(new Date());
  return period.from <= today && today <= period.to;
}
