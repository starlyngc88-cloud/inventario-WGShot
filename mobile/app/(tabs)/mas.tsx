import { useRouter } from 'expo-router';
import { BarChart3, ChevronRight, HandCoins, LogOut, MoreHorizontal, ShieldCheck, Users } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { ConfirmDialog } from '@/components/ConfirmDialog';
import { ScreenHeader } from '@/components/ui';
import { isAdminEmail } from '@/lib/access';
import { useAuth } from '@/lib/auth';

export default function MasScreen() {
  const router = useRouter();
  const { session, signOut } = useAuth();
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [busyLogout, setBusyLogout] = useState(false);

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
        subtitle="Todas las opciones"
        right={<MoreHorizontal size={22} color="#d97706" />}
      />

      <ScrollView className="flex-1" contentContainerClassName="px-5 pb-10 gap-3">
        <MenuCard
          icon={<Users size={20} color="#b45309" />}
          title="Clientes"
          subtitle="Registro y gestión de clientes"
          onPress={() => router.push('/clientes')}
        />
        <MenuCard
          icon={<HandCoins size={20} color="#b45309" />}
          title="Préstamos"
          subtitle="Préstamos de dinero y abonos"
          onPress={() => router.push('/prestamos')}
        />
        <MenuCard
          icon={<BarChart3 size={20} color="#b45309" />}
          title="Informes"
          subtitle="Informes de inventario y préstamos"
          onPress={() => router.push('/informes')}
        />
        {isAdminEmail(session?.user?.email) ? (
          <MenuCard
            icon={<ShieldCheck size={20} color="#b45309" />}
            title="Usuarios"
            subtitle="Invita y administra quién entra a la app"
            onPress={() => router.push('/usuarios')}
          />
        ) : null}
        <MenuCard
          icon={<LogOut size={20} color="#e11d48" />}
          title="Cerrar sesión"
          subtitle="Salir de esta cuenta"
          destructive
          onPress={() => setConfirmLogout(true)}
        />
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
