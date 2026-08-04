# Code Review Skill

Checklist antes de aprobar cambios en WGShot:

- [ ] Sin comentarios en el código
- [ ] Zod validation + sanitize en toda operación create/update
- [ ] friendlyError en errores (sin detalles técnicos expuestos)
- [ ] Submit buttons con disabled={busy}
- [ ] Confirmación personalizada al eliminar
- [ ] Operaciones de stock atómicas (movimiento + stock_qty juntos)
- [ ] Sin stock negativo en ventas/devoluciones compra
- [ ] Tipos TS, Zod schemas y funciones coherentes
- [ ] RLS activa en toda tabla
- [ ] Moneda COP con fmtCOP
- [ ] Login respeta behavior="height" y softwareKeyboardLayoutMode
- [ ] npm run typecheck y npx expo lint pasan sin errores
