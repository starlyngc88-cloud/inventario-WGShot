import { useFocusEffect } from 'expo-router';
import { Building2, Check, Plus } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { Button, EmptyState, Input, ScreenHeader } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { friendlyError } from '@/lib/errors';
import { companySchema } from '@/lib/validation';
import { createCompany, getCompanies } from '@/services/api';
import type { Company } from '@/types';

export default function EmpresasScreen() {
  const { company, isPlatformAdmin, switchCompany, refreshCompany } = useAuth();
  const [companies, setCompanies] = useState<Company[]>([]);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    try {
      setCompanies(await getCompanies());
    } catch (err) {
      setError(friendlyError(err));
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const selectCompany = async (target: Company) => {
    if (target.id === company?.company_id) return;
    setError('');
    setMessage('');
    setBusy(true);
    try {
      await switchCompany(target.id);
      setMessage(`Ahora estás en ${target.name}.`);
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  const submit = async () => {
    setError('');
    setMessage('');
    const parsed = companySchema.safeParse({ name });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Nombre inválido');
      return;
    }
    setBusy(true);
    try {
      const created = await createCompany(parsed.data);
      setName('');
      await switchCompany(created.id);
      await load();
      await refreshCompany();
      setMessage(`Empresa "${created.name}" creada.`);
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  if (!isPlatformAdmin) {
    return (
      <View className="flex-1 bg-[#fafaf9]">
        <ScreenHeader title="Empresas" subtitle="Solo administrador principal" />
        <View className="px-5">
          <EmptyState
            icon={<Building2 size={28} color="#a8a29e" />}
            title="Sin acceso"
            subtitle="Solo el administrador principal puede gestionar empresas"
          />
        </View>
      </View>
    );
  }

  return (
    <View className="flex-1 bg-[#fafaf9]">
      <ScreenHeader
        title="Empresas"
        subtitle={company?.company_name ?? 'Administración'}
        right={<Building2 size={22} color="#d97706" />}
      />

      <ScrollView className="flex-1" contentContainerClassName="px-5 pb-10 gap-4">
        <View className="gap-2">
          {companies.map((item) => {
            const active = item.id === company?.company_id;
            return (
              <Pressable
                key={item.id}
                onPress={() => selectCompany(item)}
                disabled={busy}
                accessibilityRole="button"
                className={`flex-row items-center gap-3 rounded-2xl border px-4 py-3 ${
                  active ? 'bg-amber-50 border-amber-200' : 'bg-white border-slate-100'
                }`}>
                <View
                  className={`w-10 h-10 rounded-full items-center justify-center ${
                    active ? 'bg-amber-100' : 'bg-stone-100'
                  }`}>
                  <Building2 size={16} color={active ? '#b45309' : '#78716c'} />
                </View>
                <View className="flex-1">
                  <Text className="text-sm font-semibold text-stone-800" numberOfLines={1}>
                    {item.name}
                  </Text>
                  <Text className="text-xs text-stone-400">
                    {active ? 'Empresa activa' : 'Toca para cambiar'}
                  </Text>
                </View>
                {active ? <Check size={18} color="#b45309" /> : null}
              </Pressable>
            );
          })}
          {companies.length === 0 ? (
            <EmptyState
              icon={<Building2 size={28} color="#a8a29e" />}
              title="Sin empresas"
              subtitle="Crea la primera empresa para empezar"
            />
          ) : null}
        </View>

        <View className="gap-3 bg-white rounded-2xl border border-slate-100 p-4">
          <Input
            label="Nueva empresa"
            value={name}
            onChangeText={setName}
            placeholder="Nombre de la empresa"
          />
          <Button
            title="Crear empresa"
            size="sm"
            icon={<Plus size={16} color="#fff" />}
            busy={busy}
            onPress={submit}
          />
        </View>

        {error ? <Text className="text-sm text-rose-600">{error}</Text> : null}
        {message ? <Text className="text-sm text-emerald-600">{message}</Text> : null}
      </ScrollView>
    </View>
  );
}
