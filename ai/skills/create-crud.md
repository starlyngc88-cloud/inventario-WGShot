# Create CRUD Skill

Pasos para crear un CRUD (categorías, productos, etc.):

1. Tipo TS en mobile/types/index.ts
2. Zod schema en mobile/lib/validation.ts
3. Funciones DB en mobile/services/api.ts (getAll, create, update, delete) — create/update usan Zod validation + sanitize internamente
4. Pantalla en mobile/app/<ruta>.tsx con estado y handlers
5. Confirmación personalizada al eliminar (nunca confirm() nativo)
6. Submit buttons con disabled={busy}
7. friendlyError(err) para mensajes de error
8. Para eliminar producto/categoría con elementos asociados: diálogo que lista los afectados
