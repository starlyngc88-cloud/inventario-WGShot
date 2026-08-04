import { useRouter } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';

import { Button, IconButton, Input } from '@/components/ui';
import { ChevronLeft } from 'lucide-react-native';
import { useAuth } from '@/lib/auth';
import { friendlyError } from '@/lib/errors';
import { sanitizeText } from '@/lib/sanitize';
import { resetSchema } from '@/lib/validation';

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const { resetPassword } = useAuth();

  const submit = async () => {
    setError('');
    setMessage('');
    const parsed = resetSchema.safeParse({ email: sanitizeText(email) });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Correo inválido');
      return;
    }
    setBusy(true);
    try {
      await resetPassword(parsed.data.email);
      setMessage('Te enviamos un enlace a tu correo para restablecer la contraseña.');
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
      <View className="px-2 pt-4">
        <IconButton icon={<ChevronLeft size={24} color="#1c1917" />} onPress={() => router.back()} />
      </View>
      <ScrollView
        contentContainerClassName="flex-grow justify-center px-6 pb-10"
        keyboardShouldPersistTaps="handled">
        <Text className="text-3xl font-bold text-stone-900 mb-1">Recuperar contraseña</Text>
        <Text className="text-sm text-stone-500 mb-8">
          Ingresa tu correo y te enviaremos un enlace para restablecerla.
        </Text>
        <View className="gap-4">
          <Input
            label="Correo"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            returnKeyType="done"
            onSubmitEditing={submit}
            placeholder="tucorreo@ejemplo.com"
          />
          {error ? <Text className="text-sm text-rose-600">{error}</Text> : null}
          {message ? <Text className="text-sm text-emerald-600">{message}</Text> : null}
          <Button title="Enviar enlace" busy={busy} onPress={submit} />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
