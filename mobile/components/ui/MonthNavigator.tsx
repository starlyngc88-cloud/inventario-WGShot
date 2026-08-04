import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

import { Badge } from './Badge';

const MONTH_NAMES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];

interface MonthNavigatorProps {
  year: number;
  month: number;
  onChange: (year: number, month: number) => void;
}

export function MonthNavigator({ year, month, onChange }: MonthNavigatorProps) {
  const now = new Date();
  const isCurrent = year === now.getFullYear() && month === now.getMonth();

  const shift = (delta: number) => {
    const d = new Date(year, month + delta, 1);
    onChange(d.getFullYear(), d.getMonth());
  };

  return (
    <View className="px-5 flex-row items-center justify-between">
      <Pressable
        onPress={() => shift(-1)}
        accessibilityLabel="Mes anterior"
        className="w-10 h-10 items-center justify-center rounded-xl bg-white border border-slate-200">
        <ChevronLeft size={20} color="#1c1917" />
      </Pressable>
      <View className="items-center">
        <Text className="text-base font-bold text-stone-900">
          {MONTH_NAMES[month]} {year}
        </Text>
        {isCurrent ? <Badge label="Mes actual" tone="amber" /> : null}
      </View>
      <Pressable
        onPress={() => shift(1)}
        accessibilityLabel="Mes siguiente"
        className="w-10 h-10 items-center justify-center rounded-xl bg-white border border-slate-200">
        <ChevronRight size={20} color="#1c1917" />
      </Pressable>
    </View>
  );
}
