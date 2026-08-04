# WGShot — Inventario y Finanzas para Licorería

App **solo mobile** (React Native + Expo) para controlar el inventario y las finanzas de tu licorería: cuántas botellas tienes, cuáles se están agotando, cuánto ganas y cuándo prepararte para vender más.

- **Móvil:** Expo SDK 54 (React Native + expo-router + NativeWind)
- **Datos:** Supabase (PostgreSQL + Auth + RLS)
- **Moneda:** COP ($)
- **Stock:** botellas por unidad; cada producto tiene su presentación en ml (750ml, 1L, 1.75L...)

## Funcionalidades principales

- **Inventario:** productos (licores) con presentación, costo, precio y stock en botellas. Alerta de stock bajo/crítico por punto de reorden.
- **Movimientos:** compras (entradas), ventas (salidas), ajustes de inventario y devoluciones. Cada movimiento actualiza el stock automáticamente.
- **Finanzas:** ventas, costo, ganancia, margen y valor del inventario en COP.
- **Dashboard:** KPIs del mes, productos por agotarse, ranking de rotación, sugerencias de compra (pedir más / menos / no pedir), meses buenos/malos y alertas de temporada.
- **Analítica:** preparación para meses pico (Navidad, Año Nuevo, vacaciones...) con sugerencias de cuánto stockear.

## Documentación para desarrollo con IA

- **AGENTS.md** — instrucciones maestras para agentes de IA
- **ai/** — contexto completo, arquitectura, reglas de negocio, BD, prompts, agentes y skills
- **docs/** — visión y pantallas

## Desarrollo local

```bash
cd mobile
npm install
npx expo start          # desarrollo (Expo Go o emulador)
npm run typecheck       # tsc --noEmit
npx expo lint
```

Variables de entorno: `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY` (ver `.env.example`).

### Base de datos

Esquema en `ai/sql-schema.sql` (ejecutar en Supabase SQL Editor). Documentación en `ai/database.md`.

### Build APK (EAS)

```bash
cd mobile
eas build --profile preview     # APK (distribución interna)
eas build --profile production  # AAB (Google Play)
```

> **Importante:** `expo-font` debe quedarse en `~14.0.12`. Si Expo lo duplica en `expo/node_modules`, el APK crashea al abrir (ver `ai/architecture.md`).
