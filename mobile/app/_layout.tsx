import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import 'react-native-reanimated';

import '../global.css';
import { AuthProvider } from '@/lib/auth';

export const unstable_settings = {
  anchor: '(tabs)',
};

export default function RootLayout() {
  return (
    <AuthProvider>
      <SafeAreaView edges={['top']} className="flex-1">
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="(auth)" />
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="auth-confirm" />
          <Stack.Screen name="cambiar-password" />
          <Stack.Screen name="producto-detalle" />
          <Stack.Screen name="conteo" />
          <Stack.Screen name="movimientos" />
          <Stack.Screen name="movimiento-form" options={{ presentation: 'modal' }} />
          <Stack.Screen name="categorias" options={{ presentation: 'modal' }} />
          <Stack.Screen name="prestamo-detalle" />
          <Stack.Screen name="prestamo-form" options={{ presentation: 'modal' }} />
          <Stack.Screen name="producto-form" options={{ presentation: 'modal' }} />
        </Stack>
        <StatusBar style="auto" />
      </SafeAreaView>
    </AuthProvider>
  );
}
