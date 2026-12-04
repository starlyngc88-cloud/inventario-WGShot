# WGShot - Full Context

App **solo mobile** para el control de inventario y finanzas de una licorería (compra y venta de licores). Reemplaza la hoja de Excel de la tienda.

- **Stack:** Expo SDK 54, React Native 0.81.x, React 19, expo-router 6, NativeWind 4 (Tailwind), TypeScript 5.
- **Backend:** Supabase (PostgreSQL + Auth + RLS). Solo nube.
- **Moneda:** COP ($) formato es-CO.
- **Unidad de stock:** botellas (unidades). Cada producto tiene `presentation_ml` (750ml, 1L, 1.75L...). El stock se cuenta en botellas; los ml son informativos.

## Dominio de negocio

- **Licorería:** se compran licores a proveedores (costo) y se venden (precio). Se necesita controlar stock y finanzas al mismo tiempo.
- **Inventario:** cuántas botellas hay de cada licor, cuáles se están agotando.
- **Finanzas:** ganancia por botella = precio_venta − costo. Margen %. Ventas por mes (buenos/malos meses).
- **Analítica:** ranking de qué se agota más rápido (velocidad de venta), sugerencias de compra (pedir más / menos / no pedir), preparación de temporadas (meses pico).

## Pantallas (expo-router en `mobile/app/`)

- `(auth)/login` — solo inicio de sesión (SIN registro): solo entran usuarios invitados o administradores. `behavior="height"` en Android, `returnKeyType` + `onSubmitEditing` (Enter navega), `softwareKeyboardLayoutMode: "resize"` en app.json
- `(auth)/forgot-password` — recuperar contraseña (envía correo con enlace a `auth-confirm`)
- `auth-confirm` — pantalla de deep link (`wgshot://auth-confirm`) para definir contraseña nueva: sirve para recuperación y para aceptar invitación (soporta flujo PKCE `code` e implícito `access_token`)
- `(tabs)/index` — **Dashboard**: KPIs del mes (ventas, ganancia, margen, inventario), top 5 más vendidos (30 días), más/menos vendido, productos por agotarse con acción rápida de entrada, sugerencias de compra (pedir más/menos/no pedir), gráfico de barras de ventas por mes (12 meses). Botón "Registrar" (menú de movimiento) + botón cerrar sesión
- `(tabs)/inventario` — lista de licores con stock, búsqueda, filtro por categoría, estado de stock (ok/bajo/crítico), botones "Registrar entrada/salida", acceso al detalle y al gestor de categorías. Vista Movimientos: historial del mes. Selector de mes compartido (‹ mes ›)
- `(tabs)/finanzas` — control monetario por mes (navegación ‹ mes ›): ventas, ganancia, margen, valor inventario, inversión en compras, botellas entrada/salida, devoluciones, ajustes y historial de movimientos del mes
- `(tabs)/mas` — pestaña "Más" con accesos rápidos a Clientes, Préstamos, Informes, Usuarios (solo admin) y Cerrar sesión (la barra inferior solo muestra Inicio, Inventario, Producto central, Finanzas y Más)
- `(tabs)/usuarios` — whitelist de acceso (solo admin): invitar por correo (envía invitación), ver estado Pendiente/Aceptado y revocar acceso. Tab oculta, se accede desde "Más"
- `(tabs)/clientes` — CRUD de clientes (nombre, teléfono, correo, notas). Se asocian a las ventas. Tab oculta, se accede desde "Más"
- `(tabs)/prestamos` — préstamos de dinero a clientes: KPIs (prestado, por cobrar, recuperado), filtro activos/pagados, lista con saldo pendiente y próxima fecha de pago, acceso al detalle. Tab oculta, se accede desde "Más"
- `(tabs)/informes` — informe por mes con toggle Inventario/Préstamos. Inventario: listado de productos activos agrupado por categoría (o lista plana) con stock y entradas/salidas del mes. Préstamos: KPIs del mes (prestado, por cobrar, recuperado), desglose por cliente y detalle de cada préstamo (saldo pendiente). Tab oculta, se accede desde "Más"
- `prestamo-detalle` — detalle del préstamo: próximo pago, calendario de cuotas (pagada/parcial/próxima/pendiente/vencida) con desglose capital/interés por cuota, capital pendiente, interés pendiente, saldo total, capital/interés pagado, abonos con su aplicación a interés/capital y capital restante, registrar/eliminar abonos, marcar pagado/reabrir, editar/eliminar
- `prestamo-form` — modal crear/editar préstamo: cliente, monto, interés on/off con tasa por período, plan de pagos (frecuencia + número de cuotas), vista previa de interés/capital por cuota, notas
- `producto-detalle` — detalle de un licor: stock, costo/venta/ganancia por botella, botones entrada/salida/ajuste, historial de movimientos por mes, editar/desactivar
- `movimiento-form` — modal para registrar entrada (compra), salida (venta), ajuste (±) y devoluciones. En ventas/devolución de venta permite asociar un cliente. Actualiza stock + registra el valor para finanzas
- `conteo` — pantalla de conteo físico + valoración: total de botellas, valor compra vs público, ganancia potencial, lista agrupada por categoría con conteo por producto y aplicación de ajustes por diferencia (vía `applyInventoryCount`).
- `producto-form` — modal crear/editar producto (licor). Botón "Crear categoría" abre el modal de categorías
- `categorias` — modal CRUD de categorías (ron, whisky, aguardiente, cerveza...)

## Global state

- AuthProvider (session, company, companyId, role, isPlatformAdmin, signOut, resetPassword, updatePassword, refreshCompany, switchCompany). Sesión en expo-secure-store. Al iniciar sesión llama a `bootstrap_session()` y guarda la empresa activa en `lib/active-company.ts`. Sin SettingsProvider: moneda fija COP e idioma español son constantes.
- **Root:** `starlyn.gonzalez@gmail.com` (platform admin) puede cambiar de empresa desde `(tabs)/empresas`; los demás usuarios quedan fijos a su empresa.

## Convenciones clave

- Pantallas en `mobile/app/` (expo-router): grupo `(tabs)` para tab bar, grupo `(auth)` para login/registro
- Funciones de API en `mobile/services/api.ts` (llaman a Supabase directo)
- Cliente Supabase en `mobile/lib/supabase.ts` (+ expo-secure-store para la sesión)
- Zod schemas en `mobile/lib/validation.ts`
- XSS sanitization en `mobile/lib/sanitize.ts`
- Errores amigables en `mobile/lib/errors.ts` (friendlyError)
- Tipos en `mobile/types/index.ts`
- Componentes UI en `mobile/components/ui/` (Button, Card, Input, Badge, EmptyState)
- Iconos con lucide-react-native, estilos con NativeWind (Tailwind)
- No comments in code
- Submit buttons deshabilitados durante operaciones (`disabled={busy}`)
- Eliminación con diálogo de confirmación personalizado
- Formato moneda COP con `Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP' })`

## Tablas DB (multiempresa por `company_id`)

companies, company_members, user_settings, invited_users, categories, products, stock_movements, clients, loans, loan_payments

> Cada tabla de datos tiene `company_id` y RLS por `company_id = public.current_company_id()`. Un usuario normal pertenece a una sola empresa (`company_members`, unique `user_id`); el root es platform admin y puede operar en cualquier empresa. La empresa heredada es `licores wgshot` (`00000000-0000-0000-0000-000000000001`). El registro público no existe; el acceso es por invitación (`invited_users` + Edge Function `invite-user`).
