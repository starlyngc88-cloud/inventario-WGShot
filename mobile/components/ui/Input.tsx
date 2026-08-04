import { Text, TextInput, View, type TextInputProps } from 'react-native';

import { cn } from '@/lib/cn';

interface InputProps extends TextInputProps {
  label: string;
  error?: string;
  ref?: React.Ref<TextInput>;
}

export function Input({ label, error, className, ref, ...props }: InputProps) {
  return (
    <View className="gap-1.5">
      <Text className="text-sm font-medium text-stone-700">{label}</Text>
      <TextInput
        ref={ref}
        placeholderTextColor="#a8a29e"
        className={cn(
          'rounded-xl border px-3.5 py-3 text-base text-stone-900 bg-slate-50 border-slate-200 focus:bg-white focus:border-amber-500',
          error && 'border-rose-500',
          className,
        )}
        {...props}
      />
      {error ? <Text className="text-xs text-rose-600">{error}</Text> : null}
    </View>
  );
}
