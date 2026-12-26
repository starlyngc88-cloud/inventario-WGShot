# Reglas de negocio - WGShot

## Productos (licores)

- Cada **producto** es un licor con: nombre, marca, categoría, presentación en ml, costo por botella, precio de venta por botella.
- **Presentación (`presentation_ml`):** informativa (750, 1000, 1750...). El stock se cuenta en **botellas**, no en ml.
- **Costo (`cost_price`):** costo unitario por botella en COP. Se actualiza con cada compra (costo del último lote).
- **Precio (`sale_price`):** precio de venta por botella en COP.
- **Stock (`stock_qty`):** botellas actuales. Denormalizado; **solo se modifica vía movimientos**, nunca a mano.
- **Punto de reorden (`reorder_point`):** stock mínimo por producto. Cuando `stock_qty <= reorder_point` → alerta "por agotarse".
- **Cantidad de reorden (`reorder_qty`):** cantidad sugerida de botellas a pedir cuando se agota.
- **Baja lógica (`active`):** los productos desactivados no aparecen en ventas/inventario activo pero conservan su historial.
- CRUD completo de productos. Nombre obligatorio, presentación obligatoria, cost/sale > 0.

## Categorías

- CRUD completo (ron, whisky, aguardiente, cerveza, vodka, tequila, ginebra, vino, champán, crema, aperitivo, otro).
- Un producto pertenece a 0..1 categorías.
- Al eliminar una categoría con productos, los productos quedan sin categoría (on delete set null) y se pide confirmación.

## Movimientos de stock (regla de oro)

Todo cambio de stock pasa por `stock_movements` y actualiza `stock_qty` del producto en la misma operación (atómico). Tipos:

| type | Signo | unit_price | Ejemplo |
|------|-------|------------|---------|
| `purchase` | +qty | costo | Compré 6 botellas a $40.000 c/u |
| `sale` | −qty | precio venta | Vendí 2 botellas a $55.000 c/u |
| `adjustment` | ±qty (signo) | 0 | Conteo físico: sobraban 2 (−2) o faltaban 2 (+2) |
| `return_sale` | +qty | precio venta | Cliente devolvió 1 botella |
| `return_purchase` | −qty | costo | Devolví 1 botella al proveedor |

- `quantity` es positivo siempre **excepto** en `adjustment` (usa signo).
- `reference_id`: agrupa los ítems de una misma compra o venta multi-producto en una sola operación (un ticket); en devoluciones enlaza el movimiento original.
- Las devoluciones de venta se registran como `return_sale` con `reference_id` de la venta original. Pueden ser parciales o totales; `returned_quantity` acumula lo devuelto y no puede superar la cantidad vendida.
- **No permitir** vender/retirar más stock del que hay (evitar stock negativo en ventas y return_purchase). Los ajustes sí pueden ser negativos.

## Ventas

- Registrar venta: elegir producto + cantidad → descuenta stock (`sale`) y registra ingreso.
- Una venta puede tener varios productos (ticket con `reference_id`).
- Historial de ventas con fecha, producto, cantidad, precio, total.
- **No vender** producto inactivo ni con stock 0 (bloquear con mensaje claro).

## Compras

- Registrar compra: elegir producto + cantidad + costo unitario → sube stock (`purchase`) y registra costo.
- Al comprar se actualiza `cost_price` del producto con el costo del nuevo lote.
- Historial de compras por producto.

## Clientes

- CRUD completo: nombre, teléfono, correo, notas.
- Un cliente se asocia a una venta (`client_id` en `stock_movements`, tipo `sale` o `return_sale`). Es opcional: se puede vender sin cliente.
- Al eliminar un cliente, sus movimientos quedan sin cliente (on delete set null).
- El nombre del cliente se muestra en el historial de movimientos.

## Préstamos

- CRUD completo: cliente, monto (COP), interés % por período opcional, modo de interés, notas. Un préstamo siempre pertenece a un cliente.
- **Interés:** `interest_rate` es la tasa por período de pago (mensual si la frecuencia es mensual). Cada período el interés = `capital pendiente × interest_rate/100`. No capitaliza: si no se paga, queda como interés pendiente y el siguiente período se calcula sobre el mismo capital.
- **Modo de interés (`interest_mode`):**
  - `anticipado` (por defecto): el interés se cobra al **inicio** de cada período. El primer interés se causa el día del préstamo (sobre el capital inicial) y, en cada fecha de cuota, se causa el interés del período nuevo sobre el capital que queda **después** de aplicar el abono de esa fecha.
  - `vencido`: el interés se cobra al **cumplirse** cada período (en la fecha de cuota), antes de aplicar el abono de esa fecha.
- **Capital:** el monto original no cambia. La cuota de capital es `amount / installment_count` (fija). Pagar solo intereses no reduce el capital.
- **Abonos:** se aplican primero a interés pendiente y luego a capital. Si el abono supera interés + cuota de capital, el excedente reduce capital de inmediato. Cada abono muestra cuánto fue a interés, cuánto a capital y el capital restante.
- **Saldo pendiente** = capital pendiente + interés pendiente (acumulado a la fecha de hoy, menos lo pagado). El préstamo pasa a `paid` cuando ambos llegan a 0; se puede marcar/reabrir manualmente.
- **Plan de pagos:** frecuencia (`weekly`, `biweekly`, `monthly`) + número de cuotas. Las fechas se calculan desde `loan_date`; cada cuota muestra el interés del período + la cuota de capital. Estados: pagada, parcial (interés al día y capital pendiente), próxima, pendiente, vencida (interés pendiente con fecha pasada).
- Al eliminar un préstamo se eliminan sus abonos (on delete cascade). Un cliente con préstamos no se puede eliminar (on delete restrict) hasta resolver sus préstamos.
- KPIs: prestado (capital original activo), por cobrar (capital + interés pendiente activo), recuperado (total abonado histórico).

## Finanzas

- **Ventas (ingresos):** `SUM(quantity × unit_price)` de movimientos `sale`.
- **Costo de mercancía vendida:** `SUM(quantity vendida × cost_price del producto)`.
- **Ganancia:** ventas − costo de mercancía vendida.
- **Margen %:** `ganancia / ventas × 100`.
- **Valor del inventario:** `SUM(stock_qty × cost_price)` de productos activos.
- **Valor del inventario (público):** `SUM(stock_qty × sale_price)` de productos activos.
- **Ganancia potencial del stock:** `valor público − valor compra`. Si falta costo o precio de venta se valoran en `0` y se reporta.
- **Inversión en compras del período:** `SUM(quantity × unit_price)` de movimientos `purchase`.
- Todo en COP. Formato `es-CO`.

## Dashboard

- **KPIs del mes:** Ventas, Ganancia, Margen %, Valor del inventario, Botellas vendidas.
- **Por agotarse:** productos con `stock_qty <= reorder_point`, ordenados por urgencia (`stock_qty` asc). Con badge rojo (crítico ≤ reorder_point/2) o ámbar (bajo).
- **Ranking de rotación:** productos ordenados por unidades vendidas en los últimos 30 días (desc). "Se agota más rápido" = mayor rotación con menor stock.
- **Sugerencias de compra** (según rotación + stock + temporada):
  - **Pedir más** → stock bajo Y alta rotación (o temporada alta próxima).
  - **Pedir menos** → rotación baja Y stock alto.
  - **No pedir** → rotación muy baja o nula (sugerir no reponer o desactivar).
  - Recomendar `reorder_qty` como cantidad base.
- **Meses buenos/malos:** ventas agrupadas por mes (últimos 12 meses), comparadas contra el promedio. Badge verde/rojo.
- **Temporadas:** alertas previas a meses pico. Calcular meses con mayor histórico de ventas por producto/categoría y avisar "prepárate: en diciembre se vende ~40% más de aguardiente" (sugerir stockear antes).

## Fórmulas de rotación y stock

- `venta_diaria` = unidades vendidas últimos 30 días / 30.
- `dias_de_stock` = `stock_qty / venta_diaria` (si venta_diaria > 0). Si `dias_de_stock` es bajo → se agota pronto.
- Recomendación de compra base: `max(reorder_qty, ceil(venta_diaria × 14) − stock_qty)` cuando hay alerta.

## Analítica de temporada

- Agrupar ventas por mes (`YYYY-MM`) en los últimos 12–24 meses.
- Definir mes pico por categoría/producto cuando sus ventas de ese mes superan el promedio anual.
- Alertas: entre 15 y 45 días antes del mes pico, sugerir stockear la cantidad esperada (venta diaria × días del mes pico) descontando stock actual.
- Permitir marcar manualmente temporadas si aún no hay histórico (ej: Navidad, Año Nuevo, Semana Santa, Día de la Madre, vacaciones).

## Seguridad

- Validación Zod en toda operación create/update.
- Sanitización XSS en inputs de texto.
- Errores amigables: `friendlyError()` nunca expone detalles técnicos.
- RLS en todas las tablas: **solo miembros** (`public.is_member()`) comparten los mismos datos. Miembro = administrador (wilson/starlyn) o invitado con fila `pending`/`accepted` en `invited_users`.
- Acceso por invitación: no existe registro público. Un administrador agrega el correo en Usuarios → la Edge Function `invite-user` envía el correo (invitación) → el invitado define su contraseña en `auth-confirm` → entra a la app.
- En el login, si el correo no es admin ni está en `invited_users`, se cierra la sesión y se muestra "Tu cuenta no está autorizada".
- Submit buttons deshabilitados durante operaciones.
- Las operaciones de stock deben ser atómicas (evitar race conditions con doble tap).
