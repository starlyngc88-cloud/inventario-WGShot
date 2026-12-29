import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowDownCircle, ArrowUpCircle, ChevronLeft, Pencil, Scale, Trash2 } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';

import { ConfirmDialog } from '@/components/ConfirmDialog';
import { MovementItem } from '@/components/MovementItem';
import { ProductFormFields, type ProductFormValues } from '@/components/ProductFormFields';
import { StockBadge } from '@/components/StockBadge';
import { Button, Card, EmptyState, IconButton, PeriodFilter, ScreenHeader } from '@/components/ui';
import { friendlyError } from '@/lib/errors';
import { fmtCOP, fmtQty } from '@/lib/format';
import { currentMonthPeriod, type Period } from '@/lib/period';
import { productSchema } from '@/lib/validation';
import { deleteProduct, getCategories, getProduct, getProductMovements, updateProduct } from '@/services/api';
import type { Category, MovementWithProduct, ProductWithCategory } from '@/types';

export default function ProductoDetalleScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id: string }>();
  const [product, setProduct] = useState<ProductWithCategory | null>(null);
  const [movements, setMovements] = useState<MovementWithProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);

  const [period, setPeriod] = useState<Period>(() => currentMonthPeriod());

  const [categories, setCategories] = useState<Category[]>([]);
  const [editMode, setEditMode] = useState(false);
  const [form, setForm] = useState<ProductFormValues | null>(null);
  const [editBusy, setEditBusy] = useState(false);
  const [editError, setEditError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [p, mvs] = await Promise.all([
        getProduct(params.id),
        getProductMovements(params.id, { from: period.from, to: period.to }),
      ]);
      setProduct(p);
      setMovements(mvs);
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setLoading(false);
    }
  }, [params.id, period.from, period.to]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const updateForm = <K extends keyof ProductFormValues>(key: K, value: ProductFormValues[K]) => {
    setForm((f) => (f ? { ...f, [key]: value } : f));
  };

  const startEdit = async () => {
    if (!product) return;
    setEditError('');
    setError('');
    setForm({
      name: product.name,
      brand: product.brand ?? '',
      categoryId: product.category_id,
      presentationMl: String(product.presentation_ml),
      costPrice: String(product.cost_price),
      salePrice: String(product.sale_price),
      reorderPoint: String(product.reorder_point),
      reorderQty: String(product.reorder_qty),
      active: product.active,
    });
    setEditMode(true);
    try {
      setCategories(await getCategories());
    } catch (err) {
      setEditError(friendlyError(err));
    }
  };

  const cancelEdit = () => {
    setEditMode(false);
    setForm(null);
    setEditError('');
  };

  const submitEdit = async () => {
    if (!form) return;
    setEditError('');
    const parsed = productSchema.safeParse({
      name: form.name,
      brand: form.brand,
      category_id: form.categoryId,
      presentation_ml: form.presentationMl,
      cost_price: form.costPrice,
      sale_price: form.salePrice,
      reorder_point: form.reorderPoint,
      reorder_qty: form.reorderQty,
      active: form.active,
    });
    if (!parsed.success) {
      setEditError(parsed.error.issues[0]?.message ?? 'Datos inválidos');
      return;
    }
    setEditBusy(true);
    try {
      await updateProduct(params.id, parsed.data);
      setEditMode(false);
      setForm(null);
      await load();
    } catch (err) {
      setEditError(friendlyError(err));
    } finally {
      setEditBusy(false);
    }
  };

  const confirmDeactivate = async () => {
    setBusy(true);
    try {
      await deleteProduct(params.id);
      setConfirmDelete(false);
      router.back();
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <View className="flex-1 bg-[#fafaf9] items-center justify-center">
        <Text className="text-stone-400">Cargando...</Text>
      </View>
    );
  }

  if (error && !product) {
    return (
      <View className="flex-1 bg-[#fafaf9]">
        <View className="px-2 pt-4">
          <IconButton icon={<ChevronLeft size={24} color="#1c1917" />} onPress={() => router.back()} />
        </View>
        <EmptyState icon={<Text>🍾</Text>} title="No se pudo cargar" subtitle={error} />
      </View>
    );
  }

  if (!product) return null;

  const marginPerBottle = product.sale_price - product.cost_price;
  const marginPct = product.sale_price > 0 ? (marginPerBottle / product.sale_price) * 100 : 0;

  const goMovimiento = (type: string) =>
    router.push({ pathname: '/movimiento-form', params: { type, product_id: product.id } });

  return (
    <View className="flex-1 bg-[#fafaf9]">
      <View className="px-2 pt-4 flex-row items-center">
        <IconButton icon={<ChevronLeft size={24} color="#1c1917" />} onPress={() => router.back()} />
        <View className="flex-1" />
        {!editMode ? <IconButton icon={<Pencil size={20} color="#57534e" />} onPress={startEdit} /> : null}
      </View>

      <ScrollView contentContainerClassName="px-5 pb-10" className="flex-1" keyboardShouldPersistTaps="handled">
        {editMode && form ? (
          <View className="gap-4">
            <ScreenHeader title="Editar producto" subtitle="Los cambios se guardan en este producto" />
            <ProductFormFields values={form} onChange={updateForm} categories={categories} showActive showHelp />
            {editError ? <Text className="text-sm text-rose-600">{editError}</Text> : null}
            <View className="flex-row gap-3">
              <View className="flex-1">
                <Button title="Cancelar" variant="outline" disabled={editBusy} onPress={cancelEdit} />
              </View>
              <View className="flex-1">
                <Button title="Guardar cambios" busy={editBusy} onPress={submitEdit} />
              </View>
            </View>
          </View>
        ) : (
          <>
        <ScreenHeader
          title={product.name}
          subtitle={product.brand ? `${product.brand} · ${product.presentation_ml} ml` : `${product.presentation_ml} ml`}
        />

        <Card className="gap-3">
          <View className="flex-row items-center justify-between">
            <Text className="text-sm text-stone-500">
              {product.categories ? `${product.categories.emoji ?? ''} ${product.categories.name}` : 'Sin categoría'}
            </Text>
            <StockBadge stock={product.stock_qty} reorderPoint={product.reorder_point} />
          </View>
          <View className="flex-row items-end justify-between">
            <Text className="text-3xl font-bold text-stone-900">
              {fmtQty(product.stock_qty)}
              <Text className="text-base font-medium text-stone-400"> botellas</Text>
            </Text>
            <Text className="text-xs text-stone-400">Reorden en {product.reorder_point}</Text>
          </View>

          <View className="h-px bg-slate-100 my-1" />

          <View className="flex-row gap-2">
            <View className="flex-1">
              <Text className="text-xs text-stone-400">Costo</Text>
              <Text className="text-sm font-semibold text-stone-700" numberOfLines={1} adjustsFontSizeToFit>
                {fmtCOP(product.cost_price)}
              </Text>
            </View>
            <View className="flex-1">
              <Text className="text-xs text-stone-400">Venta</Text>
              <Text className="text-sm font-semibold text-stone-700" numberOfLines={1} adjustsFontSizeToFit>
                {fmtCOP(product.sale_price)}
              </Text>
            </View>
            <View className="flex-1 items-end">
              <Text className="text-xs text-stone-400">Ganancia / botella</Text>
              <Text className="text-sm font-bold text-emerald-600" numberOfLines={1} adjustsFontSizeToFit>
                {fmtCOP(marginPerBottle)}{' '}
                <Text className="text-xs text-stone-400">({marginPct.toFixed(0)}%)</Text>
              </Text>
            </View>
          </View>
        </Card>

        <View className="flex-row gap-3 mt-4">
          <View className="flex-1">
            <Button
              title="Entrada"
              variant="success"
              size="sm"
              icon={<ArrowDownCircle size={16} color="#fff" />}
              onPress={() => goMovimiento('purchase')}
            />
          </View>
          <View className="flex-1">
            <Button
              title="Salida"
              variant="destructive"
              size="sm"
              icon={<ArrowUpCircle size={16} color="#fff" />}
              onPress={() => goMovimiento('sale')}
            />
          </View>
          <View className="flex-1">
            <Button
              title="Ajuste"
              variant="outline"
              size="sm"
              icon={<Scale size={16} color="#b45309" />}
              onPress={() => goMovimiento('adjustment')}
            />
          </View>
        </View>

        {error ? <Text className="text-sm text-rose-600 mt-3">{error}</Text> : null}

        <View className="-mx-5 mt-6">
          <PeriodFilter value={period} onChange={setPeriod} />
        </View>
        <Text className="text-base font-bold text-stone-900 mt-2 mb-1">Historial de movimientos</Text>
        <Card>
          {movements.length === 0 ? (
            <Text className="text-sm text-stone-400 text-center py-4">No hay movimientos para este producto en el período</Text>
          ) : (
            movements.map((mv) => (
              <MovementItem
                key={mv.id}
                productName={product.name}
                type={mv.type}
                quantity={mv.quantity}
                unitPrice={mv.unit_price}
                date={mv.movement_date}
                clientName={mv.client?.name ?? null}
                returnedQuantity={mv.returned_quantity}
              />
            ))
          )}
        </Card>

        <Button
          className="mt-6"
          variant="destructive"
          title={product.active ? 'Desactivar producto' : 'Producto inactivo'}
          icon={<Trash2 size={18} color="#fff" />}
          disabled={!product.active}
          onPress={() => setConfirmDelete(true)}
        />
          </>
        )}
      </ScrollView>

      <ConfirmDialog
        visible={confirmDelete}
        title="Desactivar producto"
        message="El producto dejará de aparecer en ventas e inventario, pero conservará su historial."
        confirmLabel="Desactivar"
        destructive
        busy={busy}
        onConfirm={confirmDeactivate}
        onCancel={() => setConfirmDelete(false)}
      />
    </View>
  );
}
