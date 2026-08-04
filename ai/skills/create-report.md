# Create Report Skill

Para crear reportes en WGShot:

- **Reporte de inventario valorizado:** lista de productos con stock_qty × cost_price, total por categoría y total general
- **Reporte de ventas por período:** ventas, costo, ganancia, margen, botellas vendidas (filtro por rango de fechas)
- **Reporte de movimientos:** historial por tipo (purchase/sale/adjustment/return_sale/return_purchase)
- Calcular en api.ts con datos crudos de Supabase (sin SQL complejo si se puede en JS)
- Fórmulas en ai/business-rules.md
- Formato COP con fmtCOP
