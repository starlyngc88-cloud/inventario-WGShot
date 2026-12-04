import { useFocusEffect } from 'expo-router';
import { ArrowDownCircle, ArrowUpCircle, BarChart3, ChevronDown, ChevronsUpDown, HandCoins, Package } from 'lucide-react-native';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { StockBadge } from '@/components/StockBadge';
import { Badge, Card, EmptyState, MonthNavigator, ScreenHeader, SegmentedControl } from '@/components/ui';
import { friendlyError } from '@/lib/errors';
import { fmtCOP, fmtDate, fmtQty, monthKey, monthLabel, parseDateString } from '@/lib/format';
import { groupProductsByCategory } from '@/lib/groups';
import { buildLoanLedger, loanPaid } from '@/lib/loans';
import { getInventoryReport, getLoans } from '@/services/api';
import type { LoanWithClient, ProductWithMonthMovement } from '@/types';

const REPORTS = [
  { value: 'inventario' as const, label: 'Inventario' },
  { value: 'prestamos' as const, label: 'Préstamos' },
];

const INVENTORY_VIEWS = [
  { value: 'agrupado' as const, label: 'Agrupado' },
  { value: 'lista' as const, label: 'Lista' },
];

export default function InformesScreen() {
  const now = new Date();
  const [cursor, setCursor] = useState({ year: now.getFullYear(), month: now.getMonth() });
  const yearMonth = monthKey(new Date(cursor.year, cursor.month, 1));

  const [report, setReport] = useState<'inventario' | 'prestamos'>('inventario');
  const [products, setProducts] = useState<ProductWithMonthMovement[]>([]);
  const [loans, setLoans] = useState<LoanWithClient[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [view, setView] = useState<'agrupado' | 'lista'>('agrupado');
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(new Set());

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [inv, loansData] = await Promise.all([getInventoryReport(yearMonth), getLoans()]);
      setProducts(inv);
      setLoans(loansData);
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

  const groups = groupProductsByCategory(products);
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

  const monthLoans = useMemo(
    () => loans.filter((l) => monthKey(parseDateString(l.loan_date)) === yearMonth),
    [loans, yearMonth],
  );

  const loanTotals = useMemo(() => {
    let prestado = 0;
    let porCobrar = 0;
    let recuperado = 0;
    for (const l of monthLoans) {
      recuperado += loanPaid(l.payments);
      if (l.status === 'active') {
        prestado += l.amount;
        porCobrar += buildLoanLedger(l, l.payments).totalOutstanding;
      }
    }
    return { prestado, porCobrar, recuperado };
  }, [monthLoans]);

  const byClient = useMemo(() => {
    const map = new Map<string, { name: string; prestado: number; porCobrar: number; loans: number }>();
    for (const l of monthLoans) {
      const entry = map.get(l.client_id) ?? {
        name: l.client?.name ?? 'Cliente eliminado',
        prestado: 0,
        porCobrar: 0,
        loans: 0,
      };
      entry.loans += 1;
      if (l.status === 'active') {
        entry.prestado += l.amount;
        entry.porCobrar += buildLoanLedger(l, l.payments).totalOutstanding;
      }
      map.set(l.client_id, entry);
    }
    return [...map.values()].sort((a, b) => b.porCobrar - a.porCobrar);
  }, [monthLoans]);

  return (
    <View className="flex-1 bg-[#fafaf9]">
      <ScreenHeader
        title="Informes"
        subtitle={
          loading
            ? 'Cargando...'
            : report === 'prestamos'
              ? `${monthLoans.length} préstamos en ${monthLabel(yearMonth)}`
              : 'Inventario general'
        }
        right={<BarChart3 size={22} color="#d97706" />}
      />

      <View className="px-5 pb-3">
        <SegmentedControl options={REPORTS} value={report} onChange={setReport} />
      </View>

      <MonthNavigator
        year={cursor.year}
        month={cursor.month}
        onChange={(y, m) => setCursor({ year: y, month: m })}
      />

      {report === 'inventario' ? (
        <View className="px-5 pb-3">
          <SegmentedControl options={INVENTORY_VIEWS} value={view} onChange={setView} />
        </View>
      ) : null}

      {report === 'inventario' && view === 'agrupado' ? (
        <View className="px-5 pt-3 pb-1 flex-row items-center justify-between">
          <Text className="text-sm font-semibold text-stone-500">{products.length} productos</Text>
          <Pressable
            onPress={toggleAll}
            accessibilityRole="button"
            className="flex-row items-center gap-1 px-3 py-1.5 rounded-full bg-white border border-slate-200">
            <ChevronsUpDown size={14} color="#57534e" />
            <Text className="text-xs font-medium text-stone-600">
              {allCollapsed ? 'Agrupar todo' : 'Desagrupar todo'}
            </Text>
          </Pressable>
        </View>
      ) : null}

      <ScrollView className="flex-1 mt-3" contentContainerClassName="px-5 pb-10 gap-4">
        {loading ? (
          <Text className="text-stone-400 text-center mt-10">Cargando...</Text>
        ) : error ? (
          <EmptyState
            icon={<BarChart3 size={28} color="#a8a29e" />}
            title="No se pudo cargar el informe"
            subtitle={error}
            action={{ label: 'Reintentar', onPress: load }}
          />
        ) : report === 'prestamos' ? (
          monthLoans.length === 0 ? (
            <EmptyState
              icon={<HandCoins size={28} color="#a8a29e" />}
              title="Sin préstamos en el mes"
              subtitle={`No hay préstamos registrados en ${monthLabel(yearMonth)}`}
            />
          ) : (
            <>
              <View className="flex-row gap-3">
                <LoanKpiCard label="Prestado" value={fmtCOP(loanTotals.prestado)} />
                <LoanKpiCard label="Por cobrar" value={fmtCOP(loanTotals.porCobrar)} accent="amber" />
                <LoanKpiCard label="Recuperado" value={fmtCOP(loanTotals.recuperado)} accent="green" />
              </View>

              <View className="gap-1.5">
                <Text className="text-sm font-semibold text-stone-800">Por cliente</Text>
                <Card className="gap-3">
                  {byClient.map((c) => (
                    <View
                      key={c.name}
                      className="flex-row items-center gap-3 border-b border-slate-50 pb-2 last:border-b-0 last:pb-0">
                      <View className="flex-1 gap-0.5">
                        <Text className="text-sm font-semibold text-stone-800" numberOfLines={1}>
                          {c.name}
                        </Text>
                        <Text className="text-xs text-stone-400">
                          {c.loans} {c.loans === 1 ? 'préstamo' : 'préstamos'}
                        </Text>
                      </View>
                      <View className="items-end gap-0.5 shrink-0">
                        <Text className="text-sm font-bold text-stone-800" adjustsFontSizeToFit>
                          {fmtCOP(c.porCobrar)}
                        </Text>
                        <Text className="text-xs text-stone-400">prestado {fmtCOP(c.prestado)}</Text>
                      </View>
                    </View>
                  ))}
                </Card>
              </View>

              <View className="gap-1.5">
                <Text className="text-sm font-semibold text-stone-800">Detalle de préstamos</Text>
                <Card className="gap-3">
                  {monthLoans.map((l) => (
                    <LoanReportRow key={l.id} loan={l} />
                  ))}
                </Card>
              </View>
            </>
          )
        ) : products.length === 0 ? (
          <EmptyState
            icon={<Package size={28} color="#a8a29e" />}
            title="Sin productos"
            subtitle="No hay productos activos registrados"
          />
        ) : view === 'agrupado' ? (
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
                  <Card className="gap-3">
                    {group.items.map((p) => (
                      <ReportRow key={p.id} product={p} />
                    ))}
                  </Card>
                ) : null}
              </View>
            );
          })
        ) : (
          <Card className="gap-3">
            {products.map((p) => (
              <ReportRow key={p.id} product={p} />
            ))}
          </Card>
        )}
      </ScrollView>
    </View>
  );
}

function ReportRow({ product }: { product: ProductWithMonthMovement }) {
  return (
    <View className="flex-row items-center gap-3 border-b border-slate-50 pb-2 last:border-b-0 last:pb-0">
      <View className="flex-1 gap-0.5">
        <Text className="text-sm font-semibold text-stone-800" numberOfLines={1}>
          {product.name}
        </Text>
        <Text className="text-xs text-stone-400" numberOfLines={1}>
          {product.presentation_ml} ml{product.brand ? ` · ${product.brand}` : ''}
        </Text>
        <View className="flex-row items-center gap-3 mt-0.5">
          <View className="flex-row items-center gap-1">
            <ArrowDownCircle size={12} color="#059669" />
            <Text className="text-[10px] text-stone-500">{fmtQty(product.monthIn)}</Text>
          </View>
          <View className="flex-row items-center gap-1">
            <ArrowUpCircle size={12} color="#e11d48" />
            <Text className="text-[10px] text-stone-500">{fmtQty(product.monthOut)}</Text>
          </View>
        </View>
      </View>
      <View className="items-end gap-0.5 shrink-0">
        <StockBadge stock={product.stock_qty} reorderPoint={product.reorder_point} />
        <Text className="text-sm font-bold text-stone-900" numberOfLines={1} adjustsFontSizeToFit>
          {fmtQty(product.stock_qty)}
        </Text>
      </View>
    </View>
  );
}

function LoanReportRow({ loan }: { loan: LoanWithClient }) {
  const ledger = buildLoanLedger(loan, loan.payments);
  const isActive = loan.status === 'active';
  return (
    <View className="flex-row items-center gap-3 border-b border-slate-50 pb-2 last:border-b-0 last:pb-0">
      <View className="flex-1 gap-0.5">
        <Text className="text-sm font-semibold text-stone-800" numberOfLines={1}>
          {loan.client?.name ?? 'Cliente eliminado'}
        </Text>
        <View className="flex-row items-center gap-2">
          <Text className="text-xs text-stone-400">{fmtDate(loan.loan_date)}</Text>
          {loan.interest_rate > 0 ? (
            <Text className="text-xs font-semibold text-amber-700">{loan.interest_rate}%</Text>
          ) : null}
          <Badge label={isActive ? 'Activo' : 'Pagado'} tone={isActive ? 'amber' : 'green'} />
        </View>
      </View>
      <View className="items-end gap-0.5 shrink-0">
        <Text className="text-sm font-bold text-stone-800" adjustsFontSizeToFit>
          {fmtCOP(loan.amount)}
        </Text>
        {isActive ? (
          <>
            <Text className="text-xs font-semibold text-rose-600">
              Debe {fmtCOP(ledger.totalOutstanding)}
            </Text>
            <Text className="text-[11px] text-stone-400">
              Capital {fmtCOP(ledger.outstandingCapital)} · Interés{' '}
              {fmtCOP(ledger.outstandingInterest)}
            </Text>
          </>
        ) : null}
      </View>
    </View>
  );
}

function LoanKpiCard({
  label,
  value,
  accent,
}: {
  label: string;
  value: string;
  accent?: 'amber' | 'green';
}) {
  const cardTone =
    accent === 'amber' ? 'bg-amber-50 border-amber-100' : accent === 'green' ? 'bg-emerald-50 border-emerald-100' : 'bg-white border-slate-100';
  const valueTone =
    accent === 'amber' ? 'text-amber-700' : accent === 'green' ? 'text-emerald-700' : 'text-stone-800';
  return (
    <View className={`flex-1 rounded-2xl border p-3 gap-1 ${cardTone}`}>
      <Text className="text-xs font-medium text-stone-500">{label}</Text>
      <Text className={`text-sm font-bold ${valueTone}`} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
        {value}
      </Text>
    </View>
  );
}
