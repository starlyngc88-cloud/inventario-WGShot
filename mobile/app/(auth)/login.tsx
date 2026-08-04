import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';

import { Button, Input } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { friendlyError } from '@/lib/errors';
import { sanitizeText } from '@/lib/sanitize';
import { loginSchema } from '@/lib/validation';

export default function LoginScreen() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { signIn } = useAuth();

  const passwordRef = useRef<TextInput>(null);

  const submit = async () => {
    setError('');
    const parsed = loginSchema.safeParse({ email: sanitizeText(email), password });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Datos inválidos');
      return;
    }
    setBusy(true);
    try {
      await signIn(parsed.data.email, parsed.data.password);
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
        contentContainerClassName="flex-grow justify-center px-6 py-10"
        keyboardShouldPersistTaps="handled">
        <View className="mb-8">
          <Text className="text-4xl font-bold text-stone-900">WGShot</Text>
          <Text className="text-base text-stone-500 mt-1">Tu licorería, bajo control</Text>
        </View>

        <View className="gap-4">
          <Input
            label="Correo"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            returnKeyType="next"
            onSubmitEditing={() => passwordRef.current?.focus()}
            placeholder="tucorreo@ejemplo.com"
          />
          <Input
            ref={passwordRef}
            label="Contraseña"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            returnKeyType="done"
            onSubmitEditing={submit}
            placeholder="Mínimo 6 caracteres"
          />

          {error ? <Text className="text-sm text-rose-600">{error}</Text> : null}

          <Button title="Iniciar sesión" busy={busy} onPress={submit} />

          <Pressable onPress={() => router.push('/(auth)/forgot-password')} className="py-2 items-center">
            <Text className="text-sm text-stone-500 text-center">¿Olvidaste tu contraseña?</Text>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
