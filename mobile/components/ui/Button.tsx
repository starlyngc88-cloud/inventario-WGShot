import { ActivityIndicator, Pressable, Text, View, type PressableProps } from 'react-native';

import { cn } from '@/lib/cn';

type Variant = 'primary' | 'outline' | 'destructive' | 'success' | 'ghost';
type Size = 'sm' | 'md' | 'lg';

interface ButtonProps extends Omit<PressableProps, 'children'> {
  title: string;
  variant?: Variant;
  size?: Size;
  busy?: boolean;
  icon?: React.ReactNode;
}

const variants: Record<Variant, string> = {
  primary: 'bg-amber-600 active:bg-amber-700',
  outline: 'border border-amber-600 bg-white active:bg-amber-50',
  destructive: 'bg-rose-600 active:bg-rose-700',
  success: 'bg-emerald-600 active:bg-emerald-700',
  ghost: 'bg-transparent active:bg-stone-100',
};

const textColors: Record<Variant, string> = {
  primary: 'text-white',
  outline: 'text-amber-700',
  destructive: 'text-white',
  success: 'text-white',
  ghost: 'text-amber-700',
};

const sizes: Record<Size, string> = {
  sm: 'px-3 py-2 rounded-xl',
  md: 'px-4 py-3 rounded-xl',
  lg: 'px-4 py-4 rounded-2xl',
};

export function Button({
  title,
  variant = 'primary',
  size = 'md',
  busy = false,
  icon,
  disabled,
  className,
  ...props
}: ButtonProps) {
  return (
    <Pressable
      disabled={disabled || busy}
      className={cn(
        'flex-row items-center justify-center gap-2 min-h-[44px]',
        variants[variant],
        sizes[size],
        busy && 'opacity-70',
        className,
      )}
      {...props}>
      {busy ? (
        <ActivityIndicator color={variant === 'outline' || variant === 'ghost' ? '#b45309' : '#fff'} />
      ) : (
        <>
          {icon}
          <Text className={cn('font-semibold text-base', textColors[variant])}>{title}</Text>
        </>
      )}
    </Pressable>
  );
}

export function IconButton({
  icon,
  className,
  ...props
}: Omit<PressableProps, 'children'> & { icon: React.ReactNode }) {
  return (
    <Pressable
      className={cn('items-center justify-center w-11 h-11 rounded-xl active:bg-stone-100', className)}
      {...props}>
      {icon}
    </Pressable>
  );
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <View className="flex-row bg-stone-100 rounded-xl p-1">
      {options.map((option) => {
        const active = option.value === value;
        return (
          <Pressable
            key={option.value}
            onPress={() => onChange(option.value)}
            className={cn('flex-1 px-3 py-2 rounded-lg items-center', active && 'bg-white')}>
            <Text className={cn('text-sm font-medium', active ? 'text-amber-700' : 'text-stone-500')}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
