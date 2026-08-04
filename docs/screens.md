# Screens / Pantallas - WGShot (Mobile, Expo / expo-router)

Estructura en `mobile/app/`. Grupo `(tabs)` = 3 pestañas (Dashboard, Inventario, Finanzas); grupo `(auth)` = login/registro.

## Login (`(auth)/login`)
- Login / registro / toggle
- Android: `KeyboardAvoidingView behavior="height"` (teclado no tapa el form)
- `returnKeyType` + `onSubmitEditing`: Enter/Next navega entre campos y dispara submit
- `softwareKeyboardLayoutMode: "resize"` en app.json
- Recuperar contraseña: `(auth)/forgot-password`

## Tab bar (`(tabs)/_layout.tsx`)
- Ítems (3): **Inicio** (Dashboard), **Inventario**, **Finanzas**. Iconos lucide-react-native, activo ámbar.

## Dashboard (`(tabs)/index`)
- Header con título del mes + botón "Registrar" (menú: entrada / salida / ajuste)
- **KPI row (4):** Ventas del mes, Ganancia, Margen %, Valor del inventario
- **Ventas por mes:** gráfico de barras (12 meses), verde ≥ promedio, rojo < promedio
- **Top 5 más vendidos:** barras horizontales (30 días)
- **Más vendido / menos vendido:** 2 cards
- **Por agotarse:** lista con StockBadge (crítico rojo ≤ reorder_point/2, bajo ámbar ≤ reorder_point) + botón "Entrada"
- **Sugerencias de compra:** Pedir más (verde), Pedir menos (ámbar), No pedir (rojo)

## Inventario (`(tabs)/inventario`)
- Búsqueda por nombre/marca + filtro por categoría
- Botones "Registrar entrada" y "Registrar salida" (abren `movimiento-form`)
- Lista de productos: nombre, presentación (750ml...), stock + StockBadge, precio venta
- Orden: primero crítico/bajo, luego por nombre
- Botón "Nuevo producto" → `producto-form`; botón categorías → `categorias`
- Tap en producto → `producto-detalle`

## Producto detalle (`producto-detalle`)
- Datos del licor: categoría, presentación ml, costo, precio, ganancia/margen por botella
- Stock actual + StockBadge + punto de reorden
- Botones: Entrada, Salida, Ajustar (abren `movimiento-form` con el producto preseleccionado)
- Historial de movimientos del producto
- Editar (→ `producto-form`) / desactivar (confirmación personalizada)

## Movimiento form (`movimiento-form`, modal)
- Tipos: Entrada (compra), Salida (venta), Ajuste (±), Devolución de venta, Devolución de compra
- Selección de producto con buscador (`ProductPicker`), cantidad (botellas), precio unitario (costo/venta)
- Venta: no permite cantidad > stock. Ajuste: modo agregar/retirar, sin valor para no afectar finanzas
- `registerMovement()` en api.ts: valida (Zod) → aplica delta de stock atómico → inserta movimiento (actualiza `cost_price` en compras)

## Producto form (`producto-form`, modal)
- Crear/editar licor: nombre, marca, categoría (chips), presentación ml, costo, precio, punto de reorden, cantidad a pedir, activo

## Categorías (`categorias`, modal)
- CRUD de categorías con emoji (Aguardiente, Ron, Whisky, Vodka, Cerveza...)
- Confirmación al eliminar (productos quedan sin categoría, FK `on delete set null`)

## Finanzas (`(tabs)/finanzas`)
- Navegación por mes (‹ ›)
- KPIs: Ventas del mes, Ganancia, Margen, Valor del inventario
- Detalle del mes: inversión en compras, botellas entrada/salida, devoluciones, ajustes
- Cards Ganancia vs Costo del mes
- Historial de movimientos del mes

## Componentes compartidos (`mobile/components/`)
- `StockBadge.tsx` (ok/bajo/crítico)
- `MovementItem.tsx` (ícono entrada/salida, tipo, fecha, cantidad con signo, total)
- `ProductPicker.tsx` (selector de producto con búsqueda)
- `ConfirmDialog.tsx` (confirmación personalizada)
- `charts/MonthlyBars.tsx` y `charts/RankingBars.tsx` (Vistas NativeWind, sin librerías pesadas)
- `ui/`: Badge, Button (+IconButton, +SegmentedControl), Card, EmptyState, Input, ScreenHeader

## Estilos
- NativeWind (Tailwind); colores según `ai/branding.md` y `ai/ui-rules.md`
- Iconos con lucide-react-native
