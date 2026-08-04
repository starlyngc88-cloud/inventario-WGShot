import { Text, View } from 'react-native';

import type { MonthlySale } from '@/types';

interface MonthlyBarsProps {
  data: MonthlySale[];
  formatValue: (value: number) => string;
  height?: number;
}

export function MonthlyBars({ data, formatValue, height = 120 }: MonthlyBarsProps) {
  const max = Math.max(...data.map((d) => d.value), 1);

  return (
    <View className="flex-row items-end gap-1" style={{ height: height + 40 }}>
      {data.map((d) => {
        const barHeight = d.value > 0 ? Math.max(6, (d.value / max) * height) : 3;
        return (
          <View key={d.month} className="flex-1 items-center gap-1">
            <View className="w-full items-center">
              <Text className="text-[9px] text-stone-400">{d.value > 0 ? formatValue(d.value) : ''}</Text>
            </View>
            <View
              className={`w-full rounded-t ${d.good ? 'bg-emerald-500' : 'bg-rose-400'}`}
              style={{ height: barHeight }}
            />
            <Text className={`text-[10px] font-semibold ${d.good ? 'text-emerald-700' : 'text-rose-600'}`}>
              {d.label}
            </Text>
          </View>
        );
      })}
    </View>
  );
}
