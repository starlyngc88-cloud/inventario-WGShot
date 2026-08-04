import { useFocusEffect } from 'expo-router';
import { Mail, Plus, ShieldCheck, Trash2, UserPlus } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { FlatList, Text, View } from 'react-native';

import { ConfirmDialog } from '@/components/ConfirmDialog';
import { Badge, Button, EmptyState, IconButton, Input, ScreenHeader } from '@/components/ui';
import { friendlyError } from '@/lib/errors';
import { fmtDate } from '@/lib/format';
import { sanitizeText } from '@/lib/sanitize';
import { resetSchema } from '@/lib/validation';
import { deleteInvitedUser, getInvitedUsers, sendInvite } from '@/services/api';
import type { InvitedUser } from '@/types';

export default function UsuariosScreen() {
  const [invites, setInvites] = useState<InvitedUser[]>([]);
  const [email, setEmail] = useState('');
  const [deleting, setDeleting] = useState<InvitedUser | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    try {
      setInvites(await getInvitedUsers());
    } catch (err) {
      setError(friendlyError(err));
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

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
      const result = await sendInvite(parsed.data.email);
      setEmail('');
      setMessage(
        result.emailSent
          ? `Invitación enviada a ${parsed.data.email}. Revisa el correo para registrarse.`
          : `${parsed.data.email} ya estaba registrado. Se agregó al acceso.`,
      );
      await load();
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await deleteInvitedUser(deleting.id);
      setDeleting(null);
      setMessage(`Se revocó el acceso de ${deleting.email}.`);
      await load();
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View className="flex-1 bg-[#fafaf9]">
      <ScreenHeader
        title="Usuarios"
        subtitle="Acceso por invitación"
        right={<ShieldCheck size={22} color="#d97706" />}
      />

      <View className="px-5 pb-4 gap-3">
        <Input
          label="Invitación"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
          placeholder="correo@ejemplo.com"
        />
        <Button
          title="Invitar usuario"
          size="sm"
          icon={<UserPlus size={16} color="#fff" />}
          busy={busy}
          onPress={submit}
        />
        {error ? <Text className="text-sm text-rose-600">{error}</Text> : null}
        {message ? <Text className="text-sm text-emerald-600">{message}</Text> : null}
      </View>

      <FlatList
        data={invites}
        keyExtractor={(item) => item.id}
        contentContainerClassName="px-5 pb-10"
        renderItem={({ item }) => (
          <View className="flex-row items-center gap-3 py-3 border-b border-slate-100">
            <View className="w-10 h-10 rounded-full bg-amber-50 items-center justify-center">
              <Mail size={16} color="#b45309" />
            </View>
            <View className="flex-1 gap-0.5">
              <Text className="text-sm font-semibold text-stone-800" numberOfLines={1}>
                {item.email}
              </Text>
              <Text className="text-xs text-stone-400">
                {item.status === 'accepted'
                  ? item.accepted_at
                    ? `Aceptó el ${fmtDate(item.accepted_at.slice(0, 10))}`
                    : 'Acceso aceptado'
                  : `Invitado ${fmtDate(item.created_at.slice(0, 10))}`}
              </Text>
            </View>
            <Badge
              label={item.status === 'accepted' ? 'Aceptado' : 'Pendiente'}
              tone={item.status === 'accepted' ? 'green' : 'amber'}
            />
            <IconButton
              icon={<Trash2 size={18} color="#e11d48" />}
              onPress={() => setDeleting(item)}
            />
          </View>
        )}
        ListEmptyComponent={
          <EmptyState
            icon={<Plus size={28} color="#a8a29e" />}
            title="Sin invitaciones"
            subtitle="Invita a un correo para que pueda usar WGShot"
          />
        }
      />

      <ConfirmDialog
        visible={deleting !== null}
        title="Revocar acceso"
        message={
          deleting
            ? `¿Quitarle el acceso a "${deleting.email}"? No podrá entrar a la app.`
            : undefined
        }
        confirmLabel="Revocar"
        destructive
        busy={busy}
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(null)}
      />
    </View>
  );
}
