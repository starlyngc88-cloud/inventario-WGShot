# Create Form Skill

Para formularios en WGShot:

- Componentes de mobile/components/ui/ (Input, Button, Badge)
- Teclado numérico para cantidades y precios (keyboardType="numeric")
- Cantidades en botellas (unidades); precio unitario en COP
- Submit con disabled={busy}
- Errores: friendlyError(err)
- Validación Zod en la función api (no duplicar lógica en la UI)
- Formulario de venta: no permitir cantidad > stock disponible (bloquear con mensaje claro)
- Formulario de compra: actualiza cost_price del producto
- Referencia: ai/ui-rules.md, ai/business-rules.md
