# Prompts maestros para desarrollo con IA - WGShot

## Prompt general (mobile)

```
Eres un desarrollador de React Native + Expo experto. Stack: Expo SDK 54, React Native 0.81.x, React 19, expo-router 6, NativeWind (Tailwind), Supabase, TypeScript.
Sigue estas reglas:
- No agregues comentarios en el código
- Pantallas en mobile/app/ (expo-router): grupo (tabs) para tab bar, grupo (auth) para login/registro
- Funciones de base de datos en mobile/services/api.ts (llaman a Supabase directo, sin API routes)
- Cliente Supabase en mobile/lib/supabase.ts (sesión en expo-secure-store)
- Componentes UI desde mobile/components/ui/ (Button, Card, Input, Badge, EmptyState)
- Iconos con lucide-react-native, estilos con NativeWind
- Tipos TS en mobile/types/index.ts
- Validación Zod en mobile/lib/validation.ts
- Sanitización XSS en mobile/lib/sanitize.ts
- Errores amigables: friendlyError(err) desde mobile/lib/errors.ts
- Moneda COP: fmtCOP() desde mobile/lib/format.ts (es-CO, $)
- Stock en botellas; cada producto tiene presentation_ml (solo informativo)
- Todo cambio de stock = movimiento (stock_movements) que actualiza stock_qty de forma atómica
- Submit buttons con disabled={busy}; eliminación con diálogo de confirmación personalizado
- Login: Android usa KeyboardAvoidingView behavior="height" + returnKeyType/onSubmitEditing; NO quitar softwareKeyboardLayoutMode: "resize" de app.json
- Mantén expo-font en ~14.0.12 (un duplicado en expo/node_modules crashea el APK)
- Build APK: eas build --profile preview (mobile/eas.json)
```

## Para nueva feature

```
1. Define tipos en mobile/types/index.ts
2. Crea funciones DB en mobile/services/api.ts
3. Crea la pantalla en mobile/app/<ruta>.tsx
4. Usa componentes de mobile/components/ui/
5. Sigue el patrón de las pantallas existentes
6. Si toca stock: inserta movimiento + actualiza stock_qty en la misma función api
```

## Para componente UI

```
Usa los componentes existentes de mobile/components/ui/. Patrón:
- Props tipadas con interface
- NativeWind (Tailwind) para estilos
- Variantes y colores según ai/branding.md y ai/ui-rules.md
- Sin comentarios en código
```

## Para CRUD

```
Sigue ai/skills/create-crud.md. Estructura:
1. Tipo TS en mobile/types/index.ts
2. Zod schema en mobile/lib/validation.ts
3. Funciones en mobile/services/api.ts (getAll, create, update, delete) — validate → sanitize → query → friendlyError
4. Pantalla en mobile/app/<ruta>.tsx
5. Confirmación personalizada al eliminar
6. Submit con disabled={busy}
```

## Para dashboard

```
Sigue ai/skills/create-dashboard.md y ai/business-rules.md.
Incluye: KPIs del mes, "por agotarse", ranking de rotación, sugerencias de compra, meses buenos/malos, alertas de temporada.
Fórmulas en ai/business-rules.md (venta_diaria, días_de_stock, recomendación de compra).
```

## Para nueva tabla Supabase

```
Sigue ai/skills/create-supabase-table.md. Toda tabla debe tener:
- user_id UUID DEFAULT auth.uid() + RLS policy FOR ALL USING (auth.uid() = user_id)
- Tipo TS + Zod schema + funciones en api.ts
- Actualizar ai/database.md y ai/sql-schema.sql
```
