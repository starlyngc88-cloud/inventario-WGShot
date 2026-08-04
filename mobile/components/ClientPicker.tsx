import { X } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import type { Client } from '@/types';

interface ClientPickerProps {
  visible: boolean;
  clients: Client[];
  onSelect: (client: Client) => void;
  onClose: () => void;
}

export function ClientPicker({ visible, clients, onSelect, onClose }: ClientPickerProps) {
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return clients;
    return clients.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.phone ?? '').toLowerCase().includes(q),
    );
  }, [clients, query]);

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View className="flex-1 bg-[#fafaf9] pt-14 px-5">
        <View className="flex-row items-center gap-3 mb-4">
          <View className="flex-1">
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Buscar cliente..."
              placeholderTextColor="#a8a29e"
              autoFocus
              className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-base text-stone-900"
            />
          </View>
          <Pressable
            onPress={onClose}
            className="w-11 h-11 items-center justify-center rounded-xl bg-stone-100">
            <X size={20} color="#1c1917" />
          </Pressable>
        </View>
        <ScrollView keyboardShouldPersistTaps="handled">
          {filtered.length === 0 ? (
            <View className="items-center mt-10 px-6">
              <Text className="text-sm text-stone-400 text-center">
                {clients.length === 0
                  ? 'Aún no hay clientes. Créalos en la pestaña Clientes.'
                  : 'Sin resultados'}
              </Text>
            </View>
          ) : (
            filtered.map((c) => (
              <Pressable
                key={c.id}
                onPress={() => {
                  onSelect(c);
                  onClose();
                }}
                className="py-3 border-b border-slate-100">
                <Text className="text-sm font-semibold text-stone-800">{c.name}</Text>
                <Text className="text-xs text-stone-400">
                  {c.phone ? c.phone : ''}
                  {c.phone && c.email ? ' · ' : ''}
                  {c.email ? c.email : ''}
                </Text>
              </Pressable>
            ))
          )}
        </ScrollView>
      </View>
    </Modal>
  );
}
