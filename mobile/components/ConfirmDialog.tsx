import { Modal, Pressable, Text, View } from 'react-native';

import { Button } from './ui/Button';

interface ConfirmDialogProps {
  visible: boolean;
  title: string;
  message?: string;
  confirmLabel?: string;
  destructive?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  visible,
  title,
  message,
  confirmLabel = 'Confirmar',
  destructive = false,
  busy = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <Pressable className="flex-1 bg-black/50 justify-center px-8" onPress={busy ? undefined : onCancel}>
        <Pressable className="bg-white rounded-2xl p-5 w-full">
          <Text className="text-lg font-bold text-stone-900">{title}</Text>
          {message ? <Text className="text-sm text-stone-500 mt-1.5">{message}</Text> : null}
          <View className="flex-row gap-3 mt-5">
            <View className="flex-1">
              <Button title="Cancelar" variant="outline" onPress={onCancel} disabled={busy} />
            </View>
            <View className="flex-1">
              <Button
                title={confirmLabel}
                variant={destructive ? 'destructive' : 'primary'}
                busy={busy}
                onPress={onConfirm}
              />
            </View>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
