import { useFocusEffect } from 'expo-router';
import { TrendingDown, TrendingUp, Wallet } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { ActivityIndicator, ScrollView, Text, View } from 'react-native';

import { MovementItem } from '@/components/MovementItem';
import { Card, EmptyState, MonthNavigator, ScreenHeader } from '@/components/ui';
import { friendlyError } from '@/lib/errors';
import { fmtCOP, fmtQty, monthKey } from '@/lib/format';
import { getFinancesData } from '@/services/api';
import type { FinanceData } from '@/types';

const MONTH_NAMES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];

export default function FinanzasScreen() {
  const now = new Date();
  const [cursor, setCursor] = useState({ year: now.getFullYear(), month: now.getMonth() });
  const [data, setData] = useState<FinanceData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const yearMonth = monthKey(new Date(cursor.year, cursor.month, 1));

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setData(await getFinancesData(yearMonth));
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

  const title = `${MONTH_NAMES[cursor.month]} ${cursor.year}`;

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
        title="Finanzas"
        subtitle="Controla el dinero del negocio"
        right={<Wallet size={24} color="#d97706" />}
      />

      <MonthNavigator
        year={cursor.year}
        month={cursor.month}
        onChange={(y, m) => setCursor({ year: y, month: m })}
      />

      <ScrollView className="flex-1 mt-4" contentContainerClassName="px-5 pb-10 gap-4">
        {error ? (
          <EmptyState
            icon={<Wallet size={28} color="#a8a29e" />}
            title="No se pudo cargar"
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

            <Card className="gap-3">
              <Text className="text-base font-bold text-stone-900">Detalle del mes</Text>
              <DetailRow label="Inversión en compras" value={fmtCOP(data.purchases)} />
              <DetailRow label="Botellas entrada (compras)" value={`${fmtQty(data.bottlesIn)} und`} />
              <DetailRow label="Botellas salida (ventas)" value={`${fmtQty(data.kpis.monthBottles)} und`} />
              <DetailRow label="Devoluciones de venta" value={fmtCOP(data.returnSales)} />
              <DetailRow label="Devoluciones de compra" value={fmtCOP(data.returnPurchases)} />
              <DetailRow label="Ajustes (botellas netas)" value={fmtQty(data.adjustments)} />
            </Card>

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
                  <TrendingDown size={18} color="#e11d48" />
                  <Text className="text-sm font-bold text-stone-900">Costo</Text>
                </View>
                <Text className="text-xl font-bold text-rose-600" numberOfLines={1} adjustsFontSizeToFit>
                  {fmtCOP(data.kpis.monthCost)}
                </Text>
              </Card>
            </View>

            <View>
              <Text className="text-base font-bold text-stone-900 mb-1">Movimientos de {title.toLowerCase()}</Text>
              <Card>
                {data.movements.length === 0 ? (
                  <Text className="text-sm text-stone-400 text-center py-4">
                    Sin movimientos en este mes
                  </Text>
                ) : (
                  data.movements.slice(0, 30).map((mv) => (
                    <MovementItem
                      key={mv.id}
                      productName={mv.products?.name ?? 'Producto'}
                      type={mv.type}
                      quantity={mv.quantity}
                      unitPrice={mv.unit_price}
                      date={mv.movement_date}
                      clientName={mv.client?.name ?? null}
                    />
                  ))
                )}
              </Card>
            </View>
          </>
        ) : null}
      </ScrollView>
    </View>
  );
}

function KpiCard({ label, value, tone = 'text-stone-900' }: { label: string; value: string; tone?: string }) {
  return (
    <Card className="w-[47%] flex-1 gap-0.5">
      <Text className="text-xs text-stone-400">{label}</Text>
      <Text className={`text-lg font-bold ${tone}`} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
    </Card>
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
