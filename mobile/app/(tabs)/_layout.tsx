import { Redirect, Tabs, usePathname, useRouter } from 'expo-router';
import { LayoutDashboard, MoreHorizontal, Package, Wallet, Wine } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

import { useAuth } from '@/lib/auth';

export default function TabsLayout() {
  const { session } = useAuth();
  const pathname = usePathname();
  if (!session) return <Redirect href="/(auth)/login" />;

  const isProductoOpen = pathname === '/producto-form';

  return (
    <Tabs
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
        name="nuevo"
        options={{
          title: 'Producto',
          tabBarButton: () => <NuevoTabButton focused={isProductoOpen} />,
        }}
      />
      <Tabs.Screen
        name="finanzas"
        options={{
          title: 'Finanzas',
          tabBarIcon: ({ color, size }) => <Wallet size={size} color={color} />,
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
      <Tabs.Screen name="prestamos" options={{ href: null }} />
      <Tabs.Screen name="informes" options={{ href: null }} />
      <Tabs.Screen name="usuarios" options={{ href: null }} />
    </Tabs>
  );
}

function NuevoTabButton({ focused }: { focused: boolean }) {
  const router = useRouter();
  return (
    <Pressable
      onPress={() => router.push('/producto-form')}
      accessibilityRole="button"
      accessibilityLabel="Nuevo producto"
      className="flex-1 items-center justify-center">
      <View className="w-11 h-11 rounded-full bg-transparent items-center justify-center">
        <Wine size={22} color={focused ? '#d97706' : '#a8a29e'} />
      </View>
      <Text className={`text-[10px] mt-0.5 ${focused ? 'text-amber-600' : 'text-stone-400'}`}>
        Producto
      </Text>
    </Pressable>
  );
}
