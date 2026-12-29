import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { ChevronDown } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';

import { EMPTY_LOAN_FORM, LoanFormFields, type LoanFormValues } from '@/components/LoanFormFields';
import { Button, IconButton } from '@/components/ui';
import { friendlyError } from '@/lib/errors';
import { loanSchema } from '@/lib/validation';
import { createLoan, getClients, getLoan, updateLoan } from '@/services/api';
import type { Client } from '@/types';

export default function PrestamoFormScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string }>();
  const editing = Boolean(params.id);

  const [clients, setClients] = useState<Client[]>([]);
  const [form, setForm] = useState<LoanFormValues>(EMPTY_LOAN_FORM);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const update = <K extends keyof LoanFormValues>(key: K, value: LoanFormValues[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
  };

  const load = useCallback(async () => {
    try {
      const [clientsData, loan] = await Promise.all([
        getClients(),
        params.id ? getLoan(params.id) : Promise.resolve(null),
      ]);
      setClients(clientsData);
      if (loan) {
        setForm({
          client: clientsData.find((c) => c.id === loan.client_id) ?? null,
          amount: String(loan.amount),
          withInterest: loan.interest_rate > 0,
          interestRate: loan.interest_rate > 0 ? String(loan.interest_rate) : '',
          interestMode: loan.interest_mode ?? 'anticipado',
          loanDate: loan.loan_date,
          frequency: loan.payment_frequency ?? 'monthly',
          installmentCount: String(loan.installment_count ?? 1),
          notes: loan.notes ?? '',
        });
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

  const submit = async () => {
    setError('');
    if (!form.client) {
      setError('Selecciona un cliente');
      return;
    }
    const parsed = loanSchema.safeParse({
      client_id: form.client.id,
      amount: form.amount === '' ? 0 : Number(form.amount),
      interest_rate: form.withInterest ? Number(form.interestRate) : 0,
      interest_mode: form.withInterest ? form.interestMode : 'anticipado',
      loan_date: form.loanDate,
      payment_frequency: form.frequency,
      installment_count: form.installmentCount === '' ? 1 : Number(form.installmentCount),
      notes: form.notes,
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
        <LoanFormFields values={form} onChange={update} clients={clients} />

        {error ? <Text className="text-sm text-rose-600">{error}</Text> : null}

        <Button
          title={editing ? 'Guardar cambios' : 'Registrar préstamo'}
          busy={busy}
          onPress={submit}
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
