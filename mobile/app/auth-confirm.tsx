import { useRouter } from 'expo-router';
import * as Linking from 'expo-linking';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';

import { Button, IconButton, Input } from '@/components/ui';
import { ChevronLeft } from 'lucide-react-native';
import { isAdminEmail } from '@/lib/access';
import { useAuth } from '@/lib/auth';
import { friendlyError } from '@/lib/errors';
import { supabase } from '@/lib/supabase';
import { newPasswordSchema } from '@/lib/validation';

export default function AuthConfirmScreen() {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [ready, setReady] = useState(false);
  const [done, setDone] = useState(false);
  const { updatePassword } = useAuth();

  useEffect(() => {
    const handleUrl = (url: string) => {
      const params = extractParams(url);
      const apply = (error: unknown) => {
        if (error) {
          setError(friendlyError(error));
        } else {
          setReady(true);
        }
      };
      if (params.code) {
        supabase.auth.exchangeCodeForSession(params.code).then(({ error }) => apply(error));
      } else if (params.access_token && params.refresh_token) {
        supabase.auth
          .setSession({ access_token: params.access_token, refresh_token: params.refresh_token })
          .then(({ error }) => apply(error));
      } else {
        setError('Enlace de recuperación inválido o vencido.');
      }
    };
    Linking.getInitialURL().then((url) => {
      if (url) handleUrl(url);
    });
    const sub = Linking.addEventListener('url', ({ url }) => handleUrl(url));
    return () => sub.remove();
  }, []);

  const submit = async () => {
    setError('');
    const parsed = newPasswordSchema.safeParse({ password });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Contraseña inválida');
      return;
    }
    setBusy(true);
    try {
      await updatePassword(parsed.data.password);
      const { data: { user } } = await supabase.auth.getUser();
      if (user?.email && !isAdminEmail(user.email)) {
        const { data: invite } = await supabase
          .from('invited_users')
          .select('id, status')
          .eq('email', user.email)
          .maybeSingle();
        if (invite && invite.status === 'pending') {
          await supabase
            .from('invited_users')
            .update({ status: 'accepted', accepted_at: new Date().toISOString() })
            .eq('id', invite.id);
        }
      }
      setDone(true);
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
        <Text className="text-3xl font-bold text-stone-900 mb-1">Nueva contraseña</Text>
        <Text className="text-sm text-stone-500 mb-8">
          Define una contraseña para tu cuenta y podrás ingresar.
        </Text>
        <View className="gap-4">
          {done ? (
            <>
              <Text className="text-sm text-emerald-600">
                Contraseña guardada. Ya puedes usar WGShot.
              </Text>
              <Button title="Continuar" onPress={() => router.replace('/(tabs)')} />
            </>
          ) : (
            <>
              <Input
                label="Nueva contraseña"
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                returnKeyType="done"
                onSubmitEditing={submit}
                placeholder="Mínimo 6 caracteres"
              />
              {error ? <Text className="text-sm text-rose-600">{error}</Text> : null}
              <Button title="Guardar contraseña" busy={busy} disabled={!ready} onPress={submit} />
            </>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function extractParams(url: string): Record<string, string> {
  const out: Record<string, string> = {};
  const fragment = url.split('#')[1] ?? '';
  const query = (url.split('?')[1] ?? '').split('#')[0];
  for (const part of `${fragment}&${query}`.split('&')) {
    if (!part) continue;
    const [key, ...rest] = part.split('=');
    if (key) out[decodeURIComponent(key)] = decodeURIComponent(rest.join('='));
  }
  return out;
}
