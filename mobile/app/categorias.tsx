import { useRouter } from 'expo-router';
import { ChevronDown, Pencil, Plus, Trash2 } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { FlatList, Text, View } from 'react-native';

import { ConfirmDialog } from '@/components/ConfirmDialog';
import { Button, IconButton, Input } from '@/components/ui';
import { friendlyError } from '@/lib/errors';
import { categorySchema } from '@/lib/validation';
import { createCategory, deleteCategory, getCategories, updateCategory } from '@/services/api';
import type { Category } from '@/types';

export default function CategoriasScreen() {
  const router = useRouter();
  const [categories, setCategories] = useState<Category[]>([]);
  const [name, setName] = useState('');
  const [emoji, setEmoji] = useState('');
  const [editing, setEditing] = useState<Category | null>(null);
  const [deleting, setDeleting] = useState<Category | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      setCategories(await getCategories());
    } catch (err) {
      setError(friendlyError(err));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const startEdit = (cat: Category) => {
    setEditing(cat);
    setName(cat.name);
    setEmoji(cat.emoji ?? '');
  };

  const cancelEdit = () => {
    setEditing(null);
    setName('');
    setEmoji('');
    setError('');
  };

  const submit = async () => {
    setError('');
    const parsed = categorySchema.safeParse({ name, emoji });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Datos inválidos');
      return;
    }
    setBusy(true);
    try {
      if (editing) {
        await updateCategory(editing.id, parsed.data);
      } else {
        await createCategory(parsed.data);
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
      await deleteCategory(deleting.id);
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
      <View className="flex-row items-center px-2 pt-4">
        <IconButton icon={<ChevronDown size={22} color="#1c1917" />} onPress={() => router.back()} />
        <View className="flex-1 mr-2">
          <Text className="text-lg font-bold text-stone-900">Categorías</Text>
          <Text className="text-xs text-stone-500">Organiza tus licores</Text>
        </View>
      </View>

      <View className="px-5 py-4 gap-3">
        <View className="flex-row gap-2">
          <View className="flex-1">
            <Input
              label={editing ? 'Editar categoría' : 'Nueva categoría'}
              value={name}
              onChangeText={setName}
              placeholder="Ej: Whisky"
            />
          </View>
          <View className="w-16">
            <Input label="Emoji" value={emoji} onChangeText={setEmoji} placeholder="🥃" maxLength={8} />
          </View>
        </View>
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
          <Button title="Agregar categoría" size="sm" icon={<Plus size={16} color="#fff" />} busy={busy} onPress={submit} />
        )}
        {error ? <Text className="text-sm text-rose-600">{error}</Text> : null}
      </View>

      <FlatList
        data={categories}
        keyExtractor={(item) => item.id}
        contentContainerClassName="px-5 pb-10"
        renderItem={({ item }) => (
          <View className="flex-row items-center gap-3 py-3 border-b border-slate-100">
            <Text className="text-xl">{item.emoji ?? '🏷️'}</Text>
            <Text className="flex-1 text-sm font-semibold text-stone-800">{item.name}</Text>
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
          <Text className="text-sm text-stone-400 text-center mt-8">
            Aún no hay categorías. Crea la primera.
          </Text>
        }
      />

      <ConfirmDialog
        visible={deleting !== null}
        title="Eliminar categoría"
        message={
          deleting
            ? `¿Eliminar "${deleting.name}"? Los productos de esta categoría quedarán sin categoría.`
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
