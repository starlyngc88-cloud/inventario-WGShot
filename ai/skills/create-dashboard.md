# Create Dashboard Skill

Para crear el dashboard de WGShot:

- Header con título del mes + botón principal "Nuevo" (registrar venta / compra / ajuste)
- **KPI row (4):** Ventas, Ganancia, Margen %, Valor del inventario (fmtCOP, es-CO)
- **Por agotarse:** productos con stock_qty <= reorder_point, ordenados por urgencia (crítico ≤ reorder_point/2 en rojo, bajo en ámbar), con acción "Registrar entrada"
- **Ranking de rotación:** top vendidos últimos 30 días con barras de progreso
- **Sugerencias de compra:** Pedir más (verde), Pedir menos (ámbar), No pedir (rojo) — según reglas de ai/business-rules.md
- **Meses buenos/malos:** barras por mes vs promedio (verde/rojo)
- **Temporadas:** alerta ámbar destacada cuando se acerca un mes pico (detección + marcado manual)
- Cargar con Promise.all([getDashboardData, getRotationData, getMonthlySales, getSeasonAlerts])
- Fórmulas en ai/business-rules.md (venta_diaria, días_de_stock, recomendación)
