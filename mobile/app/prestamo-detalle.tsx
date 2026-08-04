import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { ChevronLeft, HandCoins, Pencil, Plus, Trash2 } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';

import { ConfirmDialog } from '@/components/ConfirmDialog';
import { Badge } from '@/components/ui/Badge';
import { Button, IconButton, Input } from '@/components/ui';
import { friendlyError } from '@/lib/errors';
import { fmtCOP, fmtDate, toDateString } from '@/lib/format';
import { loanOutstanding, loanPaid, loanTotalPayable } from '@/lib/loans';
import { loanPaymentSchema } from '@/lib/validation';
import {
  addLoanPayment,
  deleteLoan,
  deleteLoanPayment,
  getLoan,
  setLoanStatus,
} from '@/services/api';
import type { LoanPayment, LoanWithClient } from '@/types';

export default function PrestamoDetalleScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id: string }>();

  const [loan, setLoan] = useState<LoanWithClient | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [showAbono, setShowAbono] = useState(false);
  const [abonoAmount, setAbonoAmount] = useState('');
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

  const submitAbono = async () => {
    if (!loan) return;
    setError('');
    const parsed = loanPaymentSchema.safeParse({
      loan_id: loan.id,
      amount: abonoAmount === '' ? 0 : Number(abonoAmount),
      payment_date: toDateString(new Date()),
      notes: abonoNotes,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Datos inválidos');
      return;
    }
    setBusy(true);
    try {
      await addLoanPayment(parsed.data);
      setAbonoAmount('');
      setAbonoNotes('');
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

  const totalPayable = loanTotalPayable(loan.amount, loan.interest_rate);
  const paid = loanPaid(loan.payments);
  const outstanding = loanOutstanding(loan.amount, loan.interest_rate, loan.payments);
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
          <View className="flex-row items-center gap-2">
            <Badge label={loan.status === 'active' ? 'Activo' : 'Pagado'} tone={loan.status === 'active' ? 'amber' : 'green'} />
            {loan.interest_rate > 0 ? (
              <Badge label={`${loan.interest_rate}% interés`} tone="blue" />
            ) : (
              <Badge label="Sin interés" tone="slate" />
            )}
          </View>
          {loan.notes ? <Text className="text-xs text-stone-500 flex-1 text-right">{loan.notes}</Text> : null}
        </View>

        <View className="flex-row gap-3">
          <DetailCard label="Total a pagar" value={fmtCOP(totalPayable)} />
          <DetailCard label="Abonado" value={fmtCOP(paid)} accent="green" />
          <DetailCard label="Saldo pendiente" value={fmtCOP(outstanding)} accent={outstanding > 0 ? 'amber' : 'green'} />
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
              onPress={() => setShowAbono((s) => !s)}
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
                  <Text className="text-xs text-stone-400">{fmtDate(p.payment_date)}{p.notes ? ` · ${p.notes}` : ''}</Text>
                </View>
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
