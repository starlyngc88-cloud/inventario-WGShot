import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { ChevronDown, Tag } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, Switch, Text, View } from 'react-native';

import { Button, IconButton, Input } from '@/components/ui';
import { friendlyError } from '@/lib/errors';
import { productSchema } from '@/lib/validation';
import { createProduct, getCategories, getProduct, updateProduct } from '@/services/api';
import type { Category } from '@/types';

export default function ProductoFormScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string }>();
  const editing = Boolean(params.id);

  const [categories, setCategories] = useState<Category[]>([]);
  const [name, setName] = useState('');
  const [brand, setBrand] = useState('');
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [presentationMl, setPresentationMl] = useState('');
  const [costPrice, setCostPrice] = useState('');
  const [salePrice, setSalePrice] = useState('');
  const [reorderPoint, setReorderPoint] = useState('3');
  const [reorderQty, setReorderQty] = useState('6');
  const [active, setActive] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const cats = await getCategories();
      setCategories(cats);
      if (params.id) {
        const p = await getProduct(params.id);
        setName(p.name);
        setBrand(p.brand ?? '');
        setCategoryId(p.category_id);
        setPresentationMl(String(p.presentation_ml));
        setCostPrice(String(p.cost_price));
        setSalePrice(String(p.sale_price));
        setReorderPoint(String(p.reorder_point));
        setReorderQty(String(p.reorder_qty));
        setActive(p.active);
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
    const parsed = productSchema.safeParse({
      name,
      brand,
      category_id: categoryId,
      presentation_ml: presentationMl,
      cost_price: costPrice,
      sale_price: salePrice,
      reorder_point: reorderPoint,
      reorder_qty: reorderQty,
      active,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Datos inválidos');
      return;
    }
    setBusy(true);
    try {
      if (editing && params.id) {
        await updateProduct(params.id, parsed.data);
      } else {
        await createProduct(parsed.data);
      }
      Alert.alert('Listo', editing ? 'Producto actualizado' : 'Producto creado', [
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
            {editing ? 'Editar producto' : 'Nuevo producto'}
          </Text>
          <Text className="text-xs text-stone-500">Licor</Text>
        </View>
      </View>

      <ScrollView
        className="flex-1"
        contentContainerClassName="px-5 pb-10 gap-4 pt-2"
        keyboardShouldPersistTaps="handled">
        <Input label="Nombre *" value={name} onChangeText={setName} placeholder="Ej: Aguardiente Antioqueño Azul" />
        <Input label="Marca" value={brand} onChangeText={setBrand} placeholder="Opcional" />

        <View className="gap-1.5">
          <View className="flex-row items-center justify-between">
            <Text className="text-sm font-medium text-stone-700">Categoría</Text>
            <Pressable
              onPress={() => router.push('/categorias')}
              className="flex-row items-center gap-1 py-1"
              accessibilityRole="button">
              <Tag size={14} color="#b45309" />
              <Text className="text-xs font-semibold text-amber-700">Crear categoría</Text>
            </Pressable>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerClassName="gap-2">
            <CategoryChip label="Sin categoría" selected={categoryId === null} onPress={() => setCategoryId(null)} />
            {categories.map((c) => (
              <CategoryChip
                key={c.id}
                label={`${c.emoji ?? ''} ${c.name}`.trim()}
                selected={categoryId === c.id}
                onPress={() => setCategoryId(c.id)}
              />
            ))}
          </ScrollView>
        </View>

        <Input
          label="Presentación (ml) *"
          value={presentationMl}
          onChangeText={setPresentationMl}
          keyboardType="numeric"
          placeholder="750"
        />
        <Input
          label="Costo por botella (COP) *"
          value={costPrice}
          onChangeText={setCostPrice}
          keyboardType="numeric"
          placeholder="40000"
        />
        <Input
          label="Precio de venta (COP) *"
          value={salePrice}
          onChangeText={setSalePrice}
          keyboardType="numeric"
          placeholder="55000"
        />
        <View className="flex-row gap-3">
          <View className="flex-1">
            <Input
              label="Punto de reorden"
              value={reorderPoint}
              onChangeText={setReorderPoint}
              keyboardType="numeric"
              placeholder="3"
            />
          </View>
          <View className="flex-1">
            <Input
              label="Cant. a pedir"
              value={reorderQty}
              onChangeText={setReorderQty}
              keyboardType="numeric"
              placeholder="6"
            />
          </View>
        </View>

        <View className="rounded-xl bg-amber-50 border border-amber-100 p-3 gap-1">
          <Text className="text-xs font-semibold text-amber-900">¿Para qué sirven estos campos?</Text>
          <Text className="text-xs text-amber-800">
            Punto de reorden: stock mínimo que te alerta cuándo reponer. Ej: 3 = te avisa cuando queden 3 botellas.
          </Text>
          <Text className="text-xs text-amber-800">
            Cant. a pedir: cuántas botellas sueles pedir al reponer. La app la usa como sugerencia de compra en el
            dashboard.
          </Text>
        </View>

        {editing ? (
          <View className="flex-row items-center justify-between bg-white rounded-2xl border border-slate-100 p-4">
            <Text className="text-sm font-medium text-stone-700">Producto activo</Text>
            <Switch
              value={active}
              onValueChange={setActive}
              trackColor={{ false: '#e7e5e4', true: '#fbbf24' }}
              thumbColor={active ? '#d97706' : '#f5f5f4'}
            />
          </View>
        ) : null}

        {error ? <Text className="text-sm text-rose-600">{error}</Text> : null}

        <Button title={editing ? 'Guardar cambios' : 'Crear producto'} busy={busy} onPress={submit} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function CategoryChip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      className={`px-3.5 py-2 rounded-full border ${selected ? 'bg-amber-600 border-amber-600' : 'bg-white border-slate-200'}`}>
      <Text className={`text-sm font-medium ${selected ? 'text-white' : 'text-stone-600'}`}>{label}</Text>
    </Pressable>
  );
}
