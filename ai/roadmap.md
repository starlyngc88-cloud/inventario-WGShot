# Roadmap - WGShot

## Fase 0 - Fundaciones ✅ (completada)
- [x] Inicializar app Expo SDK 54 en `mobile/` (TypeScript, expo-router, NativeWind 4)
- [x] Supabase project + tablas base (`ai/sql-schema.sql`) + RLS
- [x] `.env.local` con EXPO_PUBLIC_SUPABASE_URL / ANON_KEY (pendiente: llenar valores reales)
- [x] AuthProvider en `_layout.tsx` (sesión en expo-secure-store)
- [x] Login/registro + recuperar contraseña

## Fase 1 - Inventario Core ✅ (completada)
- [x] CRUD categorías (`app/categorias.tsx`, modal)
- [x] CRUD productos (licores) con presentación ml, costo, precio, reorder_point (`app/producto-form.tsx`)
- [x] Lista de inventario con búsqueda + filtro por categoría + StockBadge (`(tabs)/inventario.tsx`)
- [x] Detalle de producto (stock + movimientos) (`app/producto-detalle.tsx`)

## Fase 2 - Movimientos y Stock ✅ (completada)
- [x] Registrar compra (entrada) — actualiza stock + cost_price
- [x] Registrar venta (salida) — descuenta stock, bloquea stock insuficiente
- [x] Ajuste de inventario (conteo físico, ±)
- [x] Devoluciones (venta / compra)
- [x] Historial de movimientos por producto y por mes (Finanzas)
- [x] Stock atómico: `registerMovement()` en `services/api.ts` inserta movimiento + actualiza stock_qty con control de concurrencia

## Fase 3 - Dashboard y Finanzas ✅ (completada)
- [x] KPIs del mes (ventas, ganancia, margen, valor inventario)
- [x] "Por agotarse" (stock ≤ reorder_point) con acción rápida de entrada
- [x] Top 5 más vendidos (últimos 30 días)
- [x] Más vendido / menos vendido
- [x] Sugerencias de compra (pedir más / menos / no pedir)
- [x] Ventas por mes (gráfico de barras, 12 meses, buenos/malos vs promedio)

## Fase 4 - Analítica Inteligente ⬜ (pendiente)
- [ ] Temporadas: detección de meses pico + alertas de preparación
- [ ] Marcar temporadas manualmente sin histórico

## Fase 5 - Reportes y pulido ⬜ (pendiente)
- [ ] Reporte de inventario valorizado por categoría
- [ ] Exportar/visualizar reporte de ventas por período
- [ ] Empty states y toasts (parcial: ya hay EmptyState, faltan toasts)
- [ ] Build APK con EAS (profile preview)

## Fase 6 - Features avanzadas ⬜ (pendiente)
- [ ] Backup/export de datos (CSV)
- [ ] Proveedores (CRUD + compras por proveedor)
- [ ] Clientes y crédito
- [ ] Múltiples locales
- [ ] Notificaciones de stock bajo
