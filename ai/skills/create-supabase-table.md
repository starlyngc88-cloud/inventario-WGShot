# Create Supabase Table Skill

Para crear una tabla nueva en Supabase:

1. SQL en ai/sql-schema.sql: tabla con user_id UUID DEFAULT auth.uid() REFERENCES auth.users(id) + RLS
2. Política RLS (modelo COMPARTIDO entre miembros): `create policy "<tabla>_all" ... for all using (public.is_member()) with check (public.is_member())` — solo administradores e invitados acceden a los mismos datos
3. Índices para columnas filtradas frecuentemente
4. Tipo TS en mobile/types/index.ts
5. Zod schema en mobile/lib/validation.ts
6. Funciones en mobile/services/api.ts (getAll, create, update, delete)
7. Actualizar ai/database.md con la documentación de la tabla
8. Verificar con npm run typecheck

Toda tabla debe cumplir el checklist del Architect Agent (tipo TS + Zod + user_id + RLS + función api). Nota: las políticas RLS usan `public.is_member()` (whitelist): solo administradores (wilson/starlyn) o invitados con fila `pending`/`accepted` en `invited_users` comparten los datos. No usar `auth.role() = 'authenticated'` (permitiría a cualquier usuario registrado).
