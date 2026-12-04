import { useRouter } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';

import { Button, Input } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { friendlyError } from '@/lib/errors';

export default function CambiarPasswordScreen() {
  const router = useRouter();
  const { updatePassword, clearMustChangePassword, mustChangePassword, signOut } = useAuth();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async () => {
    setError('');
    if (password.trim().length < 6) {
      setError('La contraseña debe tener al menos 6 caracteres');
      return;
    }
    if (password !== confirm) {
      setError('Las contraseñas no coinciden');
      return;
    }
    setBusy(true);
    try {
      await updatePassword(password.trim());
      await clearMustChangePassword();
      router.replace('/(tabs)');
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-[#fafaf9]"
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView
        contentContainerClassName="flex-grow justify-center px-6 pb-10"
        keyboardShouldPersistTaps="handled">
        <Text className="text-3xl font-bold text-stone-900 mb-1">Cambiar contraseña</Text>
        <Text className="text-sm text-stone-500 mb-8">
          {mustChangePassword
            ? 'Tu cuenta usa una contraseña temporal. Define una nueva contraseña para continuar.'
            : 'Actualiza tu contraseña de acceso.'}
        </Text>
        <View className="gap-4">
          <Input
            label="Nueva contraseña"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            returnKeyType="next"
            placeholder="Mínimo 6 caracteres"
          />
          <Input
            label="Confirmar contraseña"
            value={confirm}
            onChangeText={setConfirm}
            secureTextEntry
            returnKeyType="done"
            onSubmitEditing={submit}
            placeholder="Repite la contraseña"
          />
          {error ? <Text className="text-sm text-rose-600">{error}</Text> : null}
          <Button title="Guardar contraseña" busy={busy} onPress={submit} />
          {!mustChangePassword ? (
            <Button title="Cancelar" variant="outline" onPress={() => router.back()} disabled={busy} />
          ) : (
            <Button title="Cerrar sesión" variant="outline" onPress={signOut} disabled={busy} />
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
