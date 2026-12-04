import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, Text, View } from 'react-native';

import { Button } from './ui/Button';
import { Input } from './ui/Input';

interface ReturnDialogProps {
  visible: boolean;
  maxQuantity: number;
  productName?: string;
  busy?: boolean;
  error?: string;
  onConfirm: (quantity: number) => void;
  onCancel: () => void;
}

export function ReturnDialog({
  visible,
  maxQuantity,
  productName,
  busy = false,
  error,
  onConfirm,
  onCancel,
}: ReturnDialogProps) {
  const [quantity, setQuantity] = useState('');

  useEffect(() => {
    if (visible) setQuantity('');
  }, [visible]);

  const parsed = Number(quantity);
  const valid = Number.isInteger(parsed) && parsed >= 1 && parsed <= maxQuantity;
  const localError =
    quantity.trim() !== '' && !valid
      ? `Ingresa una cantidad entre 1 y ${maxQuantity}`
      : undefined;

  const submit = () => {
    if (!valid || busy) return;
    onConfirm(parsed);
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={busy ? undefined : onCancel}>
      <Pressable
        className="flex-1 bg-black/50 justify-center px-6"
        onPress={busy ? undefined : onCancel}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <Pressable className="bg-white rounded-2xl p-5 w-full">
            <Text className="text-lg font-bold text-stone-900">Devolución de venta</Text>
            {productName ? (
              <Text className="text-sm text-stone-500 mt-0.5" numberOfLines={1}>
                {productName}
              </Text>
            ) : null}
            <Text className="text-sm text-stone-500 mt-1.5">
              Puedes devolver hasta {maxQuantity} {maxQuantity === 1 ? 'botella' : 'botellas'}.
            </Text>
            <View className="mt-4">
              <Input
                label="Botellas a devolver"
                value={quantity}
                onChangeText={setQuantity}
                keyboardType="number-pad"
                placeholder={String(maxQuantity)}
                error={localError}
              />
            </View>
            <Pressable
              onPress={() => setQuantity(String(maxQuantity))}
              accessibilityRole="button"
              hitSlop={6}
              className="self-start mt-2">
              <Text className="text-xs font-semibold text-amber-700">
                Devolver todo ({maxQuantity})
              </Text>
            </Pressable>
            {error ? <Text className="text-xs text-rose-600 mt-3">{error}</Text> : null}
            <View className="flex-row gap-3 mt-5">
              <View className="flex-1">
                <Button title="Cancelar" variant="outline" onPress={onCancel} disabled={busy} />
              </View>
              <View className="flex-1">
                <Button title="Devolver" busy={busy} disabled={!valid} onPress={submit} />
              </View>
            </View>
          </Pressable>
        </KeyboardAvoidingView>
      </Pressable>
    </Modal>
  );
}
