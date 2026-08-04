import { Text, View } from 'react-native';

import { cn } from '@/lib/cn';

interface ScreenHeaderProps {
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
  className?: string;
}

export function ScreenHeader({ title, subtitle, right, className }: ScreenHeaderProps) {
  return (
    <View className={cn('flex-row items-center justify-between px-5 pt-4 pb-3', className)}>
      <View className="flex-1 mr-3">
        <Text className="text-2xl font-bold text-stone-900">{title}</Text>
        {subtitle ? <Text className="text-sm text-stone-500 mt-0.5">{subtitle}</Text> : null}
      </View>
      {right}
    </View>
  );
}
