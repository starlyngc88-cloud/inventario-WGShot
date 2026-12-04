import { useFocusEffect, useRouter } from 'expo-router';
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronsUpDown,
  ClipboardCheck,
  RefreshCw,
  Search,
} from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';

import { ConfirmDialog } from '@/components/ConfirmDialog';
import { Button, EmptyState, IconButton } from '@/components/ui';
import { cn } from '@/lib/cn';
import { friendlyError } from '@/lib/errors';
import { fmtCOP, fmtQty } from '@/lib/format';
import { groupProductsByCategory } from '@/lib/groups';
import { valuateInventory } from '@/lib/inventory';
import { applyInventoryCount, getActiveProducts } from '@/services/api';
import type { ProductWithCategory } from '@/types';

function readCount(raw: string | undefined): number | null {
  if (raw === undefined || raw.trim() === '') return null;
  const value = Number(raw);
  return Number.isInteger(value) && value >= 0 ? value : null;
}

export default function ConteoScreen() {
  const router = useRouter();
  const [products, setProducts] = useState<ProductWithCategory[]>([]);
  const [counts, setCounts] = useState<Record<string, string>>({});
  const [query, setQuery] = useState('');
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmApply, setConfirmApply] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setProducts(await getActiveProducts());
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const valuation = useMemo(() => valuateInventory(products), [products]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) => p.name.toLowerCase().includes(q) || (p.brand ?? '').toLowerCase().includes(q),
    );
  }, [products, query]);

  const groups = useMemo(() => groupProductsByCategory(filtered), [filtered]);

  useEffect(() => {
    setCollapsedGroups(new Set(groups.map((g) => g.key)));
  }, [groups]);

  const differences = useMemo(() => {
    const list: { product: ProductWithCategory; counted: number; diff: number }[] = [];
    for (const product of products) {
      const counted = readCount(counts[product.id]);
      if (counted === null) continue;
      const diff = counted - product.stock_qty;
      if (diff !== 0) list.push({ product, counted, diff });
    }
    return list;
  }, [products, counts]);

  const hasCounts = useMemo(
    () => Object.values(counts).some((value) => value.trim() !== ''),
    [counts],
  );

  const allCollapsed = groups.length > 0 && groups.every((g) => collapsedGroups.has(g.key));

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

  const toggleAll = () => {
    if (allCollapsed) {
      setCollapsedGroups(new Set());
    } else {
      setCollapsedGroups(new Set(groups.map((g) => g.key)));
    }
  };

  const updateCount = (id: string, text: string) => {
    const clean = text.replace(/[^0-9]/g, '');
    setCounts((prev) => ({ ...prev, [id]: clean }));
  };

  const applyDifferences = async () => {
    setBusy(true);
    setError('');
    try {
      const applied = await applyInventoryCount(
        differences.map((entry) => ({
          product_id: entry.product.id,
          counted_qty: entry.counted,
        })),
      );
      setConfirmApply(false);
      setCounts({});
      await load();
      Alert.alert(
        'Conteo aplicado',
        applied === 0
          ? 'No hubo diferencias por ajustar.'
          : `${applied} ${applied === 1 ? 'ajuste registrado' : 'ajustes registrados'} en el historial.`,
      );
    } catch (err) {
      setConfirmApply(false);
      setError(friendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  const pendingProducts = useMemo(() => {
    const list: { product: ProductWithCategory; missingCost: boolean; missingSale: boolean }[] = [];
    for (const product of products) {
      const stock = product.stock_qty ?? 0;
      if (stock <= 0) continue;
      const missingCost = (product.cost_price ?? 0) <= 0;
      const missingSale = (product.sale_price ?? 0) <= 0;
      if (missingCost || missingSale) {
        list.push({ product, missingCost, missingSale });
      }
    }
    return list;
  }, [products]);

  return (
    <View className="flex-1 bg-[#fafaf9]">
      <View className="flex-row items-center px-2 pt-4 pb-1">
        <IconButton icon={<ChevronLeft size={24} color="#1c1917" />} onPress={() => router.back()} />
        <View className="flex-1 mr-2">
          <Text className="text-xl font-bold text-stone-900">Conteo y valoración</Text>
          <Text className="text-xs text-stone-500">
            {valuation.productCount} productos · {fmtQty(valuation.totalUnits)} botellas
          </Text>
        </View>
        <IconButton
          icon={<RefreshCw size={20} color="#b45309" />}
          onPress={load}
          accessibilityLabel="Actualizar"
        />
      </View>

      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView
          className="flex-1"
          contentContainerClassName="px-5 pb-10 gap-3"
          keyboardShouldPersistTaps="handled">
          <View className="gap-2">
            <View className="flex-row gap-2">
              <SummaryCard
                label="Total botellas"
                value={fmtQty(valuation.totalUnits)}
                hint={`${valuation.productCount} productos`}
              />
              <SummaryCard label="Valor compra" value={fmtCOP(valuation.costValue)} />
            </View>
            <View className="flex-row gap-2">
              <SummaryCard
                label="Valor público"
                value={fmtCOP(valuation.saleValue)}
                tone="text-amber-700"
              />
              <SummaryCard
                label="Ganancia potencial"
                value={fmtCOP(valuation.marginValue)}
                tone="text-emerald-600"
              />
            </View>
            {pendingProducts.length > 0 ? (
              <View className="gap-2">
                <View className="rounded-xl border border-amber-100 bg-amber-50 p-3">
                  <Text className="text-xs font-semibold text-amber-900">Precios pendientes</Text>
                  <Text className="text-xs text-amber-800">
                    {pendingProducts.length} {pendingProducts.length === 1 ? 'producto sin precio' : 'productos sin precio'}. Se valoran en $0.
                  </Text>
                </View>
                {pendingProducts.map(({ product, missingCost, missingSale }) => (
                  <View key={product.id} className="rounded-xl border border-amber-100 bg-white p-3 gap-1">
                    <Text className="text-sm font-semibold text-stone-800" numberOfLines={1}>
                      {product.name}
                    </Text>
                    {missingCost ? (
                      <Text className="text-[11px] text-amber-700">Sin precio de compra (costo en $0).</Text>
                    ) : null}
                    {missingSale ? (
                      <Text className="text-[11px] text-amber-700">Sin precio de venta (público en $0).</Text>
                    ) : null}
                  </View>
                ))}
              </View>
            ) : null}
          </View>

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

          <View className="flex-row items-center justify-between">
            <Text className="text-sm font-semibold text-stone-500">{filtered.length} productos</Text>
            <View className="flex-row items-center gap-3">
              {hasCounts ? (
                <Pressable onPress={() => setCounts({})} accessibilityRole="button">
                  <Text className="text-xs font-semibold text-amber-700">Limpiar conteo</Text>
                </Pressable>
              ) : null}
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

          {loading ? (
            <Text className="text-stone-400 text-center mt-10">Cargando...</Text>
          ) : error ? (
            <EmptyState
              icon={<ClipboardCheck size={28} color="#a8a29e" />}
              title="No se pudo cargar el conteo"
              subtitle={error}
              action={{ label: 'Reintentar', onPress: load }}
            />
          ) : filtered.length === 0 ? (
            <EmptyState
              icon={<ClipboardCheck size={28} color="#a8a29e" />}
              title="Sin productos"
              subtitle={
                query
                  ? 'No hay productos que coincidan con la búsqueda'
                  : 'Agrega productos para empezar a contar'
              }
            />
          ) : (
            groups.map((group) => {
              const isCollapsed = collapsedGroups.has(group.key);
              return (
                <View key={group.key} className="gap-2">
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
                    <View className="rounded-2xl border border-slate-100 bg-white">
                      {group.items.map((product, index) => (
                        <CountRow
                          key={product.id}
                          product={product}
                          counted={counts[product.id] ?? ''}
                          onChange={(text) => updateCount(product.id, text)}
                          last={index === group.items.length - 1}
                        />
                      ))}
                    </View>
                  ) : null}
                </View>
              );
            })
          )}

          <Text className="text-[10px] text-stone-400 text-center">
            El conteo no modifica el stock hasta que apliques los ajustes.
          </Text>
        </ScrollView>

        {differences.length > 0 ? (
          <View className="px-5 py-3 bg-white border-t border-slate-100">
            <Button
              title={`Aplicar ${differences.length} ${differences.length === 1 ? 'ajuste' : 'ajustes'}`}
              icon={<Check size={18} color="#fff" />}
              busy={busy}
              onPress={() => setConfirmApply(true)}
            />
          </View>
        ) : null}
      </KeyboardAvoidingView>

      <ConfirmDialog
        visible={confirmApply}
        title="Aplicar conteo físico"
        message={`Se registrarán ${differences.length} ${
          differences.length === 1 ? 'ajuste' : 'ajustes'
        } de stock. El historial de movimientos se conserva.`}
        confirmLabel="Aplicar"
        busy={busy}
        onConfirm={applyDifferences}
        onCancel={() => setConfirmApply(false)}
      />
    </View>
  );
}

function SummaryCard({
  label,
  value,
  hint,
  tone = 'text-stone-900',
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: string;
}) {
  return (
    <View className="flex-1 rounded-2xl border border-slate-100 bg-white p-3 gap-0.5">
      <Text className="text-[10px] font-medium text-stone-400" numberOfLines={1}>
        {label}
      </Text>
      <Text
        className={`text-base font-bold ${tone}`}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.7}>
        {value}
      </Text>
      {hint ? (
        <Text className="text-[9px] text-stone-400" numberOfLines={1}>
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

function CountRow({
  product,
  counted,
  onChange,
  last,
}: {
  product: ProductWithCategory;
  counted: string;
  onChange: (text: string) => void;
  last: boolean;
}) {
  const parsed = readCount(counted);
  const diff = parsed === null ? null : parsed - product.stock_qty;
  const diffLabel = diff === null ? '' : diff === 0 ? 'Cuadra' : diff > 0 ? `+${fmtQty(diff)}` : fmtQty(diff);
  const diffTone =
    diff === null
      ? ''
      : diff === 0
        ? 'text-emerald-600'
        : diff > 0
          ? 'text-amber-700'
          : 'text-rose-600';

  return (
    <View className={cn('p-3 gap-1.5', !last && 'border-b border-slate-50')}>
      <View className="flex-row items-center gap-2">
        <View className="flex-1 gap-0.5">
          <Text className="text-sm font-semibold text-stone-800" numberOfLines={1}>
            {product.name}
          </Text>
          <Text className="text-xs text-stone-400" numberOfLines={1}>
            {product.presentation_ml} ml{product.brand ? ` · ${product.brand}` : ''}
          </Text>
        </View>
        <View className="items-end">
          <Text className="text-[10px] text-stone-400">Sistema</Text>
          <Text className="text-sm font-bold text-stone-900">{fmtQty(product.stock_qty)}</Text>
        </View>
        <View className="w-20 items-end gap-0.5">
          <Text className="text-[10px] text-stone-400">Conteo</Text>
          <TextInput
            value={counted}
            onChangeText={onChange}
            keyboardType="numeric"
            placeholder={String(product.stock_qty)}
            placeholderTextColor="#a8a29e"
            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-right text-sm text-stone-900 focus:bg-white focus:border-amber-500"
          />
          {diff !== null ? <Text className={`text-[10px] font-bold ${diffTone}`}>{diffLabel}</Text> : null}
        </View>
      </View>
      <View className="flex-row items-center justify-between">
        <Text className="text-[10px] text-stone-400">
          Compra {fmtCOP(product.stock_qty * product.cost_price)}
        </Text>
        <Text className="text-[10px] text-amber-700">
          Público {fmtCOP(product.stock_qty * product.sale_price)}
        </Text>
      </View>
    </View>
  );
}
