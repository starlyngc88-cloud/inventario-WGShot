import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { ChevronDown } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, Switch, Text, View } from 'react-native';

import { ClientPicker } from '@/components/ClientPicker';
import { Button, IconButton, Input } from '@/components/ui';
import { friendlyError } from '@/lib/errors';
import { toDateString } from '@/lib/format';
import { loanSchema } from '@/lib/validation';
import { createLoan, getClients, getLoan, updateLoan } from '@/services/api';
import type { Client } from '@/types';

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
      loan_date: toDateString(new Date()),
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
            <Input
              label="Tasa de interés (%)"
              value={interestRate}
              onChangeText={setInterestRate}
              keyboardType="numeric"
              placeholder="Ej: 20 = 20%"
            />
          ) : (
            <Text className="text-xs text-stone-400">
              Sin interés: el cliente devuelve exactamente lo prestado.
            </Text>
          )}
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

      <ClientPicker
        visible={pickerVisible}
        clients={clients}
        onSelect={setClient}
        onClose={() => setPickerVisible(false)}
      />
    </KeyboardAvoidingView>
  );
}
