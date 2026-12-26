import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { AlertCircle, CalendarDays, Check, ChevronLeft, Clock, HandCoins, Pencil, Plus, Trash2 } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';

import { ConfirmDialog } from '@/components/ConfirmDialog';
import { Badge } from '@/components/ui/Badge';
import { Button, DateField, IconButton, Input } from '@/components/ui';
import { friendlyError } from '@/lib/errors';
import { fmtCOP, fmtDate, toDateString } from '@/lib/format';
import {
  buildLoanLedger,
  FREQUENCY_LABELS,
  FREQUENCY_RATE_LABELS,
  INSTALLMENT_STATUS_META,
  INTEREST_MODE_LABELS,
} from '@/lib/loans';
import { loanPaymentSchema } from '@/lib/validation';
import {
  addLoanPayment,
  deleteLoan,
  deleteLoanPayment,
  getLoan,
  setLoanStatus,
  updateLoanPayment,
} from '@/services/api';
import type { InstallmentStatus, LoanPayment, LoanWithClient } from '@/types';

export default function PrestamoDetalleScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id: string }>();

  const [loan, setLoan] = useState<LoanWithClient | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [showAbono, setShowAbono] = useState(false);
  const [editingPaymentId, setEditingPaymentId] = useState<string | null>(null);
  const [abonoAmount, setAbonoAmount] = useState('');
  const [abonoDate, setAbonoDate] = useState(toDateString(new Date()));
  const [abonoNotes, setAbonoNotes] = useState('');
  const [busy, setBusy] = useState(false);

  const [confirmDeleteLoan, setConfirmDeleteLoan] = useState(false);
  const [deletingPayment, setDeletingPayment] = useState<LoanPayment | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setLoan(await getLoan(params.id));
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setLoading(false);
    }
  }, [params.id]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const resetAbono = () => {
    setEditingPaymentId(null);
    setAbonoAmount('');
    setAbonoDate(toDateString(new Date()));
    setAbonoNotes('');
  };

  const toggleAbonoForm = () => {
    if (showAbono) {
      resetAbono();
      setError('');
    }
    setShowAbono((s) => !s);
  };

  const startEditPayment = (payment: LoanPayment) => {
    setEditingPaymentId(payment.id);
    setAbonoAmount(String(payment.amount));
    setAbonoDate(payment.payment_date);
    setAbonoNotes(payment.notes ?? '');
    setError('');
    setShowAbono(true);
  };

  const cancelEditPayment = () => {
    resetAbono();
    setError('');
  };

  const submitAbono = async () => {
    if (!loan) return;
    setError('');
    if (abonoDate < loan.loan_date) {
      setError('La fecha del abono no puede ser anterior al préstamo');
      return;
    }
    const parsed = loanPaymentSchema.safeParse({
      loan_id: loan.id,
      amount: abonoAmount === '' ? 0 : Number(abonoAmount),
      payment_date: abonoDate,
      notes: abonoNotes,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Datos inválidos');
      return;
    }
    setBusy(true);
    try {
      if (editingPaymentId) {
        await updateLoanPayment(editingPaymentId, loan.id, parsed.data);
      } else {
        await addLoanPayment(parsed.data);
      }
      resetAbono();
      setShowAbono(false);
      await load();
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  const togglePaid = async () => {
    if (!loan) return;
    setBusy(true);
    try {
      await setLoanStatus(loan.id, loan.status === 'active' ? 'paid' : 'active');
      await load();
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  const confirmDeleteLoanFn = async () => {
    setBusy(true);
    try {
      await deleteLoan(params.id);
      setConfirmDeleteLoan(false);
      router.back();
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  const confirmDeletePayment = async () => {
    if (!deletingPayment || !loan) return;
    setBusy(true);
    try {
      await deleteLoanPayment(deletingPayment.id, loan.id);
      if (editingPaymentId === deletingPayment.id) {
        resetAbono();
        setShowAbono(false);
      }
      setDeletingPayment(null);
      await load();
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <View className="flex-1 bg-[#fafaf9] items-center justify-center">
        <ActivityIndicator size="large" color="#d97706" />
      </View>
    );
  }

  if (!loan) {
    return (
      <View className="flex-1 bg-[#fafaf9] items-center justify-center px-8 gap-3">
        <Text className="text-base font-semibold text-stone-800">Préstamo no encontrado</Text>
        <Button title="Volver" onPress={() => router.back()} />
      </View>
    );
  }

  const ledger = buildLoanLedger(loan, loan.payments);
  const allocationByPaymentId = new Map(
    ledger.allocations.map((allocation) => [allocation.payment.id, allocation]),
  );
  const frequency = loan.payment_frequency ?? 'monthly';
  const plannedInstallments = loan.installment_count ?? 1;
  const displayInstallments =
    loan.status === 'paid'
      ? ledger.periods.map((item) => ({ ...item, status: 'paid' as InstallmentStatus }))
      : ledger.periods;
  const nextPayment = loan.status === 'active' ? ledger.nextPayment : null;
  const nextOverdue = nextPayment?.status === 'overdue';
  const nextPartial = nextPayment?.status === 'partial';
  const nextRemaining = nextPayment
    ? Math.max(0, nextPayment.amount - nextPayment.applied)
    : 0;
  const sortedPayments = [...loan.payments].sort((a, b) =>
    a.payment_date === b.payment_date
      ? (a.created_at ?? '').localeCompare(b.created_at ?? '')
      : b.payment_date.localeCompare(a.payment_date),
  );

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-[#fafaf9]"
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <View className="flex-row items-center px-2 pt-4">
        <IconButton icon={<ChevronLeft size={22} color="#1c1917" />} onPress={() => router.back()} />
        <View className="flex-1 mr-2">
          <Text className="text-lg font-bold text-stone-900" numberOfLines={1}>
            {loan.client?.name ?? 'Cliente eliminado'}
          </Text>
          <Text className="text-xs text-stone-500">Préstamo del {fmtDate(loan.loan_date)}</Text>
        </View>
        <IconButton
          icon={<Pencil size={20} color="#57534e" />}
          onPress={() => router.push(`/prestamo-form?id=${loan.id}`)}
        />
        <IconButton
          icon={<Trash2 size={20} color="#e11d48" />}
          onPress={() => setConfirmDeleteLoan(true)}
        />
      </View>

      <ScrollView className="flex-1" contentContainerClassName="px-5 pb-10 gap-4 pt-2">
        <View className="flex-row items-center justify-between">
          <View className="flex-row items-center gap-2 flex-wrap flex-1">
            <Badge label={loan.status === 'active' ? 'Activo' : 'Pagado'} tone={loan.status === 'active' ? 'amber' : 'green'} />
            {loan.interest_rate > 0 ? (
              <Badge
                label={`${loan.interest_rate}% ${FREQUENCY_RATE_LABELS[frequency]}`}
                tone="blue"
              />
            ) : (
              <Badge label="Sin interés" tone="slate" />
            )}
            {loan.interest_rate > 0 ? (
              <Badge
                label={INTEREST_MODE_LABELS[loan.interest_mode ?? 'anticipado']}
                tone="slate"
              />
            ) : null}
            <Badge
              label={`${FREQUENCY_LABELS[frequency]} · ${plannedInstallments} ${plannedInstallments === 1 ? 'cuota' : 'cuotas'}`}
              tone="slate"
            />
          </View>
          {loan.notes ? <Text className="text-xs text-stone-500 flex-1 text-right">{loan.notes}</Text> : null}
        </View>

        <View className="flex-row gap-3">
          <DetailCard
            label="Capital pendiente"
            value={fmtCOP(ledger.outstandingCapital)}
            accent={ledger.outstandingCapital > 0 ? 'amber' : 'green'}
          />
          <DetailCard
            label="Interés pendiente"
            value={fmtCOP(ledger.outstandingInterest)}
            accent={ledger.outstandingInterest > 0 ? 'amber' : 'green'}
          />
          <DetailCard
            label="Saldo pendiente"
            value={fmtCOP(ledger.totalOutstanding)}
            accent={ledger.totalOutstanding > 0 ? 'amber' : 'green'}
          />
        </View>

        <View className="flex-row gap-3">
          <DetailCard label="Capital prestado" value={fmtCOP(loan.amount)} />
          <DetailCard label="Capital pagado" value={fmtCOP(ledger.totalCapitalPaid)} accent="green" />
          <DetailCard label="Interés pagado" value={fmtCOP(ledger.totalInterestPaid)} accent="green" />
        </View>

        <View className="flex-row gap-3">
          <DetailCard label="Abonado total" value={fmtCOP(ledger.totalPaid)} accent="green" />
          <DetailCard label="Interés acumulado" value={fmtCOP(ledger.interestAccruedToDate)} />
        </View>

        <View
          className={`rounded-2xl border p-4 gap-2 ${
            !nextPayment
              ? 'bg-emerald-50 border-emerald-100'
              : nextOverdue
                ? 'bg-rose-50 border-rose-100'
                : nextPartial
                  ? 'bg-amber-50 border-amber-100'
                  : 'bg-sky-50 border-sky-100'
          }`}>
          <View className="flex-row items-center justify-between">
            <View className="flex-row items-center gap-2">
              <CalendarDays
                size={16}
                color={
                  !nextPayment
                    ? '#047857'
                    : nextOverdue
                      ? '#e11d48'
                      : nextPartial
                        ? '#b45309'
                        : '#0369a1'
                }
              />
              <Text
                className={`text-xs font-semibold ${
                  !nextPayment
                    ? 'text-emerald-700'
                    : nextOverdue
                      ? 'text-rose-700'
                      : nextPartial
                        ? 'text-amber-700'
                        : 'text-sky-700'
                }`}>
                {!nextPayment
                  ? 'Préstamo al día'
                  : nextOverdue
                    ? 'Pago vencido'
                    : nextPartial
                      ? 'Capital pendiente'
                      : 'Próximo pago'}
              </Text>
            </View>
            {nextPayment ? (
              <Badge label={INSTALLMENT_STATUS_META[nextPayment.status].label} tone={INSTALLMENT_STATUS_META[nextPayment.status].tone} />
            ) : (
              <Badge label="Pagado" tone="green" />
            )}
          </View>
          {nextPayment ? (
            <View className="gap-1">
              <View className="flex-row items-end justify-between">
                <Text
                  className={`text-lg font-bold ${nextOverdue ? 'text-rose-700' : nextPartial ? 'text-amber-700' : 'text-sky-800'}`}>
                  {fmtDate(nextPayment.due_date)}
                </Text>
                <Text className="text-sm font-bold text-stone-700">{fmtCOP(nextRemaining)}</Text>
              </View>
              <Text className="text-[11px] text-stone-500">
                Interés {fmtCOP(nextPayment.interest)} · Capital {fmtCOP(nextPayment.capitalTarget)}
              </Text>
              {nextPayment.applied > 0 ? (
                <Text className="text-[11px] text-stone-500">
                  Pagado: {fmtCOP(nextPayment.interestPaid)} interés ·{' '}
                  {fmtCOP(nextPayment.capitalPaid)} capital
                </Text>
              ) : null}
            </View>
          ) : (
            <Text className="text-sm text-emerald-700">Capital e intereses al día.</Text>
          )}
        </View>

        <View className="flex-row gap-3">
          <View className="flex-1">
            <Button
              title={loan.status === 'active' ? 'Marcar como pagado' : 'Reabrir préstamo'}
              variant={loan.status === 'active' ? 'success' : 'outline'}
              size="sm"
              busy={busy}
              onPress={togglePaid}
            />
          </View>
          <View className="flex-1">
            <Button
              title="Registrar abono"
              size="sm"
              variant={showAbono ? 'outline' : 'primary'}
              icon={!showAbono ? <Plus size={16} color="#fff" /> : undefined}
              onPress={toggleAbonoForm}
            />
          </View>
        </View>

        {showAbono ? (
          <View className="rounded-2xl bg-white border border-slate-100 p-4 gap-3">
            <Text className="text-sm font-semibold text-stone-800">
              {editingPaymentId ? 'Editar abono' : 'Nuevo abono'}
            </Text>
            <Input
              label="Valor del abono (COP) *"
              value={abonoAmount}
              onChangeText={setAbonoAmount}
              keyboardType="numeric"
              placeholder="50000"
            />
            <DateField
              label="Fecha del abono *"
              value={abonoDate}
              onChange={setAbonoDate}
              minimumDate={loan.loan_date}
              modalTitle="Fecha del abono"
            />
            <Input
              label="Nota (opcional)"
              value={abonoNotes}
              onChangeText={setAbonoNotes}
              placeholder="Ej: abono en efectivo"
              maxLength={200}
            />
            {error ? <Text className="text-sm text-rose-600">{error}</Text> : null}
            <Button
              title={editingPaymentId ? 'Guardar cambios' : 'Guardar abono'}
              size="sm"
              busy={busy}
              onPress={submitAbono}
            />
            {editingPaymentId ? (
              <Button title="Cancelar edición" size="sm" variant="outline" disabled={busy} onPress={cancelEditPayment} />
            ) : null}
          </View>
        ) : null}

        {error && !showAbono ? <Text className="text-sm text-rose-600">{error}</Text> : null}

        <View className="gap-1.5">
          <Text className="text-sm font-semibold text-stone-800">
            Calendario de cuotas ({displayInstallments.length})
          </Text>
          <View className="rounded-2xl bg-white border border-slate-100 overflow-hidden">
            {displayInstallments.map((item, i) => {
              const meta = INSTALLMENT_STATUS_META[item.status];
              const isLast = i === displayInstallments.length - 1;
              return (
                <View
                  key={item.index}
                  className={`flex-row items-center gap-3 px-4 py-3 ${isLast ? '' : 'border-b border-slate-100'}`}>
                  <View className={`w-8 h-8 rounded-full items-center justify-center ${installmentTone(item.status)}`}>
                    <InstallmentIcon status={item.status} />
                  </View>
                  <View className="flex-1 gap-0.5">
                    <Text className="text-sm font-semibold text-stone-800">
                      {item.index <= plannedInstallments
                        ? `Cuota ${item.index} de ${plannedInstallments}`
                        : `Período adicional ${item.index - plannedInstallments}`}
                    </Text>
                    <Text className="text-xs text-stone-400">{fmtDate(item.due_date)}</Text>
                    <Text className="text-[11px] text-stone-400">
                      Capital {fmtCOP(item.capitalTarget)} · Interés {fmtCOP(item.interest)}
                    </Text>
                    {item.applied > 0 ? (
                      <Text className="text-[11px] text-emerald-600">
                        Pagado: {fmtCOP(item.interestPaid)} interés · {fmtCOP(item.capitalPaid)} capital
                      </Text>
                    ) : null}
                  </View>
                  <View className="items-end gap-1">
                    <Text className="text-sm font-bold text-stone-800">{fmtCOP(item.amount)}</Text>
                    <Badge label={meta.label} tone={meta.tone} />
                  </View>
                </View>
              );
            })}
          </View>
          <Text className="text-xs text-stone-400">
            Los abonos se aplican primero a intereses pendientes y luego a capital. Pagar solo intereses no reduce el capital.
          </Text>
        </View>

        <View className="gap-1.5">
          <Text className="text-sm font-semibold text-stone-800">
            Abonos ({sortedPayments.length})
          </Text>
          {sortedPayments.length === 0 ? (
            <View className="rounded-2xl bg-white border border-slate-100 p-4 items-center">
              <HandCoins size={22} color="#a8a29e" />
              <Text className="text-xs text-stone-400 mt-2">
                Aún no hay abonos. Registra el primer pago del cliente.
              </Text>
            </View>
          ) : (
            sortedPayments.map((p) => (
              <View key={p.id} className="flex-row items-center gap-3 py-3 border-b border-slate-100">
                <View className="w-9 h-9 rounded-full bg-emerald-50 items-center justify-center">
                  <HandCoins size={16} color="#047857" />
                </View>
                <View className="flex-1 gap-0.5">
                    <Text className="text-sm font-semibold text-stone-800">{fmtCOP(p.amount)}</Text>
                    <Text className="text-[11px] font-semibold text-stone-500">
                      {abonoAllocationText(allocationByPaymentId.get(p.id))}
                    </Text>
                  <Text className="text-xs text-stone-400">{fmtDate(p.payment_date)}{p.notes ? ` · ${p.notes}` : ''}</Text>
                </View>
                <IconButton
                  icon={<Pencil size={18} color="#57534e" />}
                  onPress={() => startEditPayment(p)}
                />
                <IconButton
                  icon={<Trash2 size={18} color="#e11d48" />}
                  onPress={() => setDeletingPayment(p)}
                />
              </View>
            ))
          )}
        </View>
      </ScrollView>

      <ConfirmDialog
        visible={confirmDeleteLoan}
        title="Eliminar préstamo"
        message={`¿Eliminar este préstamo y sus ${loan.payments.length} abonos? Esta acción no se puede deshacer.`}
        confirmLabel="Eliminar"
        destructive
        busy={busy}
        onConfirm={confirmDeleteLoanFn}
        onCancel={() => setConfirmDeleteLoan(false)}
      />

      <ConfirmDialog
        visible={deletingPayment !== null}
        title="Eliminar abono"
        message={
          deletingPayment
            ? `¿Eliminar el abono de ${fmtCOP(deletingPayment.amount)} del ${fmtDate(deletingPayment.payment_date)}?`
            : undefined
        }
        confirmLabel="Eliminar"
        destructive
        busy={busy}
        onConfirm={confirmDeletePayment}
        onCancel={() => setDeletingPayment(null)}
      />
    </KeyboardAvoidingView>
  );
}

function abonoAllocationText(
  allocation:
    | { interestOnly: boolean; interestApplied: number; capitalApplied: number; capitalAfter: number }
    | undefined,
): string {
  if (!allocation) return '';
  const { interestApplied, capitalApplied, capitalAfter } = allocation;
  if (allocation.interestOnly) {
    return `Interés ${fmtCOP(interestApplied)} · Capital no se reduce · Capital restante ${fmtCOP(capitalAfter)}`;
  }
  if (capitalApplied > 0) {
    return `Interés ${fmtCOP(interestApplied)} · Capital ${fmtCOP(capitalApplied)} · Capital restante ${fmtCOP(capitalAfter)}`;
  }
  return `Sin aplicar · Capital restante ${fmtCOP(capitalAfter)}`;
}

function installmentTone(status: InstallmentStatus): string {
  if (status === 'paid') return 'bg-emerald-50';
  if (status === 'overdue') return 'bg-rose-50';
  if (status === 'next') return 'bg-sky-50';
  return 'bg-amber-50';
}

function InstallmentIcon({ status }: { status: InstallmentStatus }) {
  if (status === 'paid') return <Check size={16} color="#047857" />;
  if (status === 'overdue') return <AlertCircle size={16} color="#e11d48" />;
  return <Clock size={16} color={status === 'next' ? '#0369a1' : '#b45309'} />;
}

function DetailCard({
  label,
  value,
  accent,
}: {
  label: string;
  value: string;
  accent?: 'green' | 'amber';
}) {
  const cardTone =
    accent === 'green' ? 'bg-emerald-50 border-emerald-100' : accent === 'amber' ? 'bg-amber-50 border-amber-100' : 'bg-white border-slate-100';
  const valueTone =
    accent === 'green' ? 'text-emerald-700' : accent === 'amber' ? 'text-amber-700' : 'text-stone-800';
  return (
    <View className={`flex-1 rounded-2xl border p-3 gap-1 ${cardTone}`}>
      <Text className="text-xs font-medium text-stone-500">{label}</Text>
      <Text className={`text-sm font-bold ${valueTone}`} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
        {value}
      </Text>
    </View>
  );
}
