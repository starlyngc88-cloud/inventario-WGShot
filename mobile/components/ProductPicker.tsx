import { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { X } from 'lucide-react-native';

import type { ProductWithCategory } from '@/types';

interface ProductPickerProps {
  visible: boolean;
  products: ProductWithCategory[];
  onSelect: (product: ProductWithCategory) => void;
  onClose: () => void;
}

export function ProductPicker({ visible, products, onSelect, onClose }: ProductPickerProps) {
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.brand ?? '').toLowerCase().includes(q),
    );
  }, [products, query]);

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View className="flex-1 bg-[#fafaf9] pt-14 px-5">
        <View className="flex-row items-center gap-3 mb-4">
          <View className="flex-1">
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Buscar producto..."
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
          {filtered.map((p) => (
            <Pressable
              key={p.id}
              onPress={() => {
                onSelect(p);
                onClose();
              }}
              className="py-3 border-b border-slate-100">
              <Text className="text-sm font-semibold text-stone-800">{p.name}</Text>
              <Text className="text-xs text-stone-400">
                {p.presentation_ml} ml · Stock: {p.stock_qty} {p.stock_qty === 1 ? 'botella' : 'botellas'}
              </Text>
            </Pressable>
          ))}
          {filtered.length === 0 ? (
            <Text className="text-sm text-stone-400 text-center mt-8">Sin resultados</Text>
          ) : null}
        </ScrollView>
      </View>
    </Modal>
  );
}
