import { CalendarDays, ChevronDown } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, Switch, Text, View } from 'react-native';

import { ClientPicker } from '@/components/ClientPicker';
import { DateField, Input, SegmentedControl } from '@/components/ui';
import { fmtCOP, fmtDate, toDateString } from '@/lib/format';
import {
  FREQUENCY_OPTIONS,
  FREQUENCY_RATE_LABELS,
  INTEREST_MODE_OPTIONS,
  loanScheduleDates,
  projectLoanSchedule,
} from '@/lib/loans';
import type { Client, InterestMode, PaymentFrequency } from '@/types';

export type LoanClient = Pick<Client, 'id' | 'name'>;

export type LoanFormValues = {
  client: LoanClient | null;
  amount: string;
  withInterest: boolean;
  interestRate: string;
  interestMode: InterestMode;
  loanDate: string;
  frequency: PaymentFrequency;
  installmentCount: string;
  notes: string;
};

export const EMPTY_LOAN_FORM: LoanFormValues = {
  client: null,
  amount: '',
  withInterest: false,
  interestRate: '',
  interestMode: 'anticipado',
  loanDate: toDateString(new Date()),
  frequency: 'monthly',
  installmentCount: '1',
  notes: '',
};

export function LoanFormFields({
  values,
  onChange,
  clients,
}: {
  values: LoanFormValues;
  onChange: <K extends keyof LoanFormValues>(key: K, value: LoanFormValues[K]) => void;
  clients: Client[];
}) {
  const [pickerVisible, setPickerVisible] = useState(false);

  const schedulePreview = useMemo(() => {
    const count = Math.max(1, Math.floor(Number(values.installmentCount) || 1));
    const dates = loanScheduleDates(values.loanDate, values.frequency, count);
    const projection = projectLoanSchedule(
      values.amount === '' ? 0 : Number(values.amount),
      values.withInterest ? Number(values.interestRate) || 0 : 0,
      count,
    );
    return {
      count,
      dates,
      total: projection.totalPayable,
      totalInterest: projection.totalInterest,
      first: projection.periods[0] ?? null,
    };
  }, [values.loanDate, values.frequency, values.installmentCount, values.amount, values.withInterest, values.interestRate]);

  return (
    <>
      <View className="gap-1.5">
        <Text className="text-sm font-medium text-stone-700">Cliente *</Text>
        <Pressable
          onPress={() => setPickerVisible(true)}
          className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 flex-row items-center justify-between">
          <Text className={values.client ? 'text-base text-stone-900' : 'text-base text-stone-400'}>
            {values.client ? values.client.name : 'Seleccionar cliente...'}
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
        value={values.amount}
        onChangeText={(v) => onChange('amount', v)}
        keyboardType="numeric"
        placeholder="100000"
      />

      <DateField
        label="Fecha del préstamo *"
        value={values.loanDate}
        onChange={(v) => onChange('loanDate', v)}
        modalTitle="Fecha del préstamo"
      />

      <View className="rounded-xl bg-white border border-slate-100 p-4 gap-2">
        <View className="flex-row items-center justify-between">
          <Text className="text-sm font-medium text-stone-700">Cobrar interés</Text>
          <Switch
            value={values.withInterest}
            onValueChange={(v) => onChange('withInterest', v)}
            trackColor={{ false: '#e7e5e4', true: '#fbbf24' }}
            thumbColor={values.withInterest ? '#d97706' : '#f5f5f4'}
          />
        </View>
        {values.withInterest ? (
          <View className="gap-3">
            <View className="gap-1.5">
              <Text className="text-sm font-medium text-stone-700">¿Cuándo se cobra el interés?</Text>
              <SegmentedControl
                options={INTEREST_MODE_OPTIONS}
                value={values.interestMode}
                onChange={(v) => onChange('interestMode', v)}
              />
              <Text className="text-xs text-stone-400">
                {values.interestMode === 'anticipado'
                  ? 'Anticipado: se cobra al inicio de cada período (el primer interés desde el día del préstamo).'
                  : 'Vencido: se cobra al cumplirse cada período (al llegar la fecha de cuota).'}
              </Text>
            </View>
            <View className="gap-1">
              <Input
                label={`Interés ${FREQUENCY_RATE_LABELS[values.frequency]} (%)`}
                value={values.interestRate}
                onChangeText={(v) => onChange('interestRate', v)}
                keyboardType="numeric"
                placeholder="Ej: 10 = 10%"
              />
              <Text className="text-xs text-stone-400">
                Se calcula sobre el capital pendiente en cada período. Pagar solo intereses no reduce el capital.
              </Text>
            </View>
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
        <SegmentedControl
          options={FREQUENCY_OPTIONS}
          value={values.frequency}
          onChange={(v) => onChange('frequency', v)}
        />
        <Input
          label="Número de cuotas"
          value={values.installmentCount}
          onChangeText={(v) => onChange('installmentCount', v)}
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
            Primera: {fmtDate(schedulePreview.dates[0] ?? values.loanDate)} · Última:{' '}
            {fmtDate(schedulePreview.dates[schedulePreview.dates.length - 1] ?? values.loanDate)}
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
        value={values.notes}
        onChangeText={(v) => onChange('notes', v)}
        placeholder="Ej: para mercancía de fin de semana"
        maxLength={300}
      />

      <ClientPicker
        visible={pickerVisible}
        clients={clients}
        onSelect={(c) => onChange('client', c)}
        onClose={() => setPickerVisible(false)}
      />
    </>
  );
}
