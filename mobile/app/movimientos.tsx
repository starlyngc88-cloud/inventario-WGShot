import { useFocusEffect, useRouter } from 'expo-router';
import { ChevronLeft, History, Undo2 } from 'lucide-react-native';
import { useCallback, useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, Text, View } from 'react-native';

import { MovementItem } from '@/components/MovementItem';
import { ReturnDialog } from '@/components/ReturnDialog';
import { Card, EmptyState, IconButton, MonthNavigator } from '@/components/ui';
import { friendlyError } from '@/lib/errors';
import { fmtCOP, fmtDate, fmtQty, monthKey, toDateString } from '@/lib/format';
import { getMovementsByIds, getMovementsByMonth, reverseSaleMovement } from '@/services/api';
import type { MovementType, MovementWithProduct } from '@/types';

type MovementFilter = 'all' | 'in' | 'out' | 'returns' | 'adjustment';

interface MovementGroup {
  movement: MovementWithProduct;
  returns: MovementWithProduct[];
  referenceOnly: boolean;
}

const FILTERS: { value: MovementFilter; label: string }[] = [
  { value: 'all', label: 'Todos' },
  { value: 'in', label: 'Entradas' },
  { value: 'out', label: 'Salidas' },
  { value: 'returns', label: 'Devoluciones' },
  { value: 'adjustment', label: 'Ajustes' },
];

function isReturn(type: MovementType): boolean {
  return type === 'return_sale' || type === 'return_purchase';
}

function groupMatches(group: MovementGroup, filter: MovementFilter): boolean {
  if (filter === 'all') return true;
  if (filter === 'returns') {
    return group.returns.length > 0 || isReturn(group.movement.type);
  }
  const types = [group.movement.type, ...group.returns.map((movement) => movement.type)];
  if (filter === 'in') return types.some((type) => type === 'purchase' || type === 'return_sale');
  if (filter === 'out') return types.some((type) => type === 'sale' || type === 'return_purchase');
  return group.movement.type === 'adjustment';
}

export default function MovimientosScreen() {
  const router = useRouter();
  const now = new Date();
  const [cursor, setCursor] = useState({ year: now.getFullYear(), month: now.getMonth() });
  const yearMonth = monthKey(new Date(cursor.year, cursor.month, 1));
  const [movements, setMovements] = useState<MovementWithProduct[]>([]);
  const [references, setReferences] = useState<Record<string, MovementWithProduct>>({});
  const [filter, setFilter] = useState<MovementFilter>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [returnTarget, setReturnTarget] = useState<MovementWithProduct | null>(null);
  const [returnBusy, setReturnBusy] = useState(false);
  const [returnError, setReturnError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const monthly = await getMovementsByMonth(yearMonth);
      const monthlyIds = new Set(monthly.map((movement) => movement.id));
      const referenceIds = Array.from(
        new Set(
          monthly
            .map((movement) => movement.reference_id)
            .filter(
              (id): id is string => typeof id === 'string' && !monthlyIds.has(id),
            ),
        ),
      );
      const parents = referenceIds.length > 0 ? await getMovementsByIds(referenceIds) : [];
      setMovements(monthly);
      setReferences(Object.fromEntries(parents.map((parent) => [parent.id, parent])));
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setLoading(false);
    }
  }, [yearMonth]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const groups = useMemo(() => {
    const monthlyIds = new Set(movements.map((movement) => movement.id));
    const returnsByParent = new Map<string, MovementWithProduct[]>();
    const attached = new Set<string>();
    for (const movement of movements) {
      if (!isReturn(movement.type) || !movement.reference_id) continue;
      if (!monthlyIds.has(movement.reference_id) && !references[movement.reference_id]) continue;
      const list = returnsByParent.get(movement.reference_id) ?? [];
      list.push(movement);
      returnsByParent.set(movement.reference_id, list);
      attached.add(movement.id);
    }
    const result: MovementGroup[] = [];
    for (const movement of movements) {
      if (attached.has(movement.id)) continue;
      result.push({
        movement,
        returns: returnsByParent.get(movement.id) ?? [],
        referenceOnly: false,
      });
    }
    for (const [parentId, returns] of returnsByParent) {
      if (monthlyIds.has(parentId)) continue;
      const parent = references[parentId];
      if (parent) result.push({ movement: parent, returns, referenceOnly: true });
    }
    const latestDate = (group: MovementGroup) =>
      group.returns.reduce(
        (latest, movement) =>
          movement.movement_date > latest ? movement.movement_date : latest,
        group.movement.movement_date,
      );
    result.sort(
      (a, b) =>
        latestDate(b).localeCompare(latestDate(a)) ||
        b.movement.created_at.localeCompare(a.movement.created_at),
    );
    return result;
  }, [movements, references]);

  const filteredGroups = useMemo(
    () => groups.filter((group) => groupMatches(group, filter)),
    [groups, filter],
  );

  const returnMax = returnTarget
    ? Math.max(0, (returnTarget.quantity ?? 0) - (returnTarget.returned_quantity ?? 0))
    : 0;

  const openReturn = (movement: MovementWithProduct) => {
    setReturnError('');
    setReturnTarget(movement);
  };

  const closeReturn = () => {
    if (returnBusy) return;
    setReturnTarget(null);
    setReturnError('');
  };

  const confirmReturn = async (quantity: number) => {
    if (!returnTarget) return;
    setReturnBusy(true);
    setReturnError('');
    try {
      await reverseSaleMovement({
        saleMovementId: returnTarget.id,
        returnedQuantity: quantity,
        movementDate: toDateString(new Date()),
        clientId: returnTarget.client_id,
        notes: 'Devoluci\u00f3n de venta',
      });
      setReturnTarget(null);
      Alert.alert('Listo', 'Devoluci\u00f3n registrada');
      await load();
    } catch (err) {
      setReturnError(friendlyError(err));
    } finally {
      setReturnBusy(false);
    }
  };

  return (
    <View className="flex-1 bg-[#fafaf9]">
      <View className="px-2 pt-4 flex-row items-center">
        <IconButton
          icon={<ChevronLeft size={24} color="#1c1917" />}
          onPress={() => router.back()}
          accessibilityLabel="Volver"
        />
        <View className="flex-1 pr-4">
          <Text className="text-2xl font-bold text-stone-900">Movimientos</Text>
          <Text className="text-sm text-stone-500 mt-0.5">Entradas, salidas y devoluciones</Text>
        </View>
      </View>

      <View className="mt-3">
        <MonthNavigator
          year={cursor.year}
          month={cursor.month}
          onChange={(year, month) => setCursor({ year, month })}
        />
      </View>

      <View className="mt-3">
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ flexGrow: 0 }}
          contentContainerClassName="px-4 gap-2">
          {FILTERS.map((option) => (
            <FilterChip
              key={option.value}
              label={option.label}
              selected={filter === option.value}
              onPress={() => setFilter(option.value)}
            />
          ))}
        </ScrollView>
      </View>

      <ScrollView className="flex-1 mt-3" contentContainerClassName="px-4 pb-10">
        {loading ? (
          <Text className="text-stone-400 text-center mt-10">Cargando...</Text>
        ) : error ? (
          <View className="mt-6">
            <EmptyState
              icon={<History size={32} color="#a8a29e" />}
              title="No se pudieron cargar los movimientos"
              subtitle={error}
              action={{ label: 'Reintentar', onPress: load }}
            />
          </View>
        ) : filteredGroups.length === 0 ? (
          <View className="mt-6">
            <EmptyState
              icon={<History size={32} color="#a8a29e" />}
              title="Sin movimientos"
              subtitle="No hay movimientos que coincidan con este mes o filtro"
            />
          </View>
        ) : (
          <View className="gap-2">
            {filteredGroups.map((group) => {
              const returned = group.movement.returned_quantity ?? 0;
              const remaining = Math.max(0, group.movement.quantity - returned);
              return (
                <Card key={group.movement.id} className="p-3">
                  {group.referenceOnly ? (
                    <Text className="text-[10px] font-semibold text-sky-700 mb-1">
                      Movimiento original de otro mes
                    </Text>
                  ) : null}
                  <MovementItem
                    productName={group.movement.products?.name ?? 'Producto'}
                    type={group.movement.type}
                    quantity={group.movement.quantity}
                    unitPrice={group.movement.unit_price}
                    date={group.movement.movement_date}
                    clientName={group.movement.client?.name ?? null}
                    returnedQuantity={returned}
                  />
                  {group.returns.length > 0 ? (
                    <View className="ml-4 mt-1 gap-1 border-l-2 border-amber-200 pl-3">
                      {group.returns.map((movement) => (
                        <View key={movement.id} className="flex-row items-center gap-2 py-0.5">
                          <Undo2 size={12} color="#b45309" />
                          <View className="flex-1">
                            <Text className="text-[11px] font-medium text-stone-700">
                              Devolución · {fmtDate(movement.movement_date)}
                            </Text>
                            {movement.notes ? (
                              <Text className="text-[10px] text-stone-400" numberOfLines={1}>
                                {movement.notes}
                              </Text>
                            ) : null}
                          </View>
                          <Text className="text-[11px] font-bold text-emerald-600">
                            +{fmtQty(movement.quantity)}
                          </Text>
                          {movement.unit_price > 0 ? (
                            <Text className="text-[10px] text-stone-500">
                              {fmtCOP(movement.quantity * movement.unit_price)}
                            </Text>
                          ) : null}
                        </View>
                      ))}
                    </View>
                  ) : null}
                  {group.movement.type === 'sale' && remaining > 0 ? (
                    <View className="items-end mt-2">
                      <Pressable
                        onPress={() => openReturn(group.movement)}
                        accessibilityRole="button"
                        accessibilityLabel="Devolver venta"
                        hitSlop={8}
                        className="flex-row items-center gap-1 rounded-full border border-amber-600 bg-amber-50 px-2.5 py-1">
                        <Undo2 size={12} color="#b45309" />
                        <Text className="text-[11px] font-semibold text-amber-700">Devolver</Text>
                      </Pressable>
                    </View>
                  ) : null}
                </Card>
              );
            })}
          </View>
        )}
      </ScrollView>

      <ReturnDialog
        visible={returnTarget !== null}
        maxQuantity={returnMax}
        productName={returnTarget?.products?.name}
        busy={returnBusy}
        error={returnError}
        onConfirm={confirmReturn}
        onCancel={closeReturn}
      />
    </View>
  );
}

function FilterChip({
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
      accessibilityRole="button"
      accessibilityState={{ selected }}
      className={`px-2.5 py-1 rounded-full border ${
        selected ? 'bg-amber-600 border-amber-600' : 'bg-white border-slate-200'
      }`}>
      <Text className={`text-[11px] font-medium ${selected ? 'text-white' : 'text-stone-600'}`}>
        {label}
      </Text>
    </Pressable>
  );
}
