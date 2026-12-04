import { useFocusEffect } from 'expo-router';
import { Mail, Plus, ShieldCheck, Trash2, UserPlus, Users } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';

import { ConfirmDialog } from '@/components/ConfirmDialog';
import { Badge, Button, EmptyState, IconButton, Input, ScreenHeader, SegmentedControl } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { friendlyError } from '@/lib/errors';
import { fmtDate } from '@/lib/format';
import { inviteUserSchema } from '@/lib/validation';
import {
  deleteInvitedUser,
  getCompanyMembers,
  getInvitedUsers,
  revokeCompanyMember,
  sendInvite,
} from '@/services/api';
import type { CompanyMember, CompanyRole, InvitedUser } from '@/types';

const ROLE_LABEL: Record<CompanyRole, string> = {
  owner: 'Propietario',
  admin: 'Administrador',
  member: 'Miembro',
};

export default function UsuariosScreen() {
  const { session, company, role, isPlatformAdmin } = useAuth();
  const canManage = isPlatformAdmin || role === 'owner' || role === 'admin';

  const [members, setMembers] = useState<CompanyMember[]>([]);
  const [invites, setInvites] = useState<InvitedUser[]>([]);
  const [email, setEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<'member' | 'admin'>('member');
  const [deletingMember, setDeletingMember] = useState<CompanyMember | null>(null);
  const [deletingInvite, setDeletingInvite] = useState<InvitedUser | null>(null);
  const [viewingMember, setViewingMember] = useState<CompanyMember | null>(null);
  const [viewingInvite, setViewingInvite] = useState<InvitedUser | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    try {
      const [memberList, inviteList] = await Promise.all([getCompanyMembers(), getInvitedUsers()]);
      setMembers(memberList);
      setInvites(inviteList.filter((invite) => invite.status === 'pending'));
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
    if (!company) return;
    setError('');
    setMessage('');
    const parsed = inviteUserSchema.safeParse({
      email,
      company_id: company.company_id,
      role: inviteRole,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Datos inválidos');
      return;
    }
    setBusy(true);
    try {
      const result = await sendInvite(parsed.data);
      setEmail('');
      if (result.tempPassword) {
        setMessage(`Usuario agregado a ${company?.company_name}. Contraseña temporal: ${result.tempPassword}`);
      } else {
        setMessage(`Usuario agregado a ${company?.company_name}. Podrá acceder al iniciar sesión.`);
      }
      await load();
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  const confirmDeleteMember = async () => {
    if (!deletingMember) return;
    setBusy(true);
    try {
      await revokeCompanyMember(deletingMember.user_id);
      setDeletingMember(null);
      setMessage(`Se revocó el acceso de ${deletingMember.email}.`);
      await load();
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  const confirmDeleteInvite = async () => {
    if (!deletingInvite) return;
    setBusy(true);
    try {
      await deleteInvitedUser(deletingInvite.id);
      setDeletingInvite(null);
      setMessage(`Se revocó la invitación de ${deletingInvite.email}.`);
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
        subtitle={company?.company_name ?? 'Acceso por empresa'}
        right={<ShieldCheck size={22} color="#d97706" />}
      />

      <ScrollView className="flex-1" contentContainerClassName="px-5 pb-10 gap-4">
        {canManage ? (
          <View className="gap-3">
            <Input
              label="Invitar a esta empresa"
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              placeholder="correo@ejemplo.com"
            />
            <SegmentedControl
              value={inviteRole}
              onChange={setInviteRole}
              options={[
                { value: 'member', label: 'Miembro' },
                { value: 'admin', label: 'Administrador' },
              ]}
            />
            <Button
              title="Invitar usuario"
              size="sm"
              icon={<UserPlus size={16} color="#fff" />}
              busy={busy}
              onPress={submit}
            />
          </View>
        ) : null}

        {error ? <Text className="text-sm text-rose-600">{error}</Text> : null}
        {message ? <Text className="text-sm text-emerald-600">{message}</Text> : null}

        <View className="gap-2">
          <Text className="text-xs font-semibold text-stone-400 uppercase">Miembros</Text>
          {members.length === 0 ? (
            <EmptyState
              icon={<Users size={28} color="#a8a29e" />}
              title="Sin miembros"
              subtitle="Invita a un correo para que pueda usar esta empresa"
            />
          ) : (
            members.map((member) => {
              const isSelf = member.user_id === session?.user?.id;
              const canRevoke = canManage && !isSelf && member.role !== 'owner';
              return (
                <Pressable
                  key={member.id}
                  onPress={() => setViewingMember(member)}
                  className="flex-row items-center gap-3 bg-white rounded-2xl border border-slate-100 px-4 py-3 active:opacity-80">
                  <View className="w-10 h-10 rounded-full bg-amber-50 items-center justify-center">
                    <Users size={16} color="#b45309" />
                  </View>
                  <View className="flex-1 gap-0.5">
                    <Text className="text-sm font-semibold text-stone-800" numberOfLines={1}>
                      {member.email}
                    </Text>
                    <Text className="text-xs text-stone-400">{ROLE_LABEL[member.role]}</Text>
                  </View>
                  {member.status === 'suspended' ? <Badge label="Suspendido" tone="red" /> : null}
                  {canRevoke ? (
                    <IconButton
                      icon={<Trash2 size={18} color="#e11d48" />}
                      onPress={() => setDeletingMember(member)}
                    />
                  ) : null}
                </Pressable>
              );
            })
          )}
        </View>

        <View className="gap-2">
          <Text className="text-xs font-semibold text-stone-400 uppercase">Invitaciones pendientes</Text>
          {invites.length === 0 ? (
            <EmptyState
              icon={<Plus size={28} color="#a8a29e" />}
              title="Sin invitaciones"
              subtitle="Invita a un correo para que pueda usar esta empresa"
            />
          ) : (
            invites.map((invite) => (
              <Pressable
                key={invite.id}
                onPress={() => setViewingInvite(invite)}
                className="flex-row items-center gap-3 bg-white rounded-2xl border border-slate-100 px-4 py-3 active:opacity-80">
                <View className="w-10 h-10 rounded-full bg-amber-50 items-center justify-center">
                  <Mail size={16} color="#b45309" />
                </View>
                <View className="flex-1 gap-0.5">
                  <Text className="text-sm font-semibold text-stone-800" numberOfLines={1}>
                    {invite.email}
                  </Text>
                  <Text className="text-xs text-stone-400">
                    {ROLE_LABEL[invite.role]} · Invitado {fmtDate(invite.created_at.slice(0, 10))}
                  </Text>
                </View>
                <Badge label="Pendiente" tone="amber" />
                {canManage ? (
                  <IconButton
                    icon={<Trash2 size={18} color="#e11d48" />}
                    onPress={() => setDeletingInvite(invite)}
                  />
                ) : null}
              </Pressable>
            ))
          )}
        </View>
      </ScrollView>

      <ConfirmDialog
        visible={deletingMember !== null}
        title="Revocar acceso"
        message={
          deletingMember
            ? `¿Quitarle el acceso a "${deletingMember.email}"? No podrá entrar a esta empresa.`
            : undefined
        }
        confirmLabel="Revocar"
        destructive
        busy={busy}
        onConfirm={confirmDeleteMember}
        onCancel={() => setDeletingMember(null)}
      />

      <ConfirmDialog
        visible={deletingInvite !== null}
        title="Revocar invitación"
        message={
          deletingInvite
            ? `¿Cancelar la invitación a "${deletingInvite.email}"?`
            : undefined
        }
        confirmLabel="Revocar"
        destructive
        busy={busy}
        onConfirm={confirmDeleteInvite}
        onCancel={() => setDeletingInvite(null)}
      />

      <Modal visible={viewingMember !== null} transparent animationType="fade" onRequestClose={() => setViewingMember(null)}>
        <Pressable className="flex-1 bg-black/40 justify-end" onPress={() => setViewingMember(null)}>
          <Pressable className="bg-white rounded-t-3xl px-5 pt-5 pb-8 gap-3" onPress={() => {}}>
            <Text className="text-lg font-bold text-stone-900">Detalle de usuario</Text>
            <DetailRow label="Correo" value={viewingMember?.email ?? ''} />
            <DetailRow label="Rol" value={viewingMember ? ROLE_LABEL[viewingMember.role] : ''} />
            <DetailRow label="Estado" value={viewingMember?.status === 'active' ? 'Activo' : 'Suspendido'} />
            <DetailRow label="Contraseña temporal" value={viewingMember?.temp_password ?? 'No registrada'} selectable />
            <Button title="Cerrar" variant="outline" onPress={() => setViewingMember(null)} />
          </Pressable>
        </Pressable>
      </Modal>

      <Modal visible={viewingInvite !== null} transparent animationType="fade" onRequestClose={() => setViewingInvite(null)}>
        <Pressable className="flex-1 bg-black/40 justify-end" onPress={() => setViewingInvite(null)}>
          <Pressable className="bg-white rounded-t-3xl px-5 pt-5 pb-8 gap-3" onPress={() => {}}>
            <Text className="text-lg font-bold text-stone-900">Detalle de invitación</Text>
            <DetailRow label="Correo" value={viewingInvite?.email ?? ''} />
            <DetailRow label="Rol" value={viewingInvite ? ROLE_LABEL[viewingInvite.role] : ''} />
            <DetailRow label="Estado" value={viewingInvite?.status ?? ''} />
            <DetailRow label="Contraseña temporal" value={viewingInvite?.temp_password ?? 'No registrada'} selectable />
            <Button title="Cerrar" variant="outline" onPress={() => setViewingInvite(null)} />
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

function DetailRow({ label, value, selectable }: { label: string; value: string; selectable?: boolean }) {
  return (
    <View className="gap-0.5">
      <Text className="text-xs text-stone-400">{label}</Text>
      <Text className="text-sm font-medium text-stone-800" selectable={selectable}>
        {value}
      </Text>
    </View>
  );
}
