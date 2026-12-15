import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import {
  BarChart3,
  Building2,
  ChevronRight,
  KeyRound,
  LogOut,
  MoreHorizontal,
  ShieldCheck,
  Users,
} from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { ConfirmDialog } from '@/components/ConfirmDialog';
import { ScreenHeader } from '@/components/ui';
import { useAuth } from '@/lib/auth';

const ROLE_LABEL: Record<string, string> = {
  owner: 'Propietario',
  admin: 'Administrador',
  member: 'Miembro',
};

export default function MasScreen() {
  const router = useRouter();
  const { company, role, isPlatformAdmin, signOut } = useAuth();
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [busyLogout, setBusyLogout] = useState(false);

  const canManage = isPlatformAdmin || role === 'owner' || role === 'admin';

  const appVersion = Constants.expoConfig?.version ?? '—';
  const versionCode = Constants.expoConfig?.android?.versionCode;
  const versionLabel = versionCode ? `Versión ${appVersion} (${versionCode})` : `Versión ${appVersion}`;

  const handleLogout = async () => {
    setBusyLogout(true);
    try {
      await signOut();
    } finally {
      setBusyLogout(false);
    }
  };

  return (
    <View className="flex-1 bg-[#fafaf9]">
      <ScreenHeader
        title="Más"
        subtitle={company?.company_name ?? 'Todas las opciones'}
        right={<MoreHorizontal size={22} color="#d97706" />}
      />

      <ScrollView className="flex-1" contentContainerClassName="px-5 pb-10 gap-3">
        <View className="bg-white rounded-2xl border border-slate-100 p-4 flex-row items-center gap-3">
          <View className="w-11 h-11 rounded-xl bg-amber-50 items-center justify-center">
            <Building2 size={20} color="#b45309" />
          </View>
          <View className="flex-1 gap-0.5">
            <Text className="text-sm font-semibold text-stone-800" numberOfLines={1}>
              {company?.company_name ?? 'Sin empresa'}
            </Text>
            <Text className="text-xs text-stone-400">
              {role ? ROLE_LABEL[role] ?? role : 'Sesión sin empresa'}
            </Text>
          </View>
          {isPlatformAdmin ? (
            <Pressable
              onPress={() => router.push('/empresas')}
              accessibilityRole="button"
              className="px-3 py-2 rounded-lg bg-amber-50 active:bg-amber-100">
              <Text className="text-xs font-semibold text-amber-700">Cambiar</Text>
            </Pressable>
          ) : null}
        </View>

        <MenuCard
          icon={<Users size={20} color="#b45309" />}
          title="Clientes"
          subtitle="Registro y gestión de clientes"
          onPress={() => router.push('/clientes')}
        />
        <MenuCard
          icon={<BarChart3 size={20} color="#b45309" />}
          title="Informes"
          subtitle="Informes de inventario y préstamos"
          onPress={() => router.push('/informes')}
        />
        {canManage ? (
          <MenuCard
            icon={<ShieldCheck size={20} color="#b45309" />}
            title="Usuarios"
            subtitle="Invita y administra quién entra a esta empresa"
            onPress={() => router.push('/usuarios')}
          />
        ) : null}
        {isPlatformAdmin ? (
          <MenuCard
            icon={<Building2 size={20} color="#b45309" />}
            title="Empresas"
            subtitle="Crea y cambia entre empresas"
            onPress={() => router.push('/empresas')}
          />
        ) : null}
        <MenuCard
          icon={<KeyRound size={20} color="#b45309" />}
          title="Cambiar contraseña"
          subtitle="Actualiza tu contraseña de acceso"
          onPress={() => router.push('/cambiar-password')}
        />
        <MenuCard
          icon={<LogOut size={20} color="#e11d48" />}
          title="Cerrar sesión"
          subtitle="Salir de esta cuenta"
          destructive
          onPress={() => setConfirmLogout(true)}
        />
        <Text className="text-center text-xs text-stone-400 mt-1">{versionLabel}</Text>
      </ScrollView>

      <ConfirmDialog
        visible={confirmLogout}
        title="Cerrar sesión"
        message="¿Seguro que quieres salir de esta cuenta?"
        confirmLabel="Cerrar sesión"
        busy={busyLogout}
        onConfirm={handleLogout}
        onCancel={() => setConfirmLogout(false)}
      />
    </View>
  );
}

function MenuCard({
  icon,
  title,
  subtitle,
  destructive = false,
  onPress,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  destructive?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      className="bg-white rounded-2xl border border-slate-100 p-4 flex-row items-center gap-3">
      <View className={`w-11 h-11 rounded-xl items-center justify-center ${destructive ? 'bg-rose-50' : 'bg-amber-50'}`}>
        {icon}
      </View>
      <View className="flex-1 gap-0.5">
        <Text className={`text-sm font-semibold ${destructive ? 'text-rose-600' : 'text-stone-800'}`}>
          {title}
        </Text>
        <Text className="text-xs text-stone-400">{subtitle}</Text>
      </View>
      <ChevronRight size={18} color="#d6d3d1" />
    </Pressable>
  );
}
