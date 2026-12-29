import { useRouter } from 'expo-router';
import { Tag } from 'lucide-react-native';
import { Pressable, ScrollView, Switch, Text, View } from 'react-native';

import { Input } from '@/components/ui';
import type { Category } from '@/types';

export type ProductFormValues = {
  name: string;
  brand: string;
  categoryId: string | null;
  presentationMl: string;
  costPrice: string;
  salePrice: string;
  reorderPoint: string;
  reorderQty: string;
  active: boolean;
};

export function ProductFormFields({
  values,
  onChange,
  categories,
  showActive,
  showHelp,
}: {
  values: ProductFormValues;
  onChange: <K extends keyof ProductFormValues>(key: K, value: ProductFormValues[K]) => void;
  categories: Category[];
  showActive: boolean;
  showHelp?: boolean;
}) {
  const router = useRouter();

  return (
    <>
      <Input
        label="Nombre *"
        value={values.name}
        onChangeText={(v) => onChange('name', v)}
        placeholder="Ej: Aguardiente Antioqueño Azul"
      />
      <Input label="Marca" value={values.brand} onChangeText={(v) => onChange('brand', v)} placeholder="Opcional" />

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
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2">
          <CategoryChip
            label="Sin categoría"
            selected={values.categoryId === null}
            onPress={() => onChange('categoryId', null)}
          />
          {categories.map((c) => (
            <CategoryChip
              key={c.id}
              label={`${c.emoji ?? ''} ${c.name}`.trim()}
              selected={values.categoryId === c.id}
              onPress={() => onChange('categoryId', c.id)}
            />
          ))}
        </ScrollView>
      </View>

      <Input
        label="Presentación (ml) *"
        value={values.presentationMl}
        onChangeText={(v) => onChange('presentationMl', v)}
        keyboardType="numeric"
        placeholder="750"
      />
      <Input
        label="Costo por botella (COP) *"
        value={values.costPrice}
        onChangeText={(v) => onChange('costPrice', v)}
        keyboardType="numeric"
        placeholder="40000"
      />
      <Input
        label="Precio de venta (COP) *"
        value={values.salePrice}
        onChangeText={(v) => onChange('salePrice', v)}
        keyboardType="numeric"
        placeholder="55000"
      />
      <View className="flex-row gap-3">
        <View className="flex-1">
          <Input
            label="Punto de reorden"
            value={values.reorderPoint}
            onChangeText={(v) => onChange('reorderPoint', v)}
            keyboardType="numeric"
            placeholder="3"
          />
        </View>
        <View className="flex-1">
          <Input
            label="Cant. a pedir"
            value={values.reorderQty}
            onChangeText={(v) => onChange('reorderQty', v)}
            keyboardType="numeric"
            placeholder="6"
          />
        </View>
      </View>

      {showHelp ? (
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
      ) : null}

      {showActive ? (
        <View className="flex-row items-center justify-between bg-white rounded-2xl border border-slate-100 p-4">
          <Text className="text-sm font-medium text-stone-700">Producto activo</Text>
          <Switch
            value={values.active}
            onValueChange={(v) => onChange('active', v)}
            trackColor={{ false: '#e7e5e4', true: '#fbbf24' }}
            thumbColor={values.active ? '#d97706' : '#f5f5f4'}
          />
        </View>
      ) : null}
    </>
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
