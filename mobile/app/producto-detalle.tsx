import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowDownCircle, ArrowUpCircle, ChevronLeft, Pencil, Scale, Trash2 } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';

import { ConfirmDialog } from '@/components/ConfirmDialog';
import { MovementItem } from '@/components/MovementItem';
import { StockBadge } from '@/components/StockBadge';
import { Button, Card, EmptyState, IconButton, MonthNavigator, ScreenHeader } from '@/components/ui';
import { friendlyError } from '@/lib/errors';
import { fmtCOP, fmtQty, monthKey } from '@/lib/format';
import { deleteProduct, getProduct, getProductMovements } from '@/services/api';
import type { MovementWithProduct, ProductWithCategory } from '@/types';

export default function ProductoDetalleScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id: string }>();
  const [product, setProduct] = useState<ProductWithCategory | null>(null);
  const [movements, setMovements] = useState<MovementWithProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);

  const now = new Date();
  const [cursor, setCursor] = useState({ year: now.getFullYear(), month: now.getMonth() });
  const yearMonth = monthKey(new Date(cursor.year, cursor.month, 1));

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      async function load() {
        setLoading(true);
        setError('');
        try {
          const [p, mvs] = await Promise.all([
            getProduct(params.id),
            getProductMovements(params.id, yearMonth),
          ]);
          if (cancelled) return;
          setProduct(p);
          setMovements(mvs);
        } catch (err) {
          if (!cancelled) setError(friendlyError(err));
        } finally {
          if (!cancelled) setLoading(false);
        }
      }
      load();
      return () => {
        cancelled = true;
      };
    }, [params.id, yearMonth]),
  );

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
        <IconButton
          icon={<Pencil size={20} color="#57534e" />}
          onPress={() => router.push({ pathname: '/producto-form', params: { id: product.id } })}
        />
      </View>

      <ScrollView contentContainerClassName="px-5 pb-10" className="flex-1">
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
          <MonthNavigator
            year={cursor.year}
            month={cursor.month}
            onChange={(y, m) => setCursor({ year: y, month: m })}
          />
        </View>
        <Text className="text-base font-bold text-stone-900 mt-2 mb-1">Historial de movimientos</Text>
        <Card>
          {movements.length === 0 ? (
            <Text className="text-sm text-stone-400 text-center py-4">Aún no hay movimientos para este producto</Text>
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
