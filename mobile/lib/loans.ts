import type { LoanPayment } from '@/types';

export function loanTotalPayable(amount: number, interestRate: number): number {
  return amount * (1 + (interestRate ?? 0) / 100);
}

export function loanPaid(payments: LoanPayment[]): number {
  return payments.reduce((sum, p) => sum + (p.amount ?? 0), 0);
}

export function loanOutstanding(
  amount: number,
  interestRate: number,
  payments: LoanPayment[],
): number {
  return Math.max(0, loanTotalPayable(amount, interestRate) - loanPaid(payments));
}
