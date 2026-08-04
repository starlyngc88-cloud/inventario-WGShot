import { Text, View } from 'react-native';

import { cn } from '@/lib/cn';

type Tone = 'green' | 'amber' | 'red' | 'blue' | 'slate' | 'orange';

interface BadgeProps {
  label: string;
  tone?: Tone;
  className?: string;
}

const tones: Record<Tone, string> = {
  green: 'bg-emerald-50 text-emerald-700',
  amber: 'bg-amber-50 text-amber-700',
  red: 'bg-rose-50 text-rose-700',
  blue: 'bg-sky-50 text-sky-700',
  slate: 'bg-slate-100 text-slate-600',
  orange: 'bg-orange-50 text-orange-700',
};

export function Badge({ label, tone = 'slate', className }: BadgeProps) {
  return (
    <View className={cn('px-2 py-0.5 rounded-full self-start', tones[tone], className)}>
      <Text className="text-xs font-semibold">{label}</Text>
    </View>
  );
}
