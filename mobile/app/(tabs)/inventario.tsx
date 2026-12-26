import { useFocusEffect, useRouter } from 'expo-router';
import { ArrowDownCircle, ArrowUpCircle, ChevronDown, ChevronRight, ChevronsUpDown, ClipboardCheck, DollarSign, History, Package, Plus, Scale, Search, TrendingUp } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import { StockBadge } from '@/components/StockBadge';
import { Button, Card, EmptyState, PeriodFilter, ScreenHeader, SegmentedControl } from '@/components/ui';
import { friendlyError } from '@/lib/errors';
import { fmtCOP, fmtQty } from '@/lib/format';
import { groupProductsByCategory } from '@/lib/groups';
import { valuateInventory } from '@/lib/inventory';
import { periodLabel, weekPeriod, type Period } from '@/lib/period';
import { getCategories, getInventoryReport, getPeriodSales } from '@/services/api';
import type { Category, PeriodSalesSummary, ProductWithPeriodMovement } from '@/types';

function sortProducts(products: ProductWithPeriodMovement[]): ProductWithPeriodMovement[] {
  const score = (p: ProductWithPeriodMovement) => {
    if (p.stock_qty <= Math.floor(p.reorder_point / 2)) return 0;
    if (p.stock_qty <= p.reorder_point) return 1;
    return 2;
  };
  return [...products].sort((a, b) => score(a) - score(b) || a.name.localeCompare(b.name));
}

export default function InventarioScreen() {
  const router = useRouter();
  const [products, setProducts] = useState<ProductWithPeriodMovement[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [sales, setSales] = useState<PeriodSalesSummary | null>(null);
  const [showSales, setShowSales] = useState(false);
  const [period, setPeriod] = useState<Period>(() => weekPeriod());
  const [query, setQuery] = useState('');
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [stockAlert, setStockAlert] = useState<'out' | 'low' | 'critical' | 'in' | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [prods, cats, periodSales] = await Promise.all([
        getInventoryReport(period.from, period.to),
        getCategories(),
        getPeriodSales(period.from, period.to),
      ]);
      setProducts(prods);
      setCategories(cats);
      setSales(periodSales);
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setLoading(false);
    }
  }, [period.from, period.to]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const valuation = useMemo(() => valuateInventory(products), [products]);
  const lowCount = products.filter((p) => p.stock_qty <= p.reorder_point).length;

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
    if (stockAlert === 'out') {
      list = list.filter((p) => p.stock_qty <= 0);
    }
    if (stockAlert === 'low') {
      list = list.filter(
        (p) =>
          p.stock_qty > Math.floor(p.reorder_point / 2) &&
          p.stock_qty <= p.reorder_point,
      );
    }
    if (stockAlert === 'critical') {
      list = list.filter(
        (p) => p.stock_qty > 0 && p.stock_qty <= Math.floor(p.reorder_point / 2),
      );
    }
    if (stockAlert === 'in') {
      list = list.filter((p) => p.stock_qty > 0);
    }
    return sortProducts(list);
  }, [products, query, categoryId, stockAlert]);

  const groups = useMemo(() => groupProductsByCategory(filtered), [filtered]);

  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(new Set());

  useEffect(() => {
    setCollapsedGroups(new Set(groups.map((g) => g.key)));
  }, [groups]);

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

  const goMovimiento = (type: 'purchase' | 'sale' | 'adjustment') =>
    router.push({ pathname: '/movimiento-form', params: { type } });

  return (
    <View className="flex-1 bg-[#fafaf9]">
      <ScreenHeader
        title="Inventario"
        subtitle={`${products.filter((p) => p.active).length} licores`}
        className="px-4 pt-3 pb-2"
      />

      <View className="mt-2">
        <PeriodFilter value={period} onChange={setPeriod} />
      </View>

      <View className="px-4 mt-2 gap-2">
        {/* Conteo y valoración — opción de menú */}
        <Pressable
          onPress={() => router.push('/conteo')}
          accessibilityRole="button"
          className="flex-row items-center justify-between rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
          <View className="w-9 h-9 rounded-xl bg-slate-100 items-center justify-center shrink-0">
            <ClipboardCheck size={16} color="#57534e" />
          </View>
          <View className="flex-1 gap-0.5 min-w-0">
            <Text className="text-sm font-semibold text-stone-900">Conteo y valoración</Text>
            <Text className="text-[10px] text-stone-500">
              Conteo de inventario para actualizar stock
            </Text>
          </View>
          <ChevronRight size={16} color="#a8a29e" />
        </Pressable>

        {/* Métricas en fila — tarjetas pequeñas con valor grande */}
        <View className="flex-row gap-2">
          <StatCard label="Total botellas" value={fmtQty(valuation.totalUnits)} icon={<Package size={14} color="#b45309" />} color="#b45309" />
          <StatCard label="Valor compra" value={fmtCOP(valuation.costValue)} icon={<DollarSign size={14} color="#059669" />} color="#059669" />
          <StatCard label="Valor público" value={fmtCOP(valuation.saleValue)} icon={<DollarSign size={14} color="#d97706" />} color="#d97706" />
          <StatCard label="Bajo stock" value={String(lowCount)} icon={<Scale size={14} color="#e11d48" />} color="#e11d48" />
        </View>

        <Pressable
          onPress={() => setShowSales(true)}
          accessibilityRole="button"
          className="flex-row items-center justify-between rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
          <View className="w-9 h-9 rounded-xl bg-emerald-50 items-center justify-center shrink-0">
            <TrendingUp size={16} color="#047857" />
          </View>
          <View className="flex-1 gap-0.5 min-w-0 ml-2">
            <Text className="text-sm font-semibold text-stone-900">Botellas vendidas</Text>
            <Text className="text-[10px] text-stone-500" numberOfLines={1}>
              {periodLabel(period)} · {fmtCOP(sales?.totalRevenue ?? 0)} · Toca para ver detalle
            </Text>
          </View>
          <View className="items-end gap-0.5 shrink-0">
            <Text className="text-base font-bold text-emerald-700">{fmtQty(sales?.totalBottles ?? 0)}</Text>
            <Text className="text-[10px] text-stone-400">botellas</Text>
          </View>
          <ChevronRight size={16} color="#a8a29e" />
        </Pressable>

        {/* Búsqueda */}
        <View className="flex-row items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2 py-1.5 shadow-sm">
          <Search size={18} color="#a8a29e" />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Buscar por nombre o marca..."
            placeholderTextColor="#a8a29e"
            className="flex-1 py-1 text-base text-stone-900"
          />
        </View>

        {/* Filtros — SegmentedControl para categorías */}
        <SegmentedControl
          options={[
            { value: 'all', label: 'Todas' },
            ...categories.map((c) => ({ value: c.id, label: `${c.emoji ?? ''} ${c.name}`.trim() })),
          ]}
          value={categoryId ?? 'all'}
          onChange={(value) => setCategoryId(value === 'all' ? null : value)}
        />

        {/* Chips de estado de stock */}
        <View className="flex-row gap-1 mt-1">
          <FilterChip
            label="Sin stock"
            selected={stockAlert === 'out'}
            onPress={() => setStockAlert(stockAlert === 'out' ? null : 'out')}
          />
          <FilterChip
            label="Crítico"
            selected={stockAlert === 'critical'}
            onPress={() => setStockAlert(stockAlert === 'critical' ? null : 'critical')}
          />
          <FilterChip
            label="Bajo stock"
            selected={stockAlert === 'low'}
            onPress={() => setStockAlert(stockAlert === 'low' ? null : 'low')}
          />
          <FilterChip
            label="Con stock"
            selected={stockAlert === 'in'}
            onPress={() => setStockAlert(stockAlert === 'in' ? null : 'in')}
          />
        </View>

        {/* Acciones rápidas — tiles con color */}
        <View className="flex-row gap-2 mt-2">
          <QuickAction label="Entrada" icon={<ArrowDownCircle size={16} color="#fff" />} color="#059669" bg="#059669" onPress={() => goMovimiento('purchase')} />
          <QuickAction label="Salida" icon={<ArrowUpCircle size={16} color="#fff" />} color="#e11d48" bg="#e11d48" onPress={() => goMovimiento('sale')} />
          <QuickAction label="Ajustes" icon={<Scale size={16} color="#fff" />} color="#b45309" bg="#b45309" onPress={() => goMovimiento('adjustment')} />
          <QuickAction label="Movimientos" icon={<History size={16} color="#fff" />} color="#0284c7" bg="#0284c7" onPress={() => router.push('/movimientos')} />
          <QuickAction label="Producto" icon={<Plus size={16} color="#fff" />} color="#d97706" bg="#d97706" onPress={() => router.push('/producto-form')} />
        </View>

        <View className="flex-row items-center justify-between mb-1">
          <Text className="text-[11px] font-semibold text-stone-500">{filtered.length} productos</Text>
          <Pressable
            onPress={toggleAll}
            accessibilityRole="button"
            className="flex-row items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-slate-200 shadow-sm">
            <ChevronsUpDown size={12} color="#57534e" />
            <Text className="text-[10px] font-medium text-stone-600">
              {allCollapsed ? 'Expandir todo' : 'Contraer todo'}
            </Text>
          </Pressable>
        </View>
      </View>

      <ScrollView className="flex-1 mt-2" contentContainerClassName="px-4 pb-10">
        {loading ? (
          <Text className="text-stone-400 text-center mt-10">Cargando...</Text>
        ) : error ? (
          <View className="mt-6">
            <EmptyState
              icon={<Package size={32} color="#a8a29e" />}
              title="No se pudo cargar el inventario"
              subtitle={error}
              action={{ label: 'Reintentar', onPress: load }}
            />
          </View>
        ) : filtered.length === 0 ? (
          <View className="mt-6">
            <EmptyState
              icon={<Package size={32} color="#a8a29e" />}
              title="Sin productos"
              subtitle={
                query || categoryId || stockAlert
                  ? 'No hay productos que coincidan con el filtro'
                  : 'Agrega tu primer licor para empezar'
              }
            />
          </View>
        ) : (
          <View className="gap-2">
            {groups.map((group) => {
              const isCollapsed = collapsedGroups.has(group.key);
              return (
                <View key={group.key}>
                  <Pressable
                    onPress={() => toggleGroup(group.key)}
                    accessibilityRole="button"
                    className="flex-row items-center gap-2 py-1.5">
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
                    <View className="gap-1 mt-1">
                      {group.items.map((p) => (
                        <Pressable
                          key={p.id}
                          onPress={() => router.push({ pathname: '/producto-detalle', params: { id: p.id } })}
                          className={p.active ? '' : 'opacity-50'}>
                          <ProductCard p={p} />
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

      <Modal
        visible={showSales}
        transparent
        animationType="fade"
        onRequestClose={() => setShowSales(false)}>
        <Pressable className="flex-1 bg-black/40 justify-end" onPress={() => setShowSales(false)}>
          <Pressable className="bg-white rounded-t-3xl px-5 pt-5 pb-8 gap-3" onPress={() => {}}>
            <View className="gap-0.5">
              <Text className="text-base font-bold text-stone-900">Botellas vendidas</Text>
              <Text className="text-xs text-stone-500">{periodLabel(period)}</Text>
            </View>
            <View className="flex-row gap-3">
              <View className="flex-1 rounded-xl bg-emerald-50 border border-emerald-100 p-3 gap-0.5">
                <Text className="text-[10px] font-medium text-stone-500">Botellas vendidas</Text>
                <Text className="text-base font-bold text-emerald-700">{fmtQty(sales?.totalBottles ?? 0)}</Text>
              </View>
              <View className="flex-1 rounded-xl bg-amber-50 border border-amber-100 p-3 gap-0.5">
                <Text className="text-[10px] font-medium text-stone-500">Ventas</Text>
                <Text className="text-base font-bold text-amber-700" numberOfLines={1} adjustsFontSizeToFit>
                  {fmtCOP(sales?.totalRevenue ?? 0)}
                </Text>
              </View>
            </View>
            {!sales || sales.items.length === 0 ? (
              <Text className="text-xs text-stone-400 text-center py-4">
                No hay ventas registradas en este período.
              </Text>
            ) : (
              <ScrollView style={{ maxHeight: 320 }}>
                {sales.items.map((item) => (
                  <View key={item.product_id} className="flex-row items-center gap-3 py-2 border-b border-slate-100">
                    <View className="w-7 h-7 rounded-lg bg-emerald-50 items-center justify-center">
                      <TrendingUp size={13} color="#047857" />
                    </View>
                    <View className="flex-1 gap-0.5">
                      <Text className="text-sm font-semibold text-stone-800" numberOfLines={1}>
                        {item.name}
                      </Text>
                      <Text className="text-[10px] text-stone-400">{fmtCOP(item.revenue)}</Text>
                    </View>
                    <Text className="text-sm font-bold text-emerald-700">{fmtQty(item.quantity)} und</Text>
                  </View>
                ))}
              </ScrollView>
            )}
            <Button title="Cerrar" variant="outline" size="sm" onPress={() => setShowSales(false)} />
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

function StatCard({ label, value, icon, color }: { label: string; value: string; icon: React.ReactNode; color: string }) {
  return (
    <View style={{
      flex: 1,
      borderRadius: 8,
      backgroundColor: '#fff',
      borderWidth: 1,
      borderColor: '#e7e5e4',
      padding: 6,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.05,
      shadowRadius: 2,
      minWidth: 75,
    }}>
      <View style={{
        width: 16,
        height: 16,
        borderRadius: 8,
        backgroundColor: color,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 4,
      }}>{icon}</View>
      <Text style={{ fontSize: 10, fontWeight: '600', color: '#71717a', marginBottom: 2 }}>{label}</Text>
      <Text style={{ fontSize: 13, fontWeight: 'bold', color: color }}>{value}</Text>
    </View>
  );
}

function FilterChip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      className={`px-2.5 py-1 rounded-full border ${selected ? 'bg-amber-600 border-amber-600' : 'bg-white border-slate-200'}`}>
      <Text className={`text-[11px] font-medium ${selected ? 'text-white' : 'text-stone-600'}`}>{label}</Text>
    </Pressable>
  );
}

function ProductCard({ p }: { p: ProductWithPeriodMovement }) {
  const statusColor = p.stock_qty <= Math.floor(p.reorder_point / 2) ? '#e11d48' : p.stock_qty <= p.reorder_point ? '#d97706' : '#059669';

  return (
    <Card className="p-1 shadow-sm border-l-4" style={{ borderLeftColor: statusColor }}>
      <View className="flex-row items-center gap-1.5">
        <View className="w-6 h-6 rounded-xl bg-amber-50 items-center justify-center shrink-0">
          <Package size={12} color="#b45309" />
        </View>
        <View className="flex-1 min-w-0 gap-0.5">
          <View className="flex-row items-center gap-0.5">
            <Text className="text-sm font-semibold text-stone-800 truncate" numberOfLines={1}>
              {p.name}
            </Text>
            <StockBadge stock={p.stock_qty} reorderPoint={p.reorder_point} />
            {!p.active ? <Text className="text-[9px] text-stone-400 font-semibold">INACTIVO</Text> : null}
          </View>
          <Text className="text-[10px] text-stone-500 truncate" numberOfLines={1}>
            {`${p.categories ? `${p.categories.emoji ?? ''} ${p.categories.name} · ` : ''}${p.presentation_ml} ml${p.brand ? ` · ${p.brand}` : ''}`}
          </Text>
        </View>
        <View className="items-end shrink-0 gap-0.5">
          <Text className="text-sm font-bold text-stone-900">{fmtQty(p.stock_qty)}</Text>
          <Text className="text-[10px] text-stone-400">und</Text>
          <Text className="text-[10px] font-semibold text-amber-700 truncate" numberOfLines={1}>
            {fmtCOP(p.sale_price)}
          </Text>
        </View>
      </View>
    </Card>
  );
}

function QuickAction({ label, icon, color, bg, onPress }: { label: string; icon: React.ReactNode; color: string; bg: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={{
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        gap: 1,
        borderRadius: 8,
        backgroundColor: bg,
        borderWidth: 1,
        borderColor: color + '30',
        padding: 6,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        shadowRadius: 2,
      }}>
      <View style={{
        width: 24,
        height: 24,
        borderRadius: 6,
        backgroundColor: color,
        alignItems: 'center',
        justifyContent: 'center',
      }}>{icon}</View>
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.7}
        style={{ fontSize: 10, fontWeight: '600', color: '#fff' }}>
        {label}
      </Text>
    </Pressable>
  );
}
