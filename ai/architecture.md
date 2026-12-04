# WGShot - Arquitectura

## Stack

- **Framework:** Expo SDK 54 (React Native 0.81.x, expo-router 6, NativeWind 4)
- **Lenguaje:** TypeScript 5
- **Backend:** Supabase (PostgreSQL + Auth + RLS). Solo nube, sin web ni SQLite.
- **Validación:** Zod (schemas en `mobile/lib/validation.ts`)
- **Sanitización:** XSS protection en `mobile/lib/sanitize.ts`
- **Errores:** friendlyError() en `mobile/lib/errors.ts`
- **Autenticación:** Supabase Auth (sesión en expo-secure-store)
- **Estilos:** NativeWind (Tailwind), iconos lucide-react-native
- **Build:** EAS Build (preview = APK, production = AAB)

## Estructura del proyecto

```
├── AGENTS.md               # Instrucciones maestras para IA
├── ai/                     # Contexto, prompts y agentes de IA
│   ├── context.md          # Estado completo de la app
│   ├── architecture.md     # Este archivo
│   ├── business-rules.md   # Reglas de negocio
│   ├── database.md         # Documentación de la BD
│   ├── sql-schema.sql      # Esquema SQL
│   ├── roadmap.md          # Roadmap por fases
│   ├── ui-rules.md         # Reglas de UI/UX
│   ├── branding.md         # Identidad de marca
│   ├── prompts.md          # Prompts maestros
│   ├── agents/             # Agentes especializados
│   └── skills/             # Skills reutilizables
├── docs/                   # Visión y pantallas
└── mobile/                 # App Expo SDK 54
    ├── app/
    │   ├── _layout.tsx           # AuthProvider + Stack + global.css
    │   ├── (auth)/login.tsx      # Login/registro
    │   ├── (auth)/forgot-password.tsx
    │   ├── (tabs)/_layout.tsx    # Tab bar: Inicio, Inventario, Finanzas
    │   ├── (tabs)/index.tsx      # Dashboard
    │   ├── (tabs)/inventario.tsx # Inventario + entradas/salidas
    │   ├── (tabs)/finanzas.tsx   # Finanzas por mes
    │   ├── producto-detalle.tsx  # Detalle de un licor
    │   ├── producto-form.tsx     # Modal crear/editar producto
    │   ├── movimiento-form.tsx   # Modal entrada/salida/ajuste/devolución
    │   ├── conteo.tsx            # Conteo físico + valoración + ajustes
    │   └── categorias.tsx        # Modal CRUD categorías
    ├── components/
    │   ├── StockBadge.tsx        # Estado de stock (ok/bajo/crítico)
    │   ├── MovementItem.tsx
    │   ├── ProductPicker.tsx
    │   ├── ConfirmDialog.tsx
    │   ├── charts/               # MonthlyBars.tsx, RankingBars.tsx
    │   └── ui/                   # Badge, Button, Card, EmptyState, Input, ScreenHeader, index
    ├── lib/
    │   ├── auth.tsx      # AuthProvider + useAuth (expo-secure-store)
    │   ├── supabase.ts   # Cliente Supabase
    │   ├── validation.ts # Zod schemas (zod v4)
    │   ├── sanitize.ts   # XSS sanitization
    │   ├── errors.ts     # friendlyError()
    │   ├── format.ts     # formato COP (es-CO), fechas
    │   └── cn.ts         # helper de clases
    ├── services/
    │   └── api.ts        # Funciones de base de datos (CRUD + movimientos + dashboard)
    ├── types/
    │   └── index.ts      # Interfaces TypeScript
    ├── assets/            # icon.png, adaptive-icon.png, splash.png
    ├── app.json           # softwareKeyboardLayoutMode: "resize"
    └── eas.json           # profiles: preview (APK), production (AAB)
```

## Providers (orden en `mobile/app/_layout.tsx`)

```
AuthProvider > Stack (auth)/(tabs)
```

## Estado global

- **AuthProvider:** user/session, company (`CompanySession`), companyId, role, isPlatformAdmin, refreshCompany, switchCompany, signIn, signOut, resetPassword, updatePassword (sesión Supabase en expo-secure-store vía `lib/supabase.ts`). Al iniciar sesión llama a `bootstrap_session()` y guarda la empresa activa en `lib/active-company.ts`.
- **Multiempresa:** cada consulta de datos filtra por `company_id` de la empresa activa. `services/api.ts` expone `getCompanies`, `createCompany`, `getCompanyMembers`, `revokeCompanyMember`, `bootstrapSession`, `setActiveCompany`.
- **Root** (`starlyn.gonzalez@gmail.com`) puede cambiar de empresa desde `(tabs)/empresas.tsx`; los usuarios normales quedan fijos a su empresa.
- Sin SettingsProvider: moneda fija COP e idioma español son constantes.

## Reglas de stock (resumen)

- `stock_qty` en `products` es el stock **actual** (denormalizado).
- Cada movimiento se registra en `stock_movements` y **actualiza** `stock_qty` del producto en la misma operación vía `registerMovement()` en `services/api.ts` (con control de concurrencia optimista: compara `stock_qty` previo antes del update; si cambió, reintenta/falla). No hay RPC en la BD todavía.
- Nunca editar `stock_qty` a mano: siempre vía movimiento (venta, compra, ajuste, devolución).
- `producto-detalle` muestra el historial de movimientos del producto.

## Cálculos financieros (fuente de verdad)

- **Ventas (ingresos):** `SUM(quantity × unit_price)` de movimientos tipo `sale`.
- **Costo de mercancía:** `SUM(quantity × unit_price)` de movimientos tipo `purchase`.
- **Ganancia:** ventas − (cantidad vendida × `cost_price` actual del producto).
- **Margen %:** ganancia / ventas × 100.
- **Valor del inventario:** `SUM(stock_qty × cost_price)` de productos activos.
- Detalles y fórmulas en `ai/business-rules.md`.

## Rendimiento y notas

- **expo-font fijado en ~14.0.12** (ver control-cash: duplicarlo en `expo/node_modules` crashea el APK con `NoSuchMethodError: getDirectConverter`).
- `softwareKeyboardLayoutMode: "resize"` en app.json y `KeyboardAvoidingView behavior="height"` en Android para login.
- EAS Build: `eas.json` con `cli.appVersionSource: "local"`.
