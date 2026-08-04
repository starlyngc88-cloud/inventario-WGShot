import { View, type ViewProps } from 'react-native';

import { cn } from '@/lib/cn';

export function Card({ className, ...props }: ViewProps) {
  return <View className={cn('bg-white rounded-2xl border border-slate-100 p-4', className)} {...props} />;
}
