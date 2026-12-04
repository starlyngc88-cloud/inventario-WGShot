# AGENTS.md — WGShot

Instrucciones maestras para agentes de IA trabajando en este proyecto. Léelo completo antes de hacer cualquier cambio.

## Qué es este proyecto

**WGShot** es una app **solo mobile** (React Native + Expo) para el control de inventario y finanzas de una licorería (compra y venta de licores).

- **Nombre app:** WGShot
- **Moneda:** COP ($) — formato es-CO
- **Idioma:** Español neutro
- **Unidad de stock:** botellas (unidades). Cada producto tiene su presentación en ml (750ml, 1L, 1.75L...). El stock se cuenta en botellas, no en ml.

## Stack (NO cambiar sin autorización)

- **Framework:** Expo SDK 54, React Native 0.81.x, React 19, expo-router 6, NativeWind 4 (Tailwind)
- **Lenguaje:** TypeScript 5
- **Backend:** Supabase (PostgreSQL + Auth + RLS). Solo nube, sin SQLite offline.
- **Validación:** Zod (schemas en `mobile/lib/validation.ts`)
- **Sanitización:** XSS en `mobile/lib/sanitize.ts`
- **Errores:** `friendlyError()` en `mobile/lib/errors.ts`
- **Sesión:** expo-secure-store
- **Iconos:** lucide-react-native
- **Build:** EAS Build (`preview` = APK, `production` = AAB)
- **No hay versión web.** Este proyecto es 100% mobile.

## Estructura

```
├── ai/                  # Contexto, prompts y agentes de IA (principal fuente de verdad)
│   ├── context.md       # Contexto completo de la app
│   ├── architecture.md  # Arquitectura y estructura
│   ├── business-rules.md# Reglas de negocio
│   ├── database.md      # Documentación de la BD Supabase
│   ├── sql-schema.sql   # Esquema SQL
│   ├── roadmap.md       # Roadmap
│   ├── ui-rules.md      # Reglas de UI/UX
│   ├── branding.md      # Identidad de marca
│   ├── prompts.md       # Prompts maestros
│   ├── agents/          # Agentes especializados
│   └── skills/          # Skills (patrones reutilizables)
├── docs/                # Visión y pantallas
└── mobile/              # App Expo SDK 54
    ├── app/             # expo-router: (auth)/, (tabs)/
    ├── components/ui/   # Button, Card, Input, Badge, EmptyState...
    ├── lib/             # supabase.ts, validation.ts, sanitize.ts, errors.ts, auth.tsx, access.ts, active-company.ts
    ├── services/api.ts  # Funciones de base de datos
    └── app.json, eas.json
```

## Reglas no negociables

1. **No agregues comentarios en el código.** El código debe ser autoexplicativo.
2. **Pantallas** en `mobile/app/` con expo-router: grupo `(tabs)` para tab bar, grupo `(auth)` para login/registro.
3. **Funciones DB** en `mobile/services/api.ts` (llaman a Supabase directo). No crear API routes.
4. **Validación + sanitización** en toda operación create/update: `validate → sanitize → query → friendlyError`.
5. **Tipos TS** en `mobile/types/`. **Zod schemas** en `mobile/lib/validation.ts`.
6. **Componentes UI** desde `mobile/components/ui/` (Button, Card, Input, Badge, EmptyState).
7. **Submit buttons** con `disabled={busy}` para evitar doble envío.
8. **Confirmación personalizada** al eliminar (nunca `confirm()` nativo).
9. **Toda tabla nueva** debe tener: tipo TS + Zod schema + `user_id` + RLS policy + función en api.ts.
10. **login Android:** `KeyboardAvoidingView behavior="height"`; mantener `softwareKeyboardLayoutMode: "resize"` en app.json.
11. **Moneda:** formatear con `es-CO`, símbolo `$`. Precios en COP.
12. **Stock en botellas:** la presentación (ml) es solo informativa del producto.
13. **Multiempresa:** toda consulta/inserción en tablas de datos debe filtrar por `company_id` de la empresa activa (`currentCompanyId()` en `services/api.ts`). Un usuario normal pertenece a una sola empresa; el root (`starlyn.gonzalez@gmail.com`) es platform admin y puede cambiar de empresa.

## Conceptos de negocio (resumen)

- **Producto (licor):** nombre, marca, categoría, presentación_ml, costo, precio venta, stock, punto de reorden.
- **Movimiento de stock:** entrada (compra/ajuste positivo/devolución venta) o salida (venta/ajuste negativo/devolución compra). Cada movimiento lleva cantidad y precio unitario.
- **Stock mínimo (`reorder_point`):** alerta cuando `stock <= reorder_point`.
- **Dashboard:** inventario valorizado, ventas/ganancia del mes, productos por agotarse, ranking de rotación, meses buenos/malos, sugerencias de compra y alertas de temporada.

Detalles completos en `ai/business-rules.md`.

## Comandos

```bash
cd mobile
npm install
npx expo start          # desarrollo (Expo Go o emulador)
npm run typecheck       # tsc --noEmit
npx expo lint           # lint
eas build --profile preview    # APK
eas build --profile production # AAB (Google Play)
```

**Siempre corre `npm run typecheck` y `npx expo lint` después de tocar código y antes de dar por terminada una tarea.**

## Referencias obligatorias

- `ai/context.md` — estado actual completo
- `ai/architecture.md` — estructura y arquitectura
- `ai/database.md` + `ai/sql-schema.sql` — esquema de BD
- `ai/business-rules.md` — reglas de negocio (LEER antes de tocar stock/finanzas)
- `ai/ui-rules.md` — estilos y componentes
- `ai/prompts.md` — prompts maestros para features
- `ai/skills/` — patrones reutilizables (create-crud, create-dashboard, etc.)
