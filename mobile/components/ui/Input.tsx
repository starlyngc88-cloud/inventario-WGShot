import { Eye, EyeOff } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, Text, TextInput, View, type TextInputProps } from 'react-native';

import { cn } from '@/lib/cn';

interface InputProps extends TextInputProps {
  label: string;
  error?: string;
  ref?: React.Ref<TextInput>;
}

export function Input({ label, error, className, ref, secureTextEntry, ...props }: InputProps) {
  const [hidden, setHidden] = useState(true);
  const showToggle = Boolean(secureTextEntry);
  return (
    <View className="gap-1.5">
      <Text className="text-sm font-medium text-stone-700">{label}</Text>
      <View>
        <TextInput
          ref={ref}
          placeholderTextColor="#a8a29e"
          secureTextEntry={showToggle ? hidden : false}
          className={cn(
            'rounded-xl border px-3.5 py-3 text-base text-stone-900 bg-slate-50 border-slate-200 focus:bg-white focus:border-amber-500',
            error && 'border-rose-500',
            showToggle && 'pr-11',
            className,
          )}
          {...props}
        />
        {showToggle ? (
          <Pressable
            onPress={() => setHidden((value) => !value)}
            accessibilityRole="button"
            accessibilityLabel={hidden ? 'Mostrar contraseña' : 'Ocultar contraseña'}
            hitSlop={8}
            className="absolute right-3 top-0 bottom-0 justify-center">
            {hidden ? <Eye size={20} color="#a8a29e" /> : <EyeOff size={20} color="#a8a29e" />}
          </Pressable>
        ) : null}
      </View>
      {error ? <Text className="text-xs text-rose-600">{error}</Text> : null}
    </View>
  );
}
