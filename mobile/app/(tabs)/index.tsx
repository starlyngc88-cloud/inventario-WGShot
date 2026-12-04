import { useFocusEffect, useRouter } from 'expo-router';
import {
  AlertTriangle,
  ArrowDownCircle,
  CalendarDays,
  HandCoins,
  Info,
  LayoutDashboard,
  Package,
  RefreshCw,
  ShoppingCart,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';

import { MonthlyBars } from '@/components/charts/MonthlyBars';
import { StockBadge } from '@/components/StockBadge';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  IconButton,
  MonthNavigator,
  ScreenHeader,
  SegmentedControl,
} from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { friendlyError } from '@/lib/errors';
import { fmtCOP, fmtDate, fmtQty, fmtShort, monthKey } from '@/lib/format';
import { getDashboardData, getFinancesData } from '@/services/api';
import type { DashboardData, FinanceData, PurchaseSuggestion } from '@/types';

type DashboardTab = 'resumen' | 'inventario' | 'prestamos' | 'finanzas';

export default function DashboardScreen() {
  const router = useRouter();
  const { company } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [finance, setFinance] = useState<FinanceData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<DashboardTab>('resumen');

  const now = new Date();
  const [cursor, setCursor] = useState({ year: now.getFullYear(), month: now.getMonth() });
  const yearMonth = monthKey(new Date(cursor.year, cursor.month, 1));

  const load = useCallback(async () => {
    setError('');
    try {
      const [dashboardData, financeData] = await Promise.all([
        getDashboardData(yearMonth),
        getFinancesData(yearMonth),
      ]);
      setData(dashboardData);
      setFinance(financeData);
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
        title="Inicio"
        subtitle={company?.company_name ?? 'Resumen del negocio'}
        right={
          <IconButton
            icon={<RefreshCw size={18} color="#b45309" />}
            onPress={onRefresh}
            accessibilityLabel="Actualizar"
          />
        }
      />

      <ScrollView
        className="flex-1"
        contentContainerClassName="pb-6"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}>
        <MonthNavigator
          year={cursor.year}
          month={cursor.month}
          onChange={(y, m) => setCursor({ year: y, month: m })}
        />

        {error && !data ? (
          <View className="px-5 mt-4">
            <EmptyState
              icon={<LayoutDashboard size={28} color="#a8a29e" />}
              title="No se pudo cargar el dashboard"
              subtitle={error}
              action={{ label: 'Reintentar', onPress: load }}
            />
          </View>
        ) : data ? (
          <>
            <View className="px-5 mt-3 gap-2">
              <View className="flex-row gap-2">
                <KpiCard
                  label="Ventas del mes"
                  value={fmtCOP(data.kpis.monthSales)}
                  hint={`${data.kpis.monthMargin.toFixed(1)}% margen`}
                  icon={<TrendingUp size={16} color="#059669" />}
                />
                <KpiCard
                  label="Ganancia"
                  value={fmtCOP(data.kpis.monthProfit)}
                  hint={`${fmtQty(data.kpis.monthBottles)} botellas`}
                  tone={data.kpis.monthProfit >= 0 ? 'text-emerald-600' : 'text-rose-600'}
                  icon={<Wallet size={16} color="#b45309" />}
                />
              </View>
              <View className="flex-row gap-2">
                <KpiCard
                  label="Inventario"
                  value={fmtCOP(data.kpis.inventoryValue)}
                  hint={`${data.productCount} productos`}
                  icon={<Package size={16} color="#b45309" />}
                />
                <KpiCard
                  label="Préstamos"
                  value={String(data.loans.activeCount)}
                  hint={`${fmtCOP(data.loans.outstanding)} por cobrar`}
                  tone={data.loans.dueSoon > 0 ? 'text-rose-600' : 'text-stone-900'}
                  icon={<HandCoins size={16} color="#0284c7" />}
                />
              </View>
            </View>

            <View className="px-5 mt-3">
              <SegmentedControl
                value={tab}
                onChange={setTab}
                options={[
                  { value: 'resumen', label: 'Resumen' },
                  { value: 'inventario', label: 'Inventario' },
                  { value: 'prestamos', label: 'Préstamos' },
                  { value: 'finanzas', label: 'Finanzas' },
                ]}
              />
            </View>

            <View className="px-5 mt-2 gap-2">
              {tab === 'resumen' ? <ResumenTab data={data} /> : null}
              {tab === 'inventario' ? (
                <InventarioTab
                  data={data}
                  onEntry={(productId) => goMovimiento('purchase', productId)}
                  onVerTodo={() => router.push('/inventario')}
                />
              ) : null}
              {tab === 'prestamos' ? (
                <PrestamosTab
                  data={data}
                  onNuevo={() => router.push('/prestamo-form')}
                  onVerTodo={() => router.push('/prestamos')}
                  onOpen={(id) => router.push({ pathname: '/prestamo-detalle', params: { id } })}
                />
              ) : null}
              {tab === 'finanzas' ? <FinanzasTab data={finance} /> : null}
            </View>
          </>
        ) : null}
      </ScrollView>
    </View>
  );
}

function KpiCard({
  label,
  value,
  hint,
  tone = 'text-stone-900',
  icon,
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: string;
  icon: React.ReactNode;
}) {
  return (
    <Card className="flex-1 gap-0.5 p-2.5">
      <View className="flex-row items-center justify-between gap-1">
        <Text className="text-[10px] font-medium text-stone-400 flex-1" numberOfLines={1}>
          {label}
        </Text>
        {icon}
      </View>
      <Text
        className={`text-base font-bold ${tone}`}
        numberOfLines={1}
        adjustsFontSizeToFit>
        {value}
      </Text>
      {hint ? (
        <Text className="text-[9px] text-stone-400" numberOfLines={1}>
          {hint}
        </Text>
      ) : null}
    </Card>
  );
}

function ResumenTab({ data }: { data: DashboardData }) {
  const top5Max = Math.max(...data.top5.map((r) => r.quantity), 1);

  return (
    <>
      <Card className="gap-1.5 p-3">
        <View className="flex-row items-center justify-between">
          <Text className="text-xs font-bold text-stone-900">Ventas por mes</Text>
          <Badge label="12 meses" tone="slate" />
        </View>
        <MonthlyBars data={data.monthly} formatValue={fmtShort} height={44} />
      </Card>

      <Card className="gap-2 p-3">
        <View className="flex-row items-center justify-between">
          <Text className="text-xs font-bold text-stone-900">Top 5 más vendidos</Text>
          <Badge label="30 días" tone="slate" />
        </View>
        {data.top5.length === 0 ? (
          <Text className="text-xs text-stone-400 text-center py-2">
            Aún no hay ventas en los últimos 30 días
          </Text>
        ) : (
          <View className="gap-1.5">
            {data.top5.map((item, index) => {
              const pct = Math.max((item.quantity / top5Max) * 100, 4);
              return (
                <View key={item.product_id} className="flex-row items-center gap-2">
                  <Text className="text-[10px] font-bold text-amber-600 w-3">{index + 1}</Text>
                  <View className="flex-1 gap-1">
                    <View className="flex-row items-center justify-between gap-2">
                      <Text className="text-xs font-medium text-stone-700 flex-1" numberOfLines={1}>
                        {item.name}
                      </Text>
                      <Text className="text-[10px] font-semibold text-stone-500">
                        {fmtQty(item.quantity)} und
                      </Text>
                    </View>
                    <View className="h-1 rounded-full bg-slate-100 overflow-hidden">
                      <View
                        className="h-full rounded-full bg-amber-500"
                        style={{ width: `${pct}%` }}
                      />
                    </View>
                  </View>
                </View>
              );
            })}
          </View>
        )}
        {data.bestSelling || data.leastSelling ? (
          <View className="flex-row gap-3 border-t border-slate-50 pt-1.5">
            {data.bestSelling ? (
              <View className="flex-1 flex-row items-center gap-1">
                <TrendingUp size={12} color="#059669" />
                <Text className="text-[10px] text-stone-400 flex-1" numberOfLines={1}>
                  Más: {data.bestSelling.name}
                </Text>
              </View>
            ) : null}
            {data.leastSelling ? (
              <View className="flex-1 flex-row items-center gap-1">
                <TrendingDown size={12} color="#e11d48" />
                <Text className="text-[10px] text-stone-400 flex-1" numberOfLines={1}>
                  Menos: {data.leastSelling.name}
                </Text>
              </View>
            ) : null}
          </View>
        ) : null}
      </Card>
    </>
  );
}

function InventarioTab({
  data,
  onEntry,
  onVerTodo,
}: {
  data: DashboardData;
  onEntry: (productId: string) => void;
  onVerTodo: () => void;
}) {
  return (
    <>
      <Card className="gap-2">
        <View className="flex-row items-center justify-between">
          <View className="flex-row items-center gap-2">
            <AlertTriangle size={16} color="#d97706" />
            <Text className="text-sm font-bold text-stone-900">Por agotarse</Text>
          </View>
          <Pressable onPress={onVerTodo} accessibilityRole="button">
            <Text className="text-xs font-semibold text-amber-700">Ver todo</Text>
          </Pressable>
        </View>
        {data.lowStock.length === 0 ? (
          <Text className="text-xs text-stone-400 text-center py-3">Ningún producto por agotarse</Text>
        ) : (
          data.lowStock.slice(0, 5).map((product) => (
            <View
              key={product.id}
              className="flex-row items-center gap-2 py-2 border-b border-slate-50 last:border-b-0">
              <View className="flex-1">
                <Text className="text-xs font-semibold text-stone-800" numberOfLines={1}>
                  {product.name}
                </Text>
                <View className="flex-row items-center gap-2 mt-0.5">
                  <StockBadge stock={product.stock_qty} reorderPoint={product.reorder_point} />
                  <Text className="text-[10px] text-stone-400">{product.stock_qty} und</Text>
                </View>
              </View>
              <IconButton
                icon={<ArrowDownCircle size={18} color="#059669" />}
                onPress={() => onEntry(product.id)}
                accessibilityLabel={`Registrar entrada de ${product.name}`}
              />
            </View>
          ))
        )}
      </Card>

      <Card className="gap-2">
        <View className="flex-row items-center gap-2">
          <ShoppingCart size={16} color="#d97706" />
          <Text className="text-sm font-bold text-stone-900">Sugerencias de compra</Text>
        </View>
        {data.suggestions.length === 0 ? (
          <Text className="text-xs text-stone-400 text-center py-3">Sin sugerencias. Todo en orden.</Text>
        ) : (
          <View className="gap-1.5">
            {data.suggestions.slice(0, 5).map((suggestion) => (
              <SuggestionRow key={suggestion.product_id} suggestion={suggestion} />
            ))}
            {data.suggestions.length > 5 ? (
              <Text className="text-[10px] text-stone-400 text-center">
                +{data.suggestions.length - 5} sugerencias más
              </Text>
            ) : null}
          </View>
        )}
      </Card>
    </>
  );
}

function FinanzasTab({ data }: { data: FinanceData | null }) {
  const showFinanceInfo = () => {
    Alert.alert(
      'Costo y ganancia',
      'Costo: lo que te costaron las botellas vendidas. No es una pérdida.\n\nGanancia: ventas del mes − costo de lo vendido.\n\nSe calcula con el costo actual de cada producto.',
    );
  };

  if (!data) return null;

  return (
    <>
      <Card className="gap-3">
        <Text className="text-base font-bold text-stone-900">Detalle del mes</Text>
        <DetailRow label="Inversión en compras" value={fmtCOP(data.purchases)} />
        <DetailRow label="Botellas entrada (compras)" value={`${fmtQty(data.bottlesIn)} und`} />
        <DetailRow label="Botellas salida (ventas)" value={`${fmtQty(data.kpis.monthBottles)} und`} />
        <DetailRow label="Devoluciones de venta" value={fmtCOP(data.returnSales)} />
        <DetailRow label="Devoluciones de compra" value={fmtCOP(data.returnPurchases)} />
        <DetailRow label="Ajustes (botellas netas)" value={fmtQty(data.adjustments)} />
      </Card>

      <View className="gap-1.5">
        <View className="flex-row items-center justify-between">
          <Text className="text-base font-bold text-stone-900">Ganancia y costo</Text>
          <Pressable
            onPress={showFinanceInfo}
            accessibilityRole="button"
            accessibilityLabel="Explicación de costo y ganancia"
            hitSlop={8}
            className="flex-row items-center gap-1">
            <Info size={16} color="#a8a29e" />
            <Text className="text-[10px] text-stone-400">¿Qué es?</Text>
          </Pressable>
        </View>
        <View className="flex-row gap-3">
          <Card className="flex-1">
            <View className="flex-row items-center gap-2 mb-1">
              <TrendingUp size={18} color="#059669" />
              <Text className="text-sm font-bold text-stone-900">Ganancia</Text>
            </View>
            <Text className="text-xl font-bold text-emerald-600" numberOfLines={1} adjustsFontSizeToFit>
              {fmtCOP(data.kpis.monthProfit)}
            </Text>
          </Card>
          <Card className="flex-1">
            <View className="flex-row items-center gap-2 mb-1">
              <TrendingDown size={18} color="#b45309" />
              <Text className="text-sm font-bold text-stone-900">Costo vendido</Text>
            </View>
            <Text className="text-xl font-bold text-stone-800" numberOfLines={1} adjustsFontSizeToFit>
              {fmtCOP(data.kpis.monthCost)}
            </Text>
          </Card>
        </View>
      </View>
    </>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <View className="flex-row items-center justify-between gap-3 py-0.5">
      <Text className="flex-1 text-sm text-stone-500">{label}</Text>
      <Text className="text-sm font-semibold text-stone-800 text-right" numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
    </View>
  );
}

function PrestamosTab({
  data,
  onNuevo,
  onVerTodo,
  onOpen,
}: {
  data: DashboardData;
  onNuevo: () => void;
  onVerTodo: () => void;
  onOpen: (id: string) => void;
}) {
  const { loans } = data;
  return (
    <>
      <Card className="gap-3">
        <View className="flex-row items-center justify-between">
          <View className="flex-row items-center gap-2">
            <HandCoins size={16} color="#0284c7" />
            <Text className="text-sm font-bold text-stone-900">Préstamos</Text>
          </View>
          <Button title="Nuevo" size="sm" variant="outline" onPress={onNuevo} />
        </View>
        <View className="flex-row gap-2">
          <MiniStat label="Activos" value={String(loans.activeCount)} />
          <MiniStat label="Por cobrar" value={fmtCOP(loans.outstanding)} />
          <MiniStat
            label="Por vencer"
            value={String(loans.dueSoon)}
            tone={loans.dueSoon > 0 ? 'text-rose-600' : 'text-stone-900'}
          />
        </View>
      </Card>

      <Card className="gap-2">
        <View className="flex-row items-center justify-between">
          <Text className="text-sm font-bold text-stone-900">Próximos vencimientos</Text>
          <Pressable onPress={onVerTodo} accessibilityRole="button">
            <Text className="text-xs font-semibold text-amber-700">Ver todo</Text>
          </Pressable>
        </View>
        {loans.preview.length === 0 ? (
          <Text className="text-xs text-stone-400 text-center py-3">Sin préstamos activos</Text>
        ) : (
          loans.preview.map((loan) => (
            <Pressable
              key={loan.id}
              onPress={() => onOpen(loan.id)}
              accessibilityRole="button"
              className="flex-row items-center gap-3 py-2 border-b border-slate-50 last:border-b-0">
              <View className="w-8 h-8 rounded-lg bg-sky-50 items-center justify-center">
                <CalendarDays size={14} color="#0284c7" />
              </View>
              <View className="flex-1">
                <Text className="text-xs font-semibold text-stone-800" numberOfLines={1}>
                  {loan.clientName}
                </Text>
                <Text className="text-[10px] text-stone-400">
                  {loan.dueDate ? `Vence ${fmtDate(loan.dueDate)}` : 'Sin fecha'}
                </Text>
              </View>
              <Text className="text-xs font-semibold text-stone-700">{fmtCOP(loan.balance)}</Text>
            </Pressable>
          ))
        )}
      </Card>
    </>
  );
}

function MiniStat({ label, value, tone = 'text-stone-900' }: { label: string; value: string; tone?: string }) {
  return (
    <View className="flex-1 bg-stone-50 rounded-xl p-2 gap-0.5">
      <Text className="text-[10px] text-stone-400" numberOfLines={1}>
        {label}
      </Text>
      <Text className={`text-sm font-bold ${tone}`} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
    </View>
  );
}

function SuggestionRow({ suggestion }: { suggestion: PurchaseSuggestion }) {
  const config = {
    'pedir-mas': {
      label: 'Pedir más',
      bg: 'bg-emerald-50',
      detail: `Se vende rápido y queda poco. Pide ${suggestion.suggestedQty} botellas.`,
    },
    'pedir-menos': {
      label: 'Pedir menos',
      bg: 'bg-amber-50',
      detail: 'Vende lento y tienes suficiente stock. Espera antes de reponer.',
    },
    'no-pedir': {
      label: 'No pedir',
      bg: 'bg-rose-50',
      detail: 'No registra ventas en 30 días. Evita acumular más stock.',
    },
  } as const;

  const meta = config[suggestion.action];

  return (
    <View className={`rounded-lg p-2 ${meta.bg}`}>
      <View className="flex-row items-center justify-between gap-2">
        <Text className="flex-1 text-xs font-bold text-stone-800" numberOfLines={1}>
          {suggestion.name}
        </Text>
        <Badge
          label={meta.label}
          tone={
            suggestion.action === 'pedir-mas'
              ? 'green'
              : suggestion.action === 'pedir-menos'
                ? 'amber'
                : 'red'
          }
        />
      </View>
      <Text className="text-[10px] text-stone-600 mt-0.5" numberOfLines={2}>
        {meta.detail}
      </Text>
    </View>
  );
}
