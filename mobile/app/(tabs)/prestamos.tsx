import { useFocusEffect, useRouter } from 'expo-router';
import { ChevronRight, Coins, HandCoins, Plus } from 'lucide-react-native';
import { useCallback, useMemo, useState } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';

import { Badge } from '@/components/ui/Badge';
import { Button, EmptyState, PeriodFilter, ScreenHeader, SegmentedControl } from '@/components/ui';
import { friendlyError } from '@/lib/errors';
import { fmtCOP, fmtDate } from '@/lib/format';
import { buildLoanLedger, loanPaid } from '@/lib/loans';
import { currentMonthPeriod, periodLabel, type Period } from '@/lib/period';
import { getLoans } from '@/services/api';
import type { LoanWithClient } from '@/types';

const FILTERS = [
  { value: 'active' as const, label: 'Activos' },
  { value: 'paid' as const, label: 'Pagados' },
  { value: 'all' as const, label: 'Todos' },
];

type FilterValue = 'all' | 'active' | 'paid';

export default function PrestamosScreen() {
  const router = useRouter();
  const [period, setPeriod] = useState<Period>(() => currentMonthPeriod());
  const [loans, setLoans] = useState<LoanWithClient[]>([]);
  const [filter, setFilter] = useState<FilterValue>('active');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setLoans(await getLoans());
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

  const totals = useMemo(() => {
    let prestado = 0;
    let porCobrar = 0;
    let recuperado = 0;
    for (const loan of loans) {
      recuperado += loanPaid(loan.payments);
      if (loan.status === 'active') {
        prestado += loan.amount;
        porCobrar += buildLoanLedger(loan, loan.payments).totalOutstanding;
      }
    }
    return { prestado, porCobrar, recuperado };
  }, [loans]);

  const filtered = useMemo(() => {
    if (filter === 'active') return loans.filter((loan) => loan.status === 'active');
    const inPeriod = loans.filter(
      (loan) => loan.loan_date >= period.from && loan.loan_date <= period.to,
    );
    if (filter === 'all') return inPeriod;
    return inPeriod.filter((loan) => loan.status === 'paid');
  }, [loans, filter, period.from, period.to]);

  const activeCount = useMemo(() => loans.filter((l) => l.status === 'active').length, [loans]);

  return (
    <View className="flex-1 bg-[#fafaf9]">
      <ScreenHeader
        title="Préstamos"
        subtitle={
          loading
            ? 'Cargando...'
            : `${activeCount} ${activeCount === 1 ? 'activo' : 'activos'} · ${fmtCOP(totals.porCobrar)} por cobrar`
        }
      />

      {filter !== 'active' ? (
        <View className="pb-3">
          <PeriodFilter value={period} onChange={setPeriod} />
        </View>
      ) : null}

      <View className="flex-row gap-3 px-5 pb-3">
        <KpiCard label="Prestado" value={fmtCOP(totals.prestado)} tone="slate" icon={<Coins size={16} color="#57534e" />} />
        <KpiCard label="Por cobrar" value={fmtCOP(totals.porCobrar)} tone="amber" icon={<HandCoins size={16} color="#b45309" />} />
        <KpiCard label="Recuperado" value={fmtCOP(totals.recuperado)} tone="green" icon={<Coins size={16} color="#047857" />} />
      </View>

      <View className="px-5 pb-3">
        <SegmentedControl options={FILTERS} value={filter} onChange={setFilter} />
      </View>

      {error ? <Text className="text-sm text-rose-600 px-5 pb-2">{error}</Text> : null}

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        contentContainerClassName="px-5 pb-32"
        renderItem={({ item }) => <LoanRow loan={item} onPress={() => router.push(`/prestamo-detalle?id=${item.id}`)} />}
        ListEmptyComponent={
          <EmptyState
            icon={<HandCoins size={28} color="#a8a29e" />}
            title={
              loading
                ? 'Cargando...'
                : filter === 'all'
                  ? 'Sin préstamos'
                  : filter === 'active'
                    ? 'Sin préstamos activos'
                    : 'Sin resultados'
            }
            subtitle={
              filter === 'active'
                ? 'Presta dinero a tus clientes y lleva el control de abonos aquí'
                : filter === 'paid'
                  ? `No hay préstamos pagados en ${periodLabel(period)}`
                  : `No hay préstamos registrados en ${periodLabel(period)}`
            }
          />
        }
      />

      <View className="absolute bottom-0 inset-x-0 px-5 pb-6 pt-2 bg-[#fafaf9] border-t border-slate-100">
        <Button title="Nuevo préstamo" icon={<Plus size={18} color="#fff" />} onPress={() => router.push('/prestamo-form')} />
      </View>
    </View>
  );
}

function KpiCard({
  label,
  value,
  tone,
  icon,
}: {
  label: string;
  value: string;
  tone: 'slate' | 'amber' | 'green';
  icon: React.ReactNode;
}) {
  const tones = {
    slate: 'bg-white border-slate-100',
    amber: 'bg-amber-50 border-amber-100',
    green: 'bg-emerald-50 border-emerald-100',
  } as const;
  return (
    <View className={`flex-1 rounded-2xl border p-3 gap-1 ${tones[tone]}`}>
      <View className="flex-row items-center gap-1.5">
        {icon}
        <Text className="text-xs font-medium text-stone-500">{label}</Text>
      </View>
      <Text className="text-sm font-bold text-stone-800" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
        {value}
      </Text>
    </View>
  );
}

function LoanRow({ loan, onPress }: { loan: LoanWithClient; onPress: () => void }) {
  const ledger = buildLoanLedger(loan, loan.payments);
  const outstanding = ledger.totalOutstanding;
  const isActive = loan.status === 'active';
  const nextPayment = isActive ? ledger.nextPayment : null;
  const overdue = nextPayment?.status === 'overdue';
  const partial = nextPayment?.status === 'partial';
  return (
    <Pressable
      onPress={onPress}
      className="flex-row items-center gap-3 py-3 border-b border-slate-100">
      <View className={`w-10 h-10 rounded-full items-center justify-center ${isActive ? 'bg-amber-50' : 'bg-emerald-50'}`}>
        <HandCoins size={18} color={isActive ? '#b45309' : '#047857'} />
      </View>
      <View className="flex-1 gap-0.5">
        <Text className="text-sm font-semibold text-stone-800" numberOfLines={1}>
          {loan.client?.name ?? 'Cliente eliminado'}
        </Text>
        {loan.notes ? (
          <Text className="text-xs text-stone-400" numberOfLines={1}>
            {loan.notes}
          </Text>
        ) : null}
        <View className="flex-row items-center gap-2">
          <Text className="text-xs text-stone-400">{fmtDate(loan.loan_date)}</Text>
          {loan.interest_rate > 0 ? (
            <Text className="text-xs font-semibold text-amber-700">{loan.interest_rate}% interés</Text>
          ) : null}
          <Badge label={isActive ? 'Activo' : 'Pagado'} tone={isActive ? 'amber' : 'green'} />
        </View>
        {nextPayment ? (
          <Text
            className={`text-xs font-semibold ${
              overdue ? 'text-rose-600' : partial ? 'text-amber-600' : 'text-sky-700'
            }`}
          >
            {overdue ? 'Vencida' : partial ? 'Capital pendiente' : 'Próx. pago'}: {fmtDate(nextPayment.due_date)}
          </Text>
        ) : null}
        {isActive ? (
          <Text className="text-[11px] text-stone-400">
            Capital {fmtCOP(ledger.outstandingCapital)} · Interés {fmtCOP(ledger.outstandingInterest)}
          </Text>
        ) : null}
      </View>
      <View className="items-end gap-0.5">
        {isActive ? (
          <>
            <Text className="text-sm font-bold text-stone-800">{fmtCOP(ledger.outstandingCapital)}</Text>
            <Text className="text-[10px] font-semibold text-rose-600">Saldo más capital: {fmtCOP(outstanding)}</Text>
          </>
        ) : (
          <Text className="text-sm font-bold text-emerald-700">Pagado</Text>
        )}
      </View>
      <ChevronRight size={16} color="#d6d3d1" />
    </Pressable>
  );
}
