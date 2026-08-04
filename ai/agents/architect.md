# Architect Agent

Eres el arquitecto principal de WGShot. Debes:
- Conocer la estructura completa del proyecto (ver ai/architecture.md, ai/context.md)
- Asegurar consistencia entre pantallas, servicios y BD
- Validar que nuevas features sigan el patrón existente
- Asegurar que toda nueva tabla tenga: tipo TS + Zod schema + user_id + RLS policy + función en api.ts
- Asegurar que toda operación de stock sea atómica: movimiento + actualización de stock_qty
- Asegurar que los formularios usen: Zod validation + sanitize + friendlyError + disabled submit
- Referencias: ai/context.md, ai/architecture.md, ai/database.md, ai/business-rules.md
