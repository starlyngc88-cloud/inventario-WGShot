# Reglas de UI/UX - WGShot

## Inspiración
- Notion (clean, minimal), Linear (estados), Vercel (sombras sutiles).
- Mobile-first: pensado para usarse de pie en la tienda, una mano, rápido.

## Principios generales
- **Rápido > bonito:** registrar una venta o compra en menos de 15 segundos.
- Información crítica siempre visible: stock, alertas, precios.
- Cards `bg-white rounded-2xl border border-slate-100` (NativeWind).
- Fondo página: `bg-[#fafaf9]` (stone-50).
- Inputs: `bg-slate-50 border-slate-200`, focus `bg-white focus:border-amber-500`.
- Colores semánticos (ver `ai/branding.md`): amber primario, emerald entradas, rose salidas, amber/red para stock bajo/crítico.
- Botones grandes (touch targets ≥ 44px). Acción principal del formulario siempre visible.

## Componentes base (`mobile/components/ui/`)
- **Button:** variants primary (amber-600), outline, destructive (rose-600), ghost. Prop `busy` (spinner + disabled).
- **Card:** contenedor `bg-white rounded-2xl border border-slate-100 shadow-sm p-4`.
- **Input:** label + input `bg-slate-50`, focus amber. Inputs numéricos con teclado numérico.
- **Badge:** estados (ok/bajo/crítico, tipo de movimiento).
- **EmptyState:** icono + título + subtítulo + CTA.

## Patrones

### StockBadge (estado de stock)
- `stock_qty <= reorder_point / 2` → **crítico** (rojo): "Por agotarse".
- `stock_qty <= reorder_point` → **bajo** (ámbar): "Bajo stock".
- `stock_qty > reorder_point` → **ok** (verde).
- En inventario y dashboard, ordenar primero lo crítico/bajo.

### Registrar venta / compra
- Flujo de 2 pasos mínimo: (1) seleccionar producto + cantidad, (2) confirmar. Para compras se pide costo unitario.
- Teclado numérico, botón "+" para incrementar cantidad, máximo = stock disponible (en ventas).
- Bloquear vender producto inactivo o sin stock (toast/mensaje claro).

### Lista de movimientos
- Ítem: icono (flecha entrada/salida), nombre producto, fecha, cantidad con signo (+verde/−rojo), total (unit_price × quantity).
- Tipos visibles: Compra (purchase), Venta (sale), Ajuste (adjustment), Devolución venta (return_sale), Devolución compra (return_purchase).

### Dashboard
- Header con título del mes + botón "Nuevo" (Registrar venta / Registrar compra / Ajuste).
- **KPI row:** 4 cards compactas (Ventas, Ganancia, Margen, Inventario).
- **Por agotarse:** lista vertical con StockBadge y botón "Registrar entrada".
- **Ranking rotación:** top productos vendidos (últimos 30 días) con barras de progreso.
- **Sugerencias de compra:** cards con icono (Pedir más ⬆ verde / Pedir menos ⬇ ámbar / No pedir ⛔ rojo).
- **Meses buenos/malos:** barras por mes con color (verde > promedio, rojo < promedio).
- **Temporadas:** alerta destacada (card ámbar) cuando se aproxima un mes pico.

### Diálogos y confirmación
- Eliminar siempre con diálogo de confirmación personalizado (nunca `confirm()` nativo), con elementos afectados si existen.
- Toast de éxito/error para feedback rápido.

## Formato de dinero
- `Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 })` → `$55.000`.
- Helper en `mobile/lib/format.ts` (`fmtCOP`, `fmtQty`).

## Mobile (Expo / NativeWind)
- Mismos colores semánticos que el branding.
- Login Android: `KeyboardAvoidingView behavior="height"` + `softwareKeyboardLayoutMode: "resize"` en app.json — el teclado nunca tapa el formulario.
- `returnKeyType` + `onSubmitEditing`: Enter/Next navega entre campos y dispara submit.
- Tab bar en `(tabs)/_layout.tsx` de expo-router con iconos lucide-react-native.
