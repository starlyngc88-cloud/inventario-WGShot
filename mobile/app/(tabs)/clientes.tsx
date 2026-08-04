import { Pencil, Phone, Plus, Trash2, Users } from 'lucide-react-native';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, Text, View } from 'react-native';

import { ConfirmDialog } from '@/components/ConfirmDialog';
import { Button, EmptyState, IconButton, Input, ScreenHeader } from '@/components/ui';
import { friendlyError } from '@/lib/errors';
import { clientSchema } from '@/lib/validation';
import { createClient, deleteClient, getClients, updateClient } from '@/services/api';
import type { Client } from '@/types';

export default function ClientesScreen() {
  const [clients, setClients] = useState<Client[]>([]);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [notes, setNotes] = useState('');
  const [editing, setEditing] = useState<Client | null>(null);
  const [deleting, setDeleting] = useState<Client | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      setClients(await getClients());
    } catch (err) {
      setError(friendlyError(err));
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const startEdit = (client: Client) => {
    setEditing(client);
    setName(client.name);
    setPhone(client.phone ?? '');
    setEmail(client.email ?? '');
    setNotes(client.notes ?? '');
    setError('');
  };

  const cancelEdit = () => {
    setEditing(null);
    setName('');
    setPhone('');
    setEmail('');
    setNotes('');
    setError('');
  };

  const submit = async () => {
    setError('');
    const parsed = clientSchema.safeParse({ name, phone, email, notes });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Datos inválidos');
      return;
    }
    setBusy(true);
    try {
      if (editing) {
        await updateClient(editing.id, parsed.data);
      } else {
        await createClient(parsed.data);
      }
      cancelEdit();
      await load();
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await deleteClient(deleting.id);
      setDeleting(null);
      await load();
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View className="flex-1 bg-[#fafaf9]">
      <ScreenHeader
        title="Clientes"
        subtitle={`${clients.length} registrados`}
        right={<Users size={22} color="#d97706" />}
      />

      <View className="px-5 pb-4 gap-3">
        <Input
          label={editing ? 'Editar cliente' : 'Nuevo cliente'}
          value={name}
          onChangeText={setName}
          placeholder="Nombre del cliente"
        />
        <View className="flex-row gap-3">
          <View className="flex-1">
            <Input label="Teléfono" value={phone} onChangeText={setPhone} placeholder="Opcional" keyboardType="phone-pad" maxLength={30} />
          </View>
          <View className="flex-1">
            <Input label="Correo" value={email} onChangeText={setEmail} placeholder="Opcional" autoCapitalize="none" keyboardType="email-address" maxLength={100} />
          </View>
        </View>
        <Input label="Notas" value={notes} onChangeText={setNotes} placeholder="Opcional" maxLength={300} />
        {editing ? (
          <View className="flex-row gap-3">
            <View className="flex-1">
              <Button title="Guardar" size="sm" busy={busy} onPress={submit} />
            </View>
            <View className="flex-1">
              <Button title="Cancelar" size="sm" variant="outline" onPress={cancelEdit} />
            </View>
          </View>
        ) : (
          <Button title="Agregar cliente" size="sm" icon={<Plus size={16} color="#fff" />} busy={busy} onPress={submit} />
        )}
        {error ? <Text className="text-sm text-rose-600">{error}</Text> : null}
      </View>

      <FlatList
        data={clients}
        keyExtractor={(item) => item.id}
        contentContainerClassName="px-5 pb-10"
        renderItem={({ item }) => (
          <View className="flex-row items-center gap-3 py-3 border-b border-slate-100">
            <View className="w-10 h-10 rounded-full bg-amber-50 items-center justify-center">
              <Phone size={16} color="#b45309" />
            </View>
            <View className="flex-1 gap-0.5">
              <Text className="text-sm font-semibold text-stone-800" numberOfLines={1}>
                {item.name}
              </Text>
              <Text className="text-xs text-stone-400" numberOfLines={1}>
                {item.phone ? item.phone : item.email ? item.email : 'Sin contacto'}
              </Text>
            </View>
            <IconButton
              icon={<Pencil size={18} color="#57534e" />}
              onPress={() => startEdit(item)}
            />
            <IconButton
              icon={<Trash2 size={18} color="#e11d48" />}
              onPress={() => setDeleting(item)}
            />
          </View>
        )}
        ListEmptyComponent={
          <EmptyState
            icon={<Users size={28} color="#a8a29e" />}
            title="Sin clientes"
            subtitle="Agrega tu primer cliente para asociarlo a las ventas"
          />
        }
      />

      <ConfirmDialog
        visible={deleting !== null}
        title="Eliminar cliente"
        message={
          deleting
            ? `¿Eliminar a "${deleting.name}"? Se conservarán sus ventas registradas.`
            : undefined
        }
        confirmLabel="Eliminar"
        destructive
        busy={busy}
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(null)}
      />
    </View>
  );
}
