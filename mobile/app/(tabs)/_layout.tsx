import { Redirect, Tabs } from 'expo-router';
import { HandCoins, LayoutDashboard, MoreHorizontal, Package } from 'lucide-react-native';
import { ActivityIndicator, View } from 'react-native';

import { useAuth } from '@/lib/auth';

export default function TabsLayout() {
  const { session, company, mustChangePassword } = useAuth();
  if (!session) return <Redirect href="/(auth)/login" />;
  if (!company) {
    return (
      <View className="flex-1 bg-[#fafaf9] items-center justify-center">
        <ActivityIndicator color="#d97706" />
      </View>
    );
  }
  if (mustChangePassword) return <Redirect href="/cambiar-password" />;

  return (
    <Tabs
      key={company.company_id}
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: '#d97706',
        tabBarInactiveTintColor: '#a8a29e',
        tabBarStyle: { backgroundColor: '#ffffff', borderTopColor: '#e7e5e4' },
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: 'Inicio',
          tabBarIcon: ({ color, size }) => <LayoutDashboard size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="inventario"
        options={{
          title: 'Inventario',
          tabBarIcon: ({ color, size }) => <Package size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="prestamos"
        options={{
          title: 'Préstamos',
          tabBarIcon: ({ color, size }) => <HandCoins size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="mas"
        options={{
          title: 'Más',
          tabBarIcon: ({ color, size }) => <MoreHorizontal size={size} color={color} />,
        }}
      />
      <Tabs.Screen name="clientes" options={{ href: null }} />
      <Tabs.Screen name="informes" options={{ href: null }} />
      <Tabs.Screen name="usuarios" options={{ href: null }} />
      <Tabs.Screen name="empresas" options={{ href: null }} />
    </Tabs>
  );
}
