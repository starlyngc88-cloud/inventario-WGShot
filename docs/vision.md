# Visión - WGShot

## Propósito
App mobile para el control de inventario y finanzas de una licorería (compra y venta de licores). Reemplaza la hoja de Excel de la tienda: saber cuántas botellas hay de cada licor, cuál se está agotando, cuánto se gana y cuándo prepararse para vender más.

## Usuarios objetivo
- Dueños de licorerías y tiendas de licores
- Negocios familiares que quieren dejar la libreta/Excel
- Personas que necesitan ver el negocio desde el celular, de pie en la tienda

## Diferenciadores
- **Stock + finanzas en una sola app:** no hay que comprar dos sistemas.
- **Alertas de agotamiento:** stock mínimo (punto de reorden) con estados claro (ok/bajo/crítico).
- **Sugerencias de compra:** la app dice si conviene pedir más, menos o no pedir según la rotación.
- **Inteligencia de temporadas:** avisa antes de los meses pico para stockear a tiempo.
- **Meses buenos/malos:** análisis de ventas por mes contra el promedio.
- **Rápido de usar:** registrar una venta en segundos, pensado para la tienda.

## Principios de diseño
1. **Rápido > Bonito:** la velocidad de registro es lo más importante.
2. **Visible > Oculto:** stock, alertas y precios siempre a la vista.
3. **Simple > Complejo:** una acción por pantalla, mínimos pasos.
4. **Seguro > Confiado:** validación Zod, sanitización XSS, RLS, errores amigables.
5. **Confiable:** el stock nunca se desincroniza (movimientos atómicos).

## Identidad visual
- **Nombre:** WGShot
- **Logo:** botella con fondo transparente (`assets/logo.png`)
- **Esquema de colores:** amber primario (dorado/whisky), emerald entradas, rose salidas, rojo/ámbar para stock crítico/bajo
- **Fondo:** `bg-[#fafaf9]` (stone-50), cards blancas `rounded-2xl`

## Futuro
- Backup/export de datos (CSV)
- Proveedores y compras por proveedor
- Clientes y crédito
- Múltiples locales
- Notificaciones de stock bajo
