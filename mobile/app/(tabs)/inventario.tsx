import { useFocusEffect, useRouter } from 'expo-router';
import { ArrowDownCircle, ArrowUpCircle, ChevronDown, ChevronsUpDown, Package, Plus, Search } from 'lucide-react-native';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import { MovementItem } from '@/components/MovementItem';
import { StockBadge } from '@/components/StockBadge';
import { Button, Card, EmptyState, IconButton, MonthNavigator, ScreenHeader, SegmentedControl } from '@/components/ui';
import { friendlyError } from '@/lib/errors';
import { fmtCOP, fmtQty, monthKey } from '@/lib/format';
import { groupProductsByCategory } from '@/lib/groups';
import { getCategories, getInventoryReport, getMovementsByMonth } from '@/services/api';
import type { Category, MovementWithProduct, ProductWithMonthMovement } from '@/types';

function sortProducts(products: ProductWithMonthMovement[]): ProductWithMonthMovement[] {
  const score = (p: ProductWithMonthMovement) => {
    if (p.stock_qty <= Math.floor(p.reorder_point / 2)) return 0;
    if (p.stock_qty <= p.reorder_point) return 1;
    return 2;
  };
  return [...products].sort((a, b) => score(a) - score(b) || a.name.localeCompare(b.name));
}

export default function InventarioScreen() {
  const router = useRouter();
  const [view, setView] = useState<'productos' | 'movimientos'>('productos');
  const [products, setProducts] = useState<ProductWithMonthMovement[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [query, setQuery] = useState('');
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [movements, setMovements] = useState<MovementWithProduct[]>([]);
  const [movLoading, setMovLoading] = useState(false);
  const [movError, setMovError] = useState('');

  const now = new Date();
  const [cursor, setCursor] = useState({ year: now.getFullYear(), month: now.getMonth() });
  const yearMonth = monthKey(new Date(cursor.year, cursor.month, 1));

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [prods, cats] = await Promise.all([getInventoryReport(yearMonth), getCategories()]);
      setProducts(prods);
      setCategories(cats);
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setLoading(false);
    }
  }, [yearMonth]);

  const loadMovements = useCallback(async () => {
    setMovLoading(true);
    setMovError('');
    try {
      setMovements(await getMovementsByMonth(yearMonth));
    } catch (err) {
      setMovError(friendlyError(err));
    } finally {
      setMovLoading(false);
    }
  }, [yearMonth]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  useFocusEffect(
    useCallback(() => {
      if (view === 'movimientos') {
        loadMovements();
      }
    }, [view, loadMovements]),
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = products;
    if (q) {
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          (p.brand ?? '').toLowerCase().includes(q),
      );
    }
    if (categoryId) {
      list = list.filter((p) => p.category_id === categoryId);
    }
    return sortProducts(list);
  }, [products, query, categoryId]);

  const groups = useMemo(() => groupProductsByCategory(filtered), [filtered]);

  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(new Set());

  const toggleGroup = (key: string) => {
    setCollapsedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  };

  const allCollapsed = groups.length > 0 && groups.every((g) => collapsedGroups.has(g.key));

  const toggleAll = () => {
    if (allCollapsed) {
      setCollapsedGroups(new Set());
    } else {
      setCollapsedGroups(new Set(groups.map((g) => g.key)));
    }
  };

  const goMovimiento = (type: 'purchase' | 'sale') =>
    router.push({ pathname: '/movimiento-form', params: { type } });

  return (
    <View className="flex-1 bg-[#fafaf9]">
      <ScreenHeader
        title="Inventario"
        subtitle={`${products.filter((p) => p.active).length} licores`}
        right={
          <View className="flex-row gap-1">
            <IconButton
              icon={<Plus size={22} color="#d97706" />}
              onPress={() => router.push('/producto-form')}
            />
          </View>
        }
      />

      <MonthNavigator
        year={cursor.year}
        month={cursor.month}
        onChange={(y, m) => setCursor({ year: y, month: m })}
      />

      <View className="px-5 pb-3 mt-3">
        <SegmentedControl
          options={[
            { value: 'productos', label: 'Productos' },
            { value: 'movimientos', label: 'Movimientos' },
          ]}
          value={view}
          onChange={setView}
        />
      </View>

      {view === 'productos' ? (
        <>
          <View className="px-5 gap-3">
        <View className="flex-row items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5">
          <Search size={18} color="#a8a29e" />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Buscar por nombre o marca..."
            placeholderTextColor="#a8a29e"
            className="flex-1 py-3 text-base text-stone-900"
          />
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2">
          <FilterChip label="Todas" selected={categoryId === null} onPress={() => setCategoryId(null)} />
          {categories.map((c) => (
            <FilterChip
              key={c.id}
              label={`${c.emoji ?? ''} ${c.name}`.trim()}
              selected={categoryId === c.id}
              onPress={() => setCategoryId(categoryId === c.id ? null : c.id)}
            />
          ))}
        </ScrollView>

        <View className="flex-row gap-3">
          <View className="flex-1">
            <Button
              title="Registrar entrada"
              variant="success"
              size="sm"
              icon={<ArrowDownCircle size={16} color="#fff" />}
              onPress={() => goMovimiento('purchase')}
            />
          </View>
          <View className="flex-1">
            <Button
              title="Registrar salida"
              variant="destructive"
              size="sm"
              icon={<ArrowUpCircle size={16} color="#fff" />}
              onPress={() => goMovimiento('sale')}
            />
          </View>
        </View>

        <View className="flex-row items-center justify-between">
          <Text className="text-sm font-semibold text-stone-500">{filtered.length} productos</Text>
          <Pressable
            onPress={toggleAll}
            accessibilityRole="button"
            className="flex-row items-center gap-1 px-3 py-1.5 rounded-full bg-white border border-slate-200">
            <ChevronsUpDown size={14} color="#57534e" />
            <Text className="text-xs font-medium text-stone-600">
              {allCollapsed ? 'Expandir todo' : 'Contraer todo'}
            </Text>
          </Pressable>
        </View>
      </View>

      <ScrollView className="flex-1 mt-3" contentContainerClassName="px-5 pb-10">
        {loading ? (
          <Text className="text-stone-400 text-center mt-10">Cargando...</Text>
        ) : error ? (
          <EmptyState
            icon={<Package size={28} color="#a8a29e" />}
            title="No se pudo cargar el inventario"
            subtitle={error}
            action={{ label: 'Reintentar', onPress: load }}
          />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<Package size={28} color="#a8a29e" />}
            title="Sin productos"
            subtitle={
              query || categoryId
                ? 'No hay productos que coincidan con el filtro'
                : 'Agrega tu primer licor para empezar'
            }
            action={query || categoryId ? undefined : { label: 'Nuevo producto', onPress: () => router.push('/producto-form') }}
          />
        ) : (
          <View className="gap-4">
            {groups.map((group) => {
              const isCollapsed = collapsedGroups.has(group.key);
              return (
                <View key={group.key}>
                  <Pressable
                    onPress={() => toggleGroup(group.key)}
                    accessibilityRole="button"
                    className="flex-row items-center gap-2 py-1">
                    <ChevronDown
                      size={18}
                      color="#78716c"
                      style={{ transform: [{ rotate: isCollapsed ? '-90deg' : '0deg' }] }}
                    />
                    <Text className="text-base font-bold text-stone-900">
                      {group.emoji ? `${group.emoji} ` : ''}
                      {group.label}
                    </Text>
                    <Text className="text-xs text-stone-400 ml-auto">{group.items.length}</Text>
                  </Pressable>
                  {!isCollapsed ? (
                    <View className="gap-3 mt-2">
                      {group.items.map((p) => (
                        <Pressable
                          key={p.id}
                          onPress={() => router.push({ pathname: '/producto-detalle', params: { id: p.id } })}
                          className={p.active ? '' : 'opacity-50'}>
                          <Card>
                            <View className="flex-row items-center gap-3">
                              <View className="w-11 h-11 rounded-xl bg-amber-50 items-center justify-center">
                                <Text className="text-lg">🍾</Text>
                              </View>
                              <View className="flex-1 gap-1 shrink">
                                <Text className="text-sm font-semibold text-stone-800" numberOfLines={1}>
                                  {p.name}
                                </Text>
                                <Text className="text-xs text-stone-400" numberOfLines={1}>
                                  {p.categories ? `${p.categories.emoji ?? ''} ${p.categories.name} · ` : ''}
                                  {p.presentation_ml} ml{p.brand ? ` · ${p.brand}` : ''}
                                </Text>
                              <View className="flex-row items-center gap-2">
                                <StockBadge stock={p.stock_qty} reorderPoint={p.reorder_point} />
                                {!p.active ? <Text className="text-[10px] text-stone-400 font-semibold">INACTIVO</Text> : null}
                              </View>
                              <View className="flex-row items-center gap-3 mt-0.5">
                                <View className="flex-row items-center gap-1">
                                  <ArrowDownCircle size={12} color="#059669" />
                                  <Text className="text-[10px] text-stone-500">{fmtQty(p.monthIn)}</Text>
                                </View>
                                <View className="flex-row items-center gap-1">
                                  <ArrowUpCircle size={12} color="#e11d48" />
                                  <Text className="text-[10px] text-stone-500">{fmtQty(p.monthOut)}</Text>
                                </View>
                              </View>
                              </View>
                              <View className="items-end shrink-0 gap-1">
                                <Text className="text-sm font-bold text-stone-900" numberOfLines={1} adjustsFontSizeToFit>
                                  {fmtQty(p.stock_qty)}
                                </Text>
                                <Text className="text-xs text-stone-400">und</Text>
                                <Text className="text-xs font-semibold text-amber-700" numberOfLines={1} adjustsFontSizeToFit>
                                  {fmtCOP(p.sale_price)}
                                </Text>
                              </View>
                            </View>
                          </Card>
                        </Pressable>
                      ))}
                    </View>
                  ) : null}
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>
        </>
      ) : (
        <>
          <ScrollView className="flex-1 mt-3" contentContainerClassName="px-5 pb-10">
            {movLoading ? (
              <Text className="text-stone-400 text-center mt-10">Cargando...</Text>
            ) : movError ? (
              <EmptyState
                icon={<Package size={28} color="#a8a29e" />}
                title="No se pudieron cargar los movimientos"
                subtitle={movError}
                action={{ label: 'Reintentar', onPress: loadMovements }}
              />
            ) : movements.length === 0 ? (
              <EmptyState
                icon={<Package size={28} color="#a8a29e" />}
                title="Sin movimientos"
                subtitle="No hay movimientos registrados en este mes"
              />
            ) : (
              <View className="gap-3">
                {movements.map((mv) => (
                  <Card key={mv.id}>
                    <MovementItem
                      productName={mv.products?.name ?? 'Producto'}
                      type={mv.type}
                      quantity={mv.quantity}
                      unitPrice={mv.unit_price}
                      date={mv.movement_date}
                      clientName={mv.client?.name ?? null}
                    />
                  </Card>
                ))}
              </View>
            )}
          </ScrollView>
        </>
      )}
    </View>
  );
}

function FilterChip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      className={`px-3.5 py-2 rounded-full border ${selected ? 'bg-amber-600 border-amber-600' : 'bg-white border-slate-200'}`}>
      <Text className={`text-sm font-medium ${selected ? 'text-white' : 'text-stone-600'}`}>{label}</Text>
    </Pressable>
  );
}
