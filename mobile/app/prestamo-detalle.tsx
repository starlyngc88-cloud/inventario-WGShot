import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { AlertCircle, CalendarDays, Check, ChevronLeft, Clock, HandCoins, Pencil, Plus, Trash2 } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';

import { ConfirmDialog } from '@/components/ConfirmDialog';
import { LoanFormFields, type LoanFormValues } from '@/components/LoanFormFields';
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
import { loanPaymentSchema, loanSchema } from '@/lib/validation';
import {
  addLoanPayment,
  deleteLoan,
  deleteLoanPayment,
  getClients,
  getLoan,
  setLoanStatus,
  updateLoan,
  updateLoanPayment,
} from '@/services/api';
import type { Client, InstallmentStatus, LoanPayment, LoanWithClient } from '@/types';

export default function PrestamoDetalleScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id: string }>();

  const [loan, setLoan] = useState<LoanWithClient | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [showAbono, setShowAbono] = useState(false);
  const [abonoAmount, setAbonoAmount] = useState('');
  const [abonoDate, setAbonoDate] = useState(toDateString(new Date()));
  const [abonoNotes, setAbonoNotes] = useState('');
  const [busy, setBusy] = useState(false);

  const [editingPaymentId, setEditingPaymentId] = useState<string | null>(null);
  const [editAmount, setEditAmount] = useState('');
  const [editDate, setEditDate] = useState(toDateString(new Date()));
  const [editNotes, setEditNotes] = useState('');
  const [editBusy, setEditBusy] = useState(false);
  const [editError, setEditError] = useState('');

  const [clients, setClients] = useState<Client[]>([]);
  const [editLoanMode, setEditLoanMode] = useState(false);
  const [loanForm, setLoanForm] = useState<LoanFormValues | null>(null);
  const [loanEditBusy, setLoanEditBusy] = useState(false);
  const [loanEditError, setLoanEditError] = useState('');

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
    setAbonoAmount('');
    setAbonoDate(toDateString(new Date()));
    setAbonoNotes('');
  };

  const clearEditPayment = () => {
    setEditingPaymentId(null);
    setEditAmount('');
    setEditDate(toDateString(new Date()));
    setEditNotes('');
    setEditError('');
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
    setEditAmount(String(payment.amount));
    setEditDate(payment.payment_date);
    setEditNotes(payment.notes ?? '');
    setEditError('');
    setError('');
  };

  const updateLoanForm = <K extends keyof LoanFormValues>(key: K, value: LoanFormValues[K]) => {
    setLoanForm((f) => (f ? { ...f, [key]: value } : f));
  };

  const startEditLoan = async () => {
    if (!loan) return;
    setError('');
    setLoanEditError('');
    setShowAbono(false);
    clearEditPayment();
    setLoanForm({
      client: loan.client ?? null,
      amount: String(loan.amount),
      withInterest: loan.interest_rate > 0,
      interestRate: loan.interest_rate > 0 ? String(loan.interest_rate) : '',
      interestMode: loan.interest_mode ?? 'anticipado',
      loanDate: loan.loan_date,
      frequency: loan.payment_frequency ?? 'monthly',
      installmentCount: String(loan.installment_count ?? 1),
      notes: loan.notes ?? '',
    });
    setEditLoanMode(true);
    try {
      setClients(await getClients());
    } catch (err) {
      setLoanEditError(friendlyError(err));
    }
  };

  const cancelEditLoan = () => {
    setEditLoanMode(false);
    setLoanForm(null);
    setLoanEditError('');
  };

  const submitEditLoan = async () => {
    if (!loan || !loanForm) return;
    setLoanEditError('');
    if (!loanForm.client) {
      setLoanEditError('Selecciona un cliente');
      return;
    }
    const parsed = loanSchema.safeParse({
      client_id: loanForm.client.id,
      amount: loanForm.amount === '' ? 0 : Number(loanForm.amount),
      interest_rate: loanForm.withInterest ? Number(loanForm.interestRate) : 0,
      interest_mode: loanForm.withInterest ? loanForm.interestMode : 'anticipado',
      loan_date: loanForm.loanDate,
      payment_frequency: loanForm.frequency,
      installment_count: loanForm.installmentCount === '' ? 1 : Number(loanForm.installmentCount),
      notes: loanForm.notes,
    });
    if (!parsed.success) {
      setLoanEditError(parsed.error.issues[0]?.message ?? 'Datos inválidos');
      return;
    }
    setLoanEditBusy(true);
    try {
      await updateLoan(loan.id, parsed.data);
      setEditLoanMode(false);
      setLoanForm(null);
      await load();
    } catch (err) {
      setLoanEditError(friendlyError(err));
    } finally {
      setLoanEditBusy(false);
    }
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
      await addLoanPayment(parsed.data);
      resetAbono();
      setShowAbono(false);
      await load();
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  const submitEditPayment = async (paymentId: string) => {
    if (!loan) return;
    setEditError('');
    if (editDate < loan.loan_date) {
      setEditError('La fecha del abono no puede ser anterior al préstamo');
      return;
    }
    const parsed = loanPaymentSchema.safeParse({
      loan_id: loan.id,
      amount: editAmount === '' ? 0 : Number(editAmount),
      payment_date: editDate,
      notes: editNotes,
    });
    if (!parsed.success) {
      setEditError(parsed.error.issues[0]?.message ?? 'Datos inválidos');
      return;
    }
    setEditBusy(true);
    try {
      await updateLoanPayment(paymentId, loan.id, parsed.data);
      clearEditPayment();
      await load();
    } catch (err) {
      setEditError(friendlyError(err));
    } finally {
      setEditBusy(false);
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
        clearEditPayment();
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
  if (__DEV__) {
    console.log(
      '[prestamo-debug]',
      JSON.stringify({
        id: loan.id,
        client: loan.client?.name ?? null,
        amount: loan.amount,
        rate: loan.interest_rate,
        mode: loan.interest_mode,
        loanDate: loan.loan_date,
        totalPaid: ledger.totalPaid,
        interestPaid: ledger.totalInterestPaid,
        capitalPaid: ledger.totalCapitalPaid,
        interestAccrued: ledger.interestAccruedToDate,
        interestPending: ledger.outstandingInterest,
        capitalPending: ledger.outstandingCapital,
        payments: ledger.allocations.map((a) => ({
          date: a.payment.payment_date,
          amount: a.payment.amount,
          interestApplied: a.interestApplied,
          capitalApplied: a.capitalApplied,
          capitalAfter: a.capitalAfter,
        })),
      }),
    );
  }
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
        {!editLoanMode ? (
          <IconButton icon={<Pencil size={20} color="#57534e" />} onPress={startEditLoan} />
        ) : null}
        <IconButton
          icon={<Trash2 size={20} color="#e11d48" />}
          onPress={() => setConfirmDeleteLoan(true)}
        />
      </View>

      <ScrollView
        className="flex-1"
        contentContainerClassName="px-5 pb-10 gap-4 pt-2"
        keyboardShouldPersistTaps="handled">
        {editLoanMode && loanForm ? (
          <View className="gap-4">
            <Text className="text-base font-bold text-stone-900">Editar préstamo</Text>
            <LoanFormFields values={loanForm} onChange={updateLoanForm} clients={clients} />
            {loanEditError ? <Text className="text-sm text-rose-600">{loanEditError}</Text> : null}
            <View className="flex-row gap-3">
              <View className="flex-1">
                <Button title="Cancelar" variant="outline" disabled={loanEditBusy} onPress={cancelEditLoan} />
              </View>
              <View className="flex-1">
                <Button title="Guardar cambios" busy={loanEditBusy} onPress={submitEditLoan} />
              </View>
            </View>
          </View>
        ) : (
          <>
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
            <Text className="text-sm font-semibold text-stone-800">Nuevo abono</Text>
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
            <Button title="Guardar abono" size="sm" busy={busy} onPress={submitAbono} />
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
            sortedPayments.map((p) =>
              editingPaymentId === p.id ? (
                <View
                  key={p.id}
                  className="rounded-2xl bg-white border border-amber-200 p-3 gap-3 my-1">
                  <Text className="text-sm font-semibold text-stone-800">Editar abono</Text>
                  <Input
                    label="Valor del abono (COP) *"
                    value={editAmount}
                    onChangeText={setEditAmount}
                    keyboardType="numeric"
                    placeholder="50000"
                  />
                  <DateField
                    label="Fecha del abono *"
                    value={editDate}
                    onChange={setEditDate}
                    minimumDate={loan.loan_date}
                    modalTitle="Fecha del abono"
                  />
                  <Input
                    label="Nota (opcional)"
                    value={editNotes}
                    onChangeText={setEditNotes}
                    placeholder="Ej: abono en efectivo"
                    maxLength={200}
                  />
                  {editError ? <Text className="text-sm text-rose-600">{editError}</Text> : null}
                  <View className="flex-row gap-3">
                    <View className="flex-1">
                      <Button
                        title="Cancelar"
                        size="sm"
                        variant="outline"
                        disabled={editBusy}
                        onPress={clearEditPayment}
                      />
                    </View>
                    <View className="flex-1">
                      <Button
                        title="Guardar cambios"
                        size="sm"
                        busy={editBusy}
                        onPress={() => submitEditPayment(p.id)}
                      />
                    </View>
                  </View>
                </View>
              ) : (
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
              ),
            )
          )}
        </View>
          </>
        )}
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
