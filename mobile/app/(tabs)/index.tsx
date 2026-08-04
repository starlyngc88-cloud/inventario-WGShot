import { useFocusEffect, useRouter } from 'expo-router';
import {
  AlertTriangle,
  ArrowDownCircle,
  ArrowUpCircle,
  LayoutDashboard,
  Plus,
  Scale,
  ShoppingCart,
  TrendingDown,
  TrendingUp,
} from 'lucide-react-native';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from 'react-native';

import { MonthlyBars } from '@/components/charts/MonthlyBars';
import { RankingBars } from '@/components/charts/RankingBars';
import { StockBadge } from '@/components/StockBadge';
import { Badge, Button, Card, EmptyState, MonthNavigator, ScreenHeader } from '@/components/ui';
import { friendlyError } from '@/lib/errors';
import { fmtCOP, fmtQty, fmtShort, monthKey } from '@/lib/format';
import { getDashboardData } from '@/services/api';
import type { DashboardData, PurchaseSuggestion } from '@/types';

export default function DashboardScreen() {
  const router = useRouter();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [showMenu, setShowMenu] = useState(false);

  const now = new Date();
  const [cursor, setCursor] = useState({ year: now.getFullYear(), month: now.getMonth() });
  const yearMonth = monthKey(new Date(cursor.year, cursor.month, 1));

  const load = useCallback(async () => {
    setError('');
    try {
      setData(await getDashboardData(yearMonth));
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

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  const goMovimiento = (type: 'purchase' | 'sale' | 'adjustment', productId?: string) => {
    setShowMenu(false);
    router.push({
      pathname: '/movimiento-form',
      params: { type, ...(productId ? { product_id: productId } : {}) },
    });
  };

  if (loading && !data) {
    return (
      <View className="flex-1 bg-[#fafaf9] items-center justify-center">
        <ActivityIndicator color="#d97706" />
      </View>
    );
  }

  return (
    <View className="flex-1 bg-[#fafaf9]">
      <ScreenHeader
        title="Dashboard"
        subtitle="Resumen del negocio"
        right={
          <Button
            title="Registrar"
            size="sm"
            icon={<Plus size={16} color="#fff" />}
            onPress={() => setShowMenu(true)}
          />
        }
      />

      <MonthNavigator year={cursor.year} month={cursor.month} onChange={(y, m) => setCursor({ year: y, month: m })} />

      <ScrollView
        className="flex-1 mt-3"
        contentContainerClassName="px-5 pb-10 gap-4"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}>
        {error && !data ? (
          <EmptyState
            icon={<LayoutDashboard size={28} color="#a8a29e" />}
            title="No se pudo cargar el dashboard"
            subtitle={error}
            action={{ label: 'Reintentar', onPress: load }}
          />
        ) : data ? (
          <>
            <View className="flex-row flex-wrap gap-3">
              <KpiCard label="Ventas del mes" value={fmtCOP(data.kpis.monthSales)} tone="text-emerald-600" />
              <KpiCard label="Ganancia" value={fmtCOP(data.kpis.monthProfit)} tone={data.kpis.monthProfit >= 0 ? 'text-emerald-600' : 'text-rose-600'} />
              <KpiCard label="Margen" value={`${data.kpis.monthMargin.toFixed(1)}%`} />
              <KpiCard label="Inventario" value={fmtCOP(data.kpis.inventoryValue)} />
            </View>

            {error ? <Text className="text-sm text-rose-600">{error}</Text> : null}

            <Card>
              <View className="flex-row items-center justify-between mb-3">
                <Text className="text-base font-bold text-stone-900">Ventas por mes</Text>
                <Badge label="12 meses" tone="slate" />
              </View>
              <MonthlyBars data={data.monthly} formatValue={fmtShort} />
              <Text className="text-[10px] text-stone-400 mt-2">
                Verde: mes igual o sobre el promedio · Rojo: bajo el promedio
              </Text>
            </Card>

            <Card>
              <Text className="text-base font-bold text-stone-900 mb-3">Top 5 más vendidos</Text>
              {data.top5.length === 0 ? (
                <Text className="text-sm text-stone-400 text-center py-4">
                  Aún no hay ventas en los últimos 30 días
                </Text>
              ) : (
                <RankingBars
                  items={data.top5.map((r) => ({ label: r.name, value: r.quantity, suffix: 'und' }))}
                  formatValue={fmtQty}
                />
              )}
            </Card>

            {data.bestSelling || data.leastSelling ? (
              <View className="flex-row gap-3">
                {data.bestSelling ? (
                  <Card className="flex-1">
                    <View className="flex-row items-center gap-2 mb-1">
                      <TrendingUp size={16} color="#059669" />
                      <Text className="text-xs font-bold text-stone-500">Más vendido</Text>
                    </View>
                    <Text className="text-sm font-bold text-stone-900" numberOfLines={1}>
                      {data.bestSelling.name}
                    </Text>
                    <Text className="text-xs text-stone-400 mt-0.5">
                      {fmtQty(data.bestSelling.quantity)} und en 30 días
                    </Text>
                  </Card>
                ) : null}
                {data.leastSelling ? (
                  <Card className="flex-1">
                    <View className="flex-row items-center gap-2 mb-1">
                      <TrendingDown size={16} color="#e11d48" />
                      <Text className="text-xs font-bold text-stone-500">Menos vendido</Text>
                    </View>
                    <Text className="text-sm font-bold text-stone-900" numberOfLines={1}>
                      {data.leastSelling.name}
                    </Text>
                    <Text className="text-xs text-stone-400 mt-0.5">
                      {fmtQty(data.leastSelling.quantity)} und en 30 días
                    </Text>
                  </Card>
                ) : null}
              </View>
            ) : null}

            <Card>
              <View className="flex-row items-center gap-2 mb-3">
                <AlertTriangle size={18} color="#d97706" />
                <Text className="text-base font-bold text-stone-900">Por agotarse</Text>
              </View>
              {data.lowStock.length === 0 ? (
                <Text className="text-sm text-stone-400 text-center py-4">Ningún producto por agotarse</Text>
              ) : (
                data.lowStock.slice(0, 8).map((p) => (
                  <View
                    key={p.id}
                    className="flex-row items-center gap-3 py-2.5 border-b border-slate-50 last:border-b-0">
                    <View className="flex-1">
                      <Text className="text-sm font-semibold text-stone-800" numberOfLines={1}>
                        {p.name}
                      </Text>
                      <View className="flex-row items-center gap-2 mt-0.5">
                        <StockBadge stock={p.stock_qty} reorderPoint={p.reorder_point} />
                        <Text className="text-xs text-stone-400">{p.stock_qty} und</Text>
                      </View>
                    </View>
                    <Button
                      title="Entrada"
                      variant="success"
                      size="sm"
                      icon={<ArrowDownCircle size={14} color="#fff" />}
                      onPress={() => goMovimiento('purchase', p.id)}
                    />
                  </View>
                ))
              )}
            </Card>

            <Card>
              <View className="flex-row items-center gap-2 mb-3">
                <ShoppingCart size={18} color="#d97706" />
                <Text className="text-base font-bold text-stone-900">Sugerencias de compra</Text>
              </View>
              {data.suggestions.length === 0 ? (
                <Text className="text-sm text-stone-400 text-center py-4">
                  Sin sugerencias. Todo en orden.
                </Text>
              ) : (
                data.suggestions.slice(0, 8).map((s) => <SuggestionRow key={s.product_id} suggestion={s} />)
              )}
            </Card>
          </>
        ) : null}
      </ScrollView>

      <ActionMenu visible={showMenu} onClose={() => setShowMenu(false)} onSelect={goMovimiento} />
    </View>
  );
}

function KpiCard({ label, value, tone = 'text-stone-900' }: { label: string; value: string; tone?: string }) {
  return (
    <Card className="flex-1 w-[47%] gap-0.5">
      <Text className="text-xs text-stone-400">{label}</Text>
      <Text className={`text-lg font-bold ${tone}`} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
    </Card>
  );
}

function SuggestionRow({ suggestion }: { suggestion: PurchaseSuggestion }) {
  const config = {
    'pedir-mas': {
      label: 'Pedir más',
      bg: 'bg-emerald-50',
      text: 'text-emerald-700',
      detail: `Se vende rápido y queda poco stock. Pide ${suggestion.suggestedQty} botellas.`,
    },
    'pedir-menos': {
      label: 'Pedir menos',
      bg: 'bg-amber-50',
      text: 'text-amber-700',
      detail: 'Vende lento y tienes suficiente stock. Espera antes de reponer.',
    },
    'no-pedir': {
      label: 'No pedir',
      bg: 'bg-rose-50',
      text: 'text-rose-700',
      detail: 'No registra ventas en 30 días. Evita acumular más stock.',
    },
  } as const;

  const meta = config[suggestion.action];

  return (
    <View className={`rounded-xl p-3 ${meta.bg} mb-2`}>
      <View className="flex-row items-center justify-between gap-2">
        <Text className="flex-1 text-sm font-bold text-stone-800" numberOfLines={1}>
          {suggestion.name}
        </Text>
        <Badge label={meta.label} tone={suggestion.action === 'pedir-mas' ? 'green' : suggestion.action === 'pedir-menos' ? 'amber' : 'red'} />
      </View>
      <Text className="text-xs text-stone-600 mt-1">{meta.detail}</Text>
    </View>
  );
}

function ActionMenu({
  visible,
  onClose,
  onSelect,
}: {
  visible: boolean;
  onClose: () => void;
  onSelect: (type: 'purchase' | 'sale' | 'adjustment') => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable className="flex-1 bg-black/40 justify-end" onPress={onClose}>
        <Pressable className="bg-white rounded-t-3xl p-5 pb-8 gap-3">
          <Text className="text-lg font-bold text-stone-900 mb-1">Registrar movimiento</Text>
          <Button
            title="Entrada (compra)"
            variant="success"
            icon={<ArrowDownCircle size={18} color="#fff" />}
            onPress={() => onSelect('purchase')}
          />
          <Button
            title="Salida (venta)"
            variant="destructive"
            icon={<ArrowUpCircle size={18} color="#fff" />}
            onPress={() => onSelect('sale')}
          />
          <Button
            title="Ajuste de stock"
            variant="outline"
            icon={<Scale size={18} color="#b45309" />}
            onPress={() => onSelect('adjustment')}
          />
        </Pressable>
      </Pressable>
    </Modal>
  );
}
