import { parseDateString, toDateString } from '@/lib/format';
import type {
  InstallmentStatus,
  InterestMode,
  Loan,
  LoanInstallment,
  LoanPayment,
  LoanSchedule,
  PaymentFrequency,
} from '@/types';

const EPS = 0.5;
const MAX_PERIODS = 600;

export const FREQUENCY_OPTIONS: { value: PaymentFrequency; label: string }[] = [
  { value: 'weekly', label: 'Semanal' },
  { value: 'biweekly', label: 'Quincenal' },
  { value: 'monthly', label: 'Mensual' },
];

export const FREQUENCY_LABELS: Record<PaymentFrequency, string> = {
  weekly: 'Semanal',
  biweekly: 'Quincenal',
  monthly: 'Mensual',
};

export const FREQUENCY_RATE_LABELS: Record<PaymentFrequency, string> = {
  weekly: 'semanal',
  biweekly: 'quincenal',
  monthly: 'mensual',
};

export const INTEREST_MODE_OPTIONS: { value: InterestMode; label: string }[] = [
  { value: 'anticipado', label: 'Anticipado' },
  { value: 'vencido', label: 'Vencido' },
];

export const INTEREST_MODE_LABELS: Record<InterestMode, string> = {
  anticipado: 'Interés anticipado',
  vencido: 'Interés vencido',
};

export const INSTALLMENT_STATUS_META: Record<
  InstallmentStatus,
  { label: string; tone: 'green' | 'blue' | 'amber' | 'red' }
> = {
  paid: { label: 'Pagada', tone: 'green' },
  partial: { label: 'Parcial', tone: 'amber' },
  next: { label: 'Próxima', tone: 'blue' },
  pending: { label: 'Pendiente', tone: 'amber' },
  overdue: { label: 'Vencida', tone: 'red' },
};

export function roundMoney(value: number): number {
  return Math.round(value);
}

export function addPaymentPeriods(
  dateString: string,
  frequency: PaymentFrequency,
  periods: number,
): string {
  const date = parseDateString(dateString);
  if (frequency === 'weekly' || frequency === 'biweekly') {
    const days = (frequency === 'weekly' ? 7 : 14) * periods;
    date.setDate(date.getDate() + days);
    return toDateString(date);
  }
  const day = date.getDate();
  date.setDate(1);
  date.setMonth(date.getMonth() + periods);
  const lastDay = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  date.setDate(Math.min(day, lastDay));
  return toDateString(date);
}

export function loanScheduleDates(
  loanDate: string,
  frequency: PaymentFrequency,
  installmentCount: number,
): string[] {
  const count = Math.max(1, Math.floor(installmentCount || 1));
  return Array.from({ length: count }, (_, i) =>
    addPaymentPeriods(loanDate, frequency, i + 1),
  );
}

export function loanFinalDueDate(
  loanDate: string,
  frequency: PaymentFrequency,
  installmentCount: number,
): string {
  const dates = loanScheduleDates(loanDate, frequency, installmentCount);
  return dates[dates.length - 1] ?? loanDate;
}

export type LoanScheduleSource = Pick<
  Loan,
  | 'loan_date'
  | 'amount'
  | 'interest_rate'
  | 'due_date'
  | 'payment_frequency'
  | 'installment_count'
  | 'interest_mode'
>;

export type LoanPaymentLike = Pick<LoanPayment, 'id' | 'amount' | 'payment_date'> & {
  created_at?: string | null;
};

function resolveScheduleDates(loan: LoanScheduleSource): string[] {
  const frequency = loan.payment_frequency ?? 'monthly';
  const count = loan.installment_count && loan.installment_count > 0 ? loan.installment_count : 1;
  if (count === 1 && loan.due_date) return [loan.due_date];
  return loanScheduleDates(loan.loan_date, frequency, count);
}

export function loanPaid(payments: LoanPaymentLike[]): number {
  return payments.reduce((sum, p) => sum + (p.amount ?? 0), 0);
}

export interface LoanPeriod {
  index: number;
  due_date: string;
  openingCapital: number;
  interest: number;
  capitalTarget: number;
  amount: number;
  interestPaid: number;
  capitalPaid: number;
  applied: number;
  closingCapital: number;
  status: InstallmentStatus;
}

export interface LoanPaymentAllocation {
  payment: LoanPaymentLike;
  interestApplied: number;
  capitalApplied: number;
  interestOnly: boolean;
  capitalAfter: number;
}

export interface LoanLedger {
  periods: LoanPeriod[];
  allocations: LoanPaymentAllocation[];
  totalPaid: number;
  totalInterestAccrued: number;
  totalInterestPaid: number;
  totalCapitalPaid: number;
  interestAccruedToDate: number;
  outstandingCapital: number;
  outstandingInterest: number;
  totalOutstanding: number;
  projectedInterest: number;
  nextPayment: LoanPeriod | null;
}

interface MutablePeriod {
  index: number;
  due_date: string;
  openingCapital: number;
  interest: number;
  capitalTarget: number;
  interestPaid: number;
  capitalPaid: number;
  closingCapital: number;
  accrued: boolean;
}

interface InterestBucket {
  periodIndex: number;
  remaining: number;
}

type LedgerEvent =
  | { kind: 'accrue'; date: string; periodIndex: number; tie: string }
  | { kind: 'payment'; date: string; payment: LoanPaymentLike; tie: string };

function sortPayments(payments: LoanPaymentLike[]): LoanPaymentLike[] {
  return [...payments].sort((a, b) =>
    a.payment_date === b.payment_date
      ? (a.created_at ?? '').localeCompare(b.created_at ?? '') || a.id.localeCompare(b.id)
      : a.payment_date.localeCompare(b.payment_date),
  );
}

function buildPeriodDates(loan: LoanScheduleSource, payments: LoanPaymentLike[]): string[] {
  const frequency = loan.payment_frequency ?? 'monthly';
  const dates = resolveScheduleDates(loan);
  const today = toDateString(new Date());
  const lastPaymentDate = payments.reduce(
    (max, payment) => (payment.payment_date > max ? payment.payment_date : max),
    '',
  );
  const horizon = lastPaymentDate > today ? lastPaymentDate : today;

  while (dates.length < MAX_PERIODS && dates[dates.length - 1] < horizon) {
    dates.push(addPaymentPeriods(dates[dates.length - 1], frequency, 1));
  }
  if (dates.length < MAX_PERIODS && dates[dates.length - 1] <= today) {
    dates.push(addPaymentPeriods(dates[dates.length - 1], frequency, 1));
  }
  return dates;
}

function fixedCapitalTargets(amount: number, plannedPeriods: number): number[] {
  const base = roundMoney(amount / plannedPeriods);
  const targets: number[] = [];
  let assigned = 0;
  for (let i = 0; i < plannedPeriods; i += 1) {
    const target = i === plannedPeriods - 1 ? roundMoney(amount - assigned) : base;
    targets.push(Math.max(0, target));
    assigned += target;
  }
  return targets;
}

export function buildLoanLedger(
  loan: LoanScheduleSource,
  payments: LoanPaymentLike[],
): LoanLedger {
  const amount = Math.max(0, loan.amount ?? 0);
  const rate = Math.max(0, loan.interest_rate ?? 0) / 100;
  const mode: InterestMode = loan.interest_mode ?? 'anticipado';
  const plannedPeriods =
    loan.installment_count && loan.installment_count > 0
      ? Math.max(1, Math.floor(loan.installment_count))
      : 1;
  const orderedPayments = sortPayments(payments);
  const dates = buildPeriodDates(loan, orderedPayments);
  const capitalTargets = fixedCapitalTargets(amount, plannedPeriods);
  const today = toDateString(new Date());

  const periods: MutablePeriod[] = dates.map((dueDate, index) => ({
    index: index + 1,
    due_date: dueDate,
    openingCapital: 0,
    interest: 0,
    capitalTarget: index < plannedPeriods ? capitalTargets[index] ?? 0 : 0,
    interestPaid: 0,
    capitalPaid: 0,
    closingCapital: 0,
    accrued: false,
  }));

  const accrueDate = (index: number): string => {
    if (mode === 'vencido') return periods[index].due_date;
    return index === 0 ? loan.loan_date : periods[index - 1].due_date;
  };

  const snappedPaymentDate = (paymentDate: string): string => {
    if (mode === 'vencido') return paymentDate;
    let lastDueIndex = -1;
    for (let i = 0; i < dates.length; i += 1) {
      if (dates[i] <= paymentDate) lastDueIndex = i;
      else break;
    }
    if (lastDueIndex >= 0) return dates[lastDueIndex];
    return dates[0] ?? paymentDate;
  };

  const events: LedgerEvent[] = [
    ...periods.map((_, index) => ({
      kind: 'accrue' as const,
      date: accrueDate(index),
      periodIndex: index,
      tie: '',
    })),
    ...orderedPayments.map((payment) => ({
      kind: 'payment' as const,
      date: snappedPaymentDate(payment.payment_date),
      payment,
      tie: `${payment.created_at ?? ''}|${payment.id}`,
    })),
  ];

  events.sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    if (a.kind !== b.kind) {
      if (mode === 'anticipado') {
        const isInception = a.date === loan.loan_date;
        if (isInception) return a.kind === 'accrue' ? -1 : 1;
        return a.kind === 'accrue' ? 1 : -1;
      }
      return a.kind === 'accrue' ? -1 : 1;
    }
    return a.tie.localeCompare(b.tie);
  });

  let outstandingCapital = amount;
  let totalInterestAccrued = 0;
  let totalInterestPaid = 0;
  let totalCapitalPaid = 0;
  let interestAccruedToDate: number | null = null;
  let lastAccruedIndex = -1;
  const interestBuckets: InterestBucket[] = [];
  const allocations: LoanPaymentAllocation[] = [];

  const accruePeriod = (index: number) => {
    const period = periods[index];
    if (!period || period.accrued) return;
    const openingCapital = outstandingCapital;
    const interest = roundMoney(openingCapital * rate);
    period.openingCapital = roundMoney(openingCapital);
    period.interest = interest;
    period.capitalTarget = Math.min(period.capitalTarget, roundMoney(openingCapital));
    period.closingCapital = roundMoney(outstandingCapital);
    period.accrued = true;
    totalInterestAccrued += interest;
    if (interest > EPS) interestBuckets.push({ periodIndex: index, remaining: interest });
    if (index > lastAccruedIndex) lastAccruedIndex = index;
  };

  for (const event of events) {
    if (interestAccruedToDate === null && event.date > today) {
      interestAccruedToDate = totalInterestAccrued;
    }

    if (event.kind === 'accrue') {
      accruePeriod(event.periodIndex);
      continue;
    }

    if (mode === 'vencido') {
      const paymentDate = event.payment.payment_date;
      let lastDueIndex = -1;
      for (let i = 0; i < dates.length; i += 1) {
        if (dates[i] <= paymentDate) lastDueIndex = i;
        else break;
      }
      for (let i = 0; i <= lastDueIndex; i += 1) accruePeriod(i);
      if (interestBuckets.length === 0 && lastDueIndex + 1 < periods.length) {
        accruePeriod(lastDueIndex + 1);
      }
    }

    let left = event.payment.amount ?? 0;
    let interestApplied = 0;
    let capitalApplied = 0;

    while (left > EPS && interestBuckets.length > 0) {
      const bucket = interestBuckets[0];
      const take = Math.min(left, bucket.remaining);
      bucket.remaining -= take;
      periods[bucket.periodIndex].interestPaid += take;
      left -= take;
      interestApplied += take;
      if (bucket.remaining <= EPS) interestBuckets.shift();
    }

    if (left > EPS && outstandingCapital > EPS) {
      const take = Math.min(left, outstandingCapital);
      outstandingCapital -= take;
      left -= take;
      capitalApplied += take;
      const attributionIndex = lastAccruedIndex >= 0 ? lastAccruedIndex : 0;
      const attributed = periods[attributionIndex];
      if (attributed) {
        attributed.capitalPaid += take;
        attributed.closingCapital = roundMoney(outstandingCapital);
      }
    }

    totalInterestPaid += interestApplied;
    totalCapitalPaid += capitalApplied;

    allocations.push({
      payment: event.payment,
      interestApplied: roundMoney(interestApplied),
      capitalApplied: roundMoney(capitalApplied),
      interestOnly: capitalApplied <= EPS && interestApplied > EPS,
      capitalAfter: roundMoney(outstandingCapital),
    });
  }

  if (interestAccruedToDate === null) interestAccruedToDate = totalInterestAccrued;

  const resultPeriods: LoanPeriod[] = periods.map((period) => {
    const applied = period.interestPaid + period.capitalPaid;
    const interestCovered = period.interestPaid >= period.interest - EPS;
    const capitalCovered =
      period.capitalTarget <= EPS || period.capitalPaid >= period.capitalTarget - EPS;
    let status: InstallmentStatus;
    if (interestCovered && capitalCovered) {
      status = 'paid';
    } else if (!interestCovered && period.due_date < today) {
      status = 'overdue';
    } else if (applied > EPS) {
      status = 'partial';
    } else if (period.due_date < today) {
      status = 'overdue';
    } else {
      status = 'pending';
    }
    return {
      index: period.index,
      due_date: period.due_date,
      openingCapital: period.openingCapital,
      interest: period.interest,
      capitalTarget: period.capitalTarget,
      amount: roundMoney(period.interest + period.capitalTarget),
      interestPaid: roundMoney(period.interestPaid),
      capitalPaid: roundMoney(period.capitalPaid),
      applied: roundMoney(applied),
      closingCapital: period.closingCapital,
      status,
    };
  });

  const firstUnpaid = resultPeriods.find((period) => period.status !== 'paid');
  if (firstUnpaid && firstUnpaid.status === 'pending') firstUnpaid.status = 'next';

  const finalOutstandingCapital = roundMoney(Math.max(0, outstandingCapital));
  const outstandingInterest = roundMoney(
    Math.max(0, (interestAccruedToDate ?? 0) - totalInterestPaid),
  );

  return {
    periods: resultPeriods,
    allocations,
    totalPaid: roundMoney(loanPaid(orderedPayments)),
    totalInterestAccrued: roundMoney(totalInterestAccrued),
    totalInterestPaid: roundMoney(totalInterestPaid),
    totalCapitalPaid: roundMoney(totalCapitalPaid),
    interestAccruedToDate: roundMoney(interestAccruedToDate ?? 0),
    outstandingCapital: finalOutstandingCapital,
    outstandingInterest,
    totalOutstanding: roundMoney(finalOutstandingCapital + outstandingInterest),
    projectedInterest: roundMoney(totalInterestAccrued - totalInterestPaid),
    nextPayment: firstUnpaid ?? null,
  };
}

export function loanOutstanding(
  loan: LoanScheduleSource,
  payments: LoanPaymentLike[],
): number {
  return buildLoanLedger(loan, payments).totalOutstanding;
}

export function buildLoanSchedule(
  loan: LoanScheduleSource,
  payments: LoanPaymentLike[],
): LoanSchedule {
  const ledger = buildLoanLedger(loan, payments);
  const installments: LoanInstallment[] = ledger.periods.map((period) => ({
    index: period.index,
    due_date: period.due_date,
    amount: period.amount,
    applied: period.applied,
    status: period.status,
  }));
  const next = ledger.nextPayment;
  return {
    installments,
    totalPayable: ledger.totalOutstanding,
    totalPaid: ledger.totalPaid,
    nextPayment: next
      ? {
          index: next.index,
          due_date: next.due_date,
          amount: next.amount,
          applied: next.applied,
          status: next.status,
        }
      : null,
  };
}

export interface ProjectedLoanPeriod {
  index: number;
  openingCapital: number;
  interest: number;
  capital: number;
  amount: number;
}

export interface ProjectedLoan {
  periods: ProjectedLoanPeriod[];
  totalInterest: number;
  totalPayable: number;
}

export function projectLoanSchedule(
  amount: number,
  interestRate: number,
  installmentCount: number,
): ProjectedLoan {
  const count = Math.max(1, Math.floor(installmentCount || 1));
  const rate = Math.max(0, interestRate ?? 0) / 100;
  const capitalTargets = fixedCapitalTargets(Math.max(0, amount), count);
  let outstanding = Math.max(0, amount);
  let totalInterest = 0;
  const periods: ProjectedLoanPeriod[] = [];

  for (let i = 0; i < count; i += 1) {
    const openingCapital = outstanding;
    const interest = roundMoney(openingCapital * rate);
    const capital = Math.min(outstanding, capitalTargets[i] ?? 0);
    periods.push({
      index: i + 1,
      openingCapital: roundMoney(openingCapital),
      interest,
      capital,
      amount: roundMoney(interest + capital),
    });
    totalInterest += interest;
    outstanding = Math.max(0, outstanding - capital);
  }

  return {
    periods,
    totalInterest: roundMoney(totalInterest),
    totalPayable: roundMoney(Math.max(0, amount) + totalInterest),
  };
}
