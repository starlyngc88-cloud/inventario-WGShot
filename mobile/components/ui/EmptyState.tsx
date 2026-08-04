import { Text, View } from 'react-native';

import { Button } from './Button';

interface EmptyStateProps {
  icon: React.ReactNode;
  title: string;
  subtitle?: string;
  action?: { label: string; onPress: () => void };
}

export function EmptyState({ icon, title, subtitle, action }: EmptyStateProps) {
  return (
    <View className="items-center justify-center py-14 px-8 gap-2">
      <View className="w-16 h-16 rounded-2xl bg-stone-100 items-center justify-center mb-1">
        {icon}
      </View>
      <Text className="text-base font-semibold text-stone-800 text-center">{title}</Text>
      {subtitle ? <Text className="text-sm text-stone-500 text-center">{subtitle}</Text> : null}
      {action ? (
        <View className="mt-3 w-full">
          <Button title={action.label} onPress={action.onPress} />
        </View>
      ) : null}
    </View>
  );
}
