import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { CalendarDays, ChevronDown } from 'lucide-react-native';
import { useCallback, useMemo, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Switch,
  Text,
  View,
} from 'react-native';

import { ClientPicker } from '@/components/ClientPicker';
import { Button, IconButton, Input, SegmentedControl } from '@/components/ui';
import { friendlyError } from '@/lib/errors';
import { fmtCOP, fmtDate, parseDateString, toDateString } from '@/lib/format';
import {
  FREQUENCY_OPTIONS,
  FREQUENCY_RATE_LABELS,
  loanScheduleDates,
  projectLoanSchedule,
} from '@/lib/loans';
import { loanSchema } from '@/lib/validation';
import { createLoan, getClients, getLoan, updateLoan } from '@/services/api';
import type { Client, PaymentFrequency } from '@/types';

export default function PrestamoFormScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string }>();
  const editing = Boolean(params.id);

  const [clients, setClients] = useState<Client[]>([]);
  const [client, setClient] = useState<Client | null>(null);
  const [pickerVisible, setPickerVisible] = useState(false);
  const [amount, setAmount] = useState('');
  const [withInterest, setWithInterest] = useState(false);
  const [interestRate, setInterestRate] = useState('');
  const [loanDate, setLoanDate] = useState(toDateString(new Date()));
  const [datePickerVisible, setDatePickerVisible] = useState(false);
  const [pendingDate, setPendingDate] = useState(new Date());
  const [frequency, setFrequency] = useState<PaymentFrequency>('monthly');
  const [installmentCount, setInstallmentCount] = useState('1');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const [clientsData, loan] = await Promise.all([
        getClients(),
        params.id ? getLoan(params.id) : Promise.resolve(null),
      ]);
      setClients(clientsData);
      if (loan) {
        setClient(clientsData.find((c) => c.id === loan.client_id) ?? null);
        setAmount(String(loan.amount));
        setWithInterest(loan.interest_rate > 0);
        setInterestRate(loan.interest_rate > 0 ? String(loan.interest_rate) : '');
        setLoanDate(loan.loan_date);
        setFrequency(loan.payment_frequency ?? 'monthly');
        setInstallmentCount(String(loan.installment_count ?? 1));
        setNotes(loan.notes ?? '');
      }
    } catch (err) {
      setError(friendlyError(err));
    }
  }, [params.id]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const openDatePicker = () => {
    setPendingDate(parseDateString(loanDate));
    setDatePickerVisible(true);
  };

  const onDateChange = (event: DateTimePickerEvent, selected?: Date) => {
    if (Platform.OS === 'android') {
      setDatePickerVisible(false);
      if (event.type === 'set' && selected) setLoanDate(toDateString(selected));
      return;
    }
    if (selected) setPendingDate(selected);
  };

  const confirmDate = () => {
    setLoanDate(toDateString(pendingDate));
    setDatePickerVisible(false);
  };

  const submit = async () => {
    setError('');
    if (!client) {
      setError('Selecciona un cliente');
      return;
    }
    const parsed = loanSchema.safeParse({
      client_id: client.id,
      amount: amount === '' ? 0 : Number(amount),
      interest_rate: withInterest ? Number(interestRate) : 0,
      loan_date: loanDate,
      payment_frequency: frequency,
      installment_count: installmentCount === '' ? 1 : Number(installmentCount),
      notes,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Datos inválidos');
      return;
    }
    setBusy(true);
    try {
      if (editing && params.id) {
        await updateLoan(params.id, parsed.data);
      } else {
        await createLoan(parsed.data);
      }
      Alert.alert('Listo', editing ? 'Préstamo actualizado' : 'Préstamo registrado', [
        { text: 'OK', onPress: () => router.back() },
      ]);
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  const schedulePreview = useMemo(() => {
    const count = Math.max(1, Math.floor(Number(installmentCount) || 1));
    const dates = loanScheduleDates(loanDate, frequency, count);
    const projection = projectLoanSchedule(
      amount === '' ? 0 : Number(amount),
      withInterest ? Number(interestRate) || 0 : 0,
      count,
    );
    return {
      count,
      dates,
      total: projection.totalPayable,
      totalInterest: projection.totalInterest,
      first: projection.periods[0] ?? null,
    };
  }, [loanDate, frequency, installmentCount, amount, withInterest, interestRate]);

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-[#fafaf9]"
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <View className="flex-row items-center px-2 pt-4">
        <IconButton icon={<ChevronDown size={22} color="#1c1917" />} onPress={() => router.back()} />
        <View className="flex-1 mr-2">
          <Text className="text-lg font-bold text-stone-900">
            {editing ? 'Editar préstamo' : 'Nuevo préstamo'}
          </Text>
          <Text className="text-xs text-stone-500">Dinero prestado a un cliente</Text>
        </View>
      </View>

      <ScrollView
        className="flex-1"
        contentContainerClassName="px-5 pb-10 gap-4 pt-2"
        keyboardShouldPersistTaps="handled">
        <View className="gap-1.5">
          <Text className="text-sm font-medium text-stone-700">Cliente *</Text>
          <Pressable
            onPress={() => setPickerVisible(true)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 flex-row items-center justify-between">
            <Text className={client ? 'text-base text-stone-900' : 'text-base text-stone-400'}>
              {client ? client.name : 'Seleccionar cliente...'}
            </Text>
            <ChevronDown size={18} color="#a8a29e" />
          </Pressable>
          {clients.length === 0 ? (
            <Text className="text-xs text-stone-400">
              No hay clientes aún. Créalos en la pestaña Clientes.
            </Text>
          ) : null}
        </View>

        <Input
          label="Monto prestado (COP) *"
          value={amount}
          onChangeText={setAmount}
          keyboardType="numeric"
          placeholder="100000"
        />

        <View className="gap-1.5">
          <Text className="text-sm font-medium text-stone-700">Fecha del préstamo *</Text>
          <Pressable
            onPress={openDatePicker}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 flex-row items-center justify-between">
            <Text className="text-base text-stone-900">{fmtDate(loanDate)}</Text>
            <CalendarDays size={18} color="#a8a29e" />
          </Pressable>
        </View>

        <View className="rounded-xl bg-white border border-slate-100 p-4 gap-2">
          <View className="flex-row items-center justify-between">
            <Text className="text-sm font-medium text-stone-700">Cobrar interés</Text>
            <Switch
              value={withInterest}
              onValueChange={setWithInterest}
              trackColor={{ false: '#e7e5e4', true: '#fbbf24' }}
              thumbColor={withInterest ? '#d97706' : '#f5f5f4'}
            />
          </View>
          {withInterest ? (
            <View className="gap-1">
              <Input
                label={`Interés ${FREQUENCY_RATE_LABELS[frequency]} (%)`}
                value={interestRate}
                onChangeText={setInterestRate}
                keyboardType="numeric"
                placeholder="Ej: 10 = 10%"
              />
              <Text className="text-xs text-stone-400">
                Se calcula sobre el capital pendiente en cada período. Pagar solo intereses no reduce el capital.
              </Text>
            </View>
          ) : (
            <Text className="text-xs text-stone-400">
              Sin interés: el cliente devuelve exactamente lo prestado.
            </Text>
          )}
        </View>

        <View className="rounded-2xl bg-white border border-slate-100 p-4 gap-3">
          <View className="flex-row items-center gap-2">
            <CalendarDays size={18} color="#b45309" />
            <Text className="text-sm font-semibold text-stone-800">Plan de pagos</Text>
          </View>
          <Text className="text-xs text-stone-400">
            Define cada cuánto y en cuántas cuotas pagará el cliente.
          </Text>
          <SegmentedControl options={FREQUENCY_OPTIONS} value={frequency} onChange={setFrequency} />
          <Input
            label="Número de cuotas"
            value={installmentCount}
            onChangeText={setInstallmentCount}
            keyboardType="numeric"
            placeholder="Ej: 6"
          />
          <View className="rounded-xl bg-amber-50 border border-amber-100 p-3 gap-1">
            <Text className="text-sm font-semibold text-amber-800">
              {schedulePreview.count} {schedulePreview.count === 1 ? 'cuota' : 'cuotas'} · primera de{' '}
              {fmtCOP(schedulePreview.first?.amount ?? 0)}
            </Text>
            {schedulePreview.first ? (
              <Text className="text-xs text-amber-700">
                Cuota 1: interés {fmtCOP(schedulePreview.first.interest)} + capital{' '}
                {fmtCOP(schedulePreview.first.capital)}
              </Text>
            ) : null}
            <Text className="text-xs text-amber-700">
              Primera: {fmtDate(schedulePreview.dates[0] ?? loanDate)} · Última:{' '}
              {fmtDate(schedulePreview.dates[schedulePreview.dates.length - 1] ?? loanDate)}
            </Text>
            <Text className="text-xs text-stone-500">
              Interés total proyectado: {fmtCOP(schedulePreview.totalInterest)}
            </Text>
            <Text className="text-xs text-stone-500">
              Total proyectado: {fmtCOP(schedulePreview.total)}
            </Text>
          </View>
        </View>

        <Input
          label="Nota (opcional)"
          value={notes}
          onChangeText={setNotes}
          placeholder="Ej: para mercancía de fin de semana"
          maxLength={300}
        />

        {error ? <Text className="text-sm text-rose-600">{error}</Text> : null}

        <Button
          title={editing ? 'Guardar cambios' : 'Registrar préstamo'}
          busy={busy}
          onPress={submit}
        />
      </ScrollView>

      {Platform.OS === 'android' && datePickerVisible ? (
        <DateTimePicker
          value={pendingDate}
          mode="date"
          display="calendar"
          onChange={onDateChange}
        />
      ) : null}

      <Modal
        visible={Platform.OS === 'ios' && datePickerVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setDatePickerVisible(false)}>
        <View className="flex-1 justify-end bg-black/40">
          <View className="rounded-t-3xl bg-white px-4 pt-4 pb-8">
            <View className="mb-2 flex-row items-center justify-between">
              <Pressable onPress={() => setDatePickerVisible(false)}>
                <Text className="text-sm font-medium text-stone-500">Cancelar</Text>
              </Pressable>
              <Text className="text-base font-semibold text-stone-900">Fecha del préstamo</Text>
              <Pressable onPress={confirmDate}>
                <Text className="text-sm font-semibold text-amber-700">Listo</Text>
              </Pressable>
            </View>
            <DateTimePicker
              value={pendingDate}
              mode="date"
              display="spinner"
              onChange={onDateChange}
            />
          </View>
        </View>
      </Modal>

      <ClientPicker
        visible={pickerVisible}
        clients={clients}
        onSelect={setClient}
        onClose={() => setPickerVisible(false)}
      />
    </KeyboardAvoidingView>
  );
}
