import { Text, View } from 'react-native';

interface RankingBarItem {
  label: string;
  value: number;
  suffix?: string;
}

interface RankingBarsProps {
  items: RankingBarItem[];
  formatValue: (value: number) => string;
  color?: string;
}

export function RankingBars({ items, formatValue, color = 'bg-amber-500' }: RankingBarsProps) {
  const max = Math.max(...items.map((i) => i.value), 1);

  return (
    <View className="gap-3">
      {items.map((item, index) => (
        <View key={`${item.label}-${index}`} className="gap-1.5">
          <View className="flex-row items-center justify-between gap-2">
            <Text className="text-sm font-medium text-stone-700 flex-1" numberOfLines={1}>
              {item.label}
            </Text>
            <Text className="text-sm font-semibold text-stone-500">
              {formatValue(item.value)}
              {item.suffix ? ` ${item.suffix}` : ''}
            </Text>
          </View>
          <View className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
            <View
              className={`h-full rounded-full ${color}`}
              style={{ width: `${Math.max((item.value / max) * 100, 3)}%` }}
            />
          </View>
        </View>
      ))}
    </View>
  );
}
