# Base de datos - Supabase (PostgreSQL)

Las tablas de datos tienen RLS habilitado con política `FOR ALL USING (company_id = public.current_company_id())`: **solo los miembros pueden leer y editar los mismos datos** (modelo compartido entre miembros). Un miembro es un administrador (`wilson.019@hotmail.com`, `starlyn.gonzalez@gmail.com`) o un usuario invitado con fila en `invited_users` con estado `pending`/`accepted`. Se conserva la columna `user_id` (con default `auth.uid()`) por compatibilidad, pero no aísla datos.

Funciones de acceso (en `ai/sql-schema.sql`):

- `public.is_admin()` — `security definer`. True si el JWT del request (`auth.jwt() ->> 'email'`) está en la lista de administradores. Debe coincidir con `mobile/lib/access.ts` (`ADMIN_EMAILS`).
- `public.is_member()` — `security definer`. `is_admin() OR` existe fila en `invited_users` con el email del JWT y estado `pending`/`accepted`.

## Modelo multiempresa (actual)

Cada fila de datos pertenece a una empresa (`company_id`). El acceso se resuelve por empresa, no por usuario. Reglas:

- **Root:** `starlyn.gonzalez@gmail.com` (platform admin). Ve y administra todas las empresas y puede cambiar la empresa activa (`user_settings.active_company_id`).
- **Usuarios normales:** pertenecen a una sola empresa (`company_members`, unique `user_id`). No ven el selector de empresa ni datos de otras empresas.
- **Empresa heredada:** `licores wgshot` con UUID fijo `00000000-0000-0000-0000-000000000001`; todo el backfill apunta ahí.

### companies
| Columna | Tipo | Notas |
|---------|------|-------|
| id | uuid PK | default gen_random_uuid() |
| name | text | NOT NULL |
| active | boolean | default true |
| created_at | timestamptz | default now() |

### company_members
| Columna | Tipo | Notas |
|---------|------|-------|
| id | uuid PK | |
| company_id | uuid FK companies | NOT NULL |
| user_id | uuid FK auth.users | NOT NULL, UNIQUE (un usuario = una empresa) |
| email | text | NOT NULL |
| role | text | `owner` \| `admin` \| `member` |
| status | text | `active` \| `suspended` |
| created_at | timestamptz | default now() |

### user_settings
| Columna | Tipo | Notas |
|---------|------|-------|
| user_id | uuid PK FK auth.users | |
| active_company_id | uuid FK companies | empresa activa del root |
| created_at | timestamptz | |
| updated_at | timestamptz | |

### Funciones de acceso
- `is_platform_admin()` — true si el email del JWT es el root.
- `current_company_id()` — empresa activa: `user_settings.active_company_id` para el root; su membresía activa para usuarios normales.
- `is_company_admin(company_id)` — root o miembro `owner`/`admin` activo de esa empresa.
- `is_member()` — `current_company_id() is not null`.
- `set_active_company(uuid)` — solo root; actualiza `user_settings`.
- `bootstrap_session()` — devuelve empresa/rol al iniciar sesión y crea membresía desde `invited_users` si aplica.
- `create_company(name)` — solo root; crea empresa + membresía owner.
- `revoke_company_member(user_id)` — suspende membresía y rechaza invitación; no permite revocar al root.

> Todas las tablas de datos (`categories`, `products`, `clients`, `stock_movements`, `loans`, `loan_payments`) tienen `company_id` y RLS por `company_id = current_company_id()`. Las FKs de producto/cliente/préstamo son compuestas `(id, company_id)` para impedir referencias cruzadas entre empresas.

## Tablas

### categories
| Columna | Tipo | Notas |
|---------|------|-------|
| id | uuid PK | default gen_random_uuid() |
| name | text | NOT NULL |
| emoji | text | opcional (icono en la UI) |
| user_id | uuid FK → auth.users | DEFAULT auth.uid() |
| created_at | timestamptz | default now() |

### products
| Columna | Tipo | Notas |
|---------|------|-------|
| id | uuid PK | |
| name | text | NOT NULL (ej: "Aguardiente Antioqueño Azul") |
| brand | text | opcional (marca) |
| category_id | uuid FK → categories | nullable |
| presentation_ml | integer | NOT NULL (750, 1000, 1750...) — solo informativo |
| cost_price | numeric | NOT NULL — costo por botella (COP) |
| sale_price | numeric | NOT NULL — precio de venta por botella (COP) |
| stock_qty | integer | NOT NULL default 0 — botellas actuales (denormalizado) |
| reorder_point | integer | NOT NULL default 3 — stock mínimo que dispara alerta |
| reorder_qty | integer | NOT NULL default 6 — cantidad sugerida a pedir |
| active | boolean | default true (baja lógica) |
| user_id | uuid FK → auth.users | DEFAULT auth.uid() |
| created_at | timestamptz | |

### stock_movements
| Columna | Tipo | Notas |
|---------|------|-------|
| id | uuid PK | |
| product_id | uuid FK → products | NOT NULL |
| type | text | NOT NULL: `purchase` \| `sale` \| `adjustment` \| `return_sale` \| `return_purchase` |
| quantity | integer | NOT NULL. Positivo siempre, EXCEPTO `adjustment` que usa signo (ver reglas) |
| unit_price | numeric | precio unitario en COP (costo en compras, venta en ventas) |
| movement_date | date | NOT NULL default now() — fecha del negocio |
| reference_id | uuid | opcional: agrupa una compra/venta de varios productos en una operación; en devoluciones enlaza la venta/compra original |
| returned_quantity | integer | NOT NULL default 0. Acumulado devuelto de una venta; no puede superar `quantity` |
| client_id | uuid FK → clients | nullable. Se asocia en ventas (`sale`) y devoluciones de venta (`return_sale`) |
| notes | text | opcional |
| user_id | uuid FK → auth.users | DEFAULT auth.uid() |
| created_at | timestamptz | |

### clients
| Columna | Tipo | Notas |
|---------|------|-------|
| id | uuid PK | |
| name | text | NOT NULL (ej: "Carlos Restrepo") |
| phone | text | opcional |
| email | text | opcional |
| notes | text | opcional (notas / preferencias) |
| user_id | uuid FK → auth.users | DEFAULT auth.uid() |
| created_at | timestamptz | |

### loans
| Columna | Tipo | Notas |
|---------|------|-------|
| id | uuid PK | |
| client_id | uuid FK → clients | NOT NULL. `on delete restrict`: no se puede borrar un cliente con préstamos |
| amount | numeric | NOT NULL, > 0 — monto prestado (COP) |
| interest_rate | numeric | default 0 — interés % del préstamo (0 = sin interés) |
| status | text | NOT NULL default `active`: `active` \| `paid` |
| loan_date | date | NOT NULL default now() — fecha del préstamo |
| due_date | date | opcional — fecha de la última cuota (se calcula desde `loan_date` + plan) |
| payment_frequency | text | default `monthly`: `weekly` \| `biweekly` \| `monthly` — frecuencia de pago |
| installment_count | integer | default 1, >= 1 — número de cuotas del plan |
| notes | text | opcional |
| user_id | uuid FK → auth.users | DEFAULT auth.uid() |
| created_at | timestamptz | |

### loan_payments
| Columna | Tipo | Notas |
|---------|------|-------|
| id | uuid PK | |
| loan_id | uuid FK → loans | NOT NULL. `on delete cascade`: al borrar un préstamo se borran sus abonos |
| amount | numeric | NOT NULL, > 0 — valor del abono (COP) |
| payment_date | date | NOT NULL default now() |
| notes | text | opcional |
| user_id | uuid FK → auth.users | DEFAULT auth.uid() |
| created_at | timestamptz | |

> **Cálculo de saldo:** `interest_rate` es la tasa por período de pago. Cada período el interés = capital pendiente × `interest_rate/100` (no capitaliza). Los abonos se aplican primero a interés pendiente y luego a capital. Saldo pendiente = capital pendiente + interés acumulado pendiente. Cuando ambos llegan a 0, el préstamo pasa automáticamente a `paid`. El capital original (`amount`) y los abonos guardados no se modifican; el desglose se calcula en la app desde `loan_date`, `payment_frequency`, `installment_count`, `amount`, `interest_rate` y `loan_payments`.

> **Plan de pagos:** las fechas de cuota se calculan en la app desde `loan_date` sumando la `payment_frequency`. La cuota de capital es fija (`amount / installment_count`) y el interés de cada cuota se calcula sobre el capital pendiente. Pagar solo intereses no reduce el capital. `due_date` guarda la fecha de la última cuota. Estados: pagada, parcial (interés al día y capital pendiente), próxima, pendiente, vencida (interés pendiente con fecha pasada).

### invited_users (whitelist de acceso)
| Columna | Tipo | Notas |
|---------|------|-------|
| id | uuid PK | |
| email | text | NOT NULL, UNIQUE — correo invitado |
| status | text | default `pending`: `pending` \| `accepted` \| `rejected` |
| token | text | token de invitación (generado en la Edge Function) |
| invited_by | uuid FK → auth.users | nullable, quien invitó |
| created_at | timestamptz | default now() |
| company_id | uuid FK companies | empresa a la que se invita |
| role | text | `owner` \| `admin` \| `member` |
| accepted_at | timestamptz | nullable, cuándo aceptó |

Políticas RLS de `invited_users`:

- `invited_users_admin_all` — `FOR ALL USING (is_admin())`: los administradores gestionan la lista.
- `invited_users_self_read` — `FOR SELECT USING (email = auth.jwt() ->> 'email')`: cada usuario ve su propia fila.
- `invited_users_self_accept` — `FOR UPDATE USING (email = auth.jwt() ->> 'email' AND status = 'pending') WITH CHECK (email = auth.jwt() ->> 'email' AND status = 'accepted')`: el invitado se auto-marca `accepted` en su primer login.

> La invitación por correo se envía con la Edge Function `invite-user` (llama a `auth.admin.inviteUserByEmail`). El enlace lleva al usuario a la pantalla `auth-confirm` de la app para definir su contraseña.

### Reglas de signo (aplicadas en `mobile/services/api.ts`)
| type | Efecto en stock | unit_price |
|------|-----------------|------------|
| `purchase` | +quantity | costo unitario |
| `sale` | −quantity | precio venta unitario |
| `return_sale` | +quantity | precio venta unitario |
| `return_purchase` | −quantity | costo unitario |
| `adjustment` | +quantity si >0, −quantity si <0 | 0 (o costo si se quiere) |

> `adjustment` usa `quantity` con signo: positivo = faltaba stock y se agrega, negativo = sobraba y se retira. Es el único tipo con signo.

## SQL

- `ai/sql-schema.sql` — esquema base completo (tablas + RLS + índices).
- Migraciones futuras en `sql/` (crear una por cambio de esquema).

## Seguridad en código

- **Zod validation:** `mobile/lib/validation.ts` — schemas para cada entidad.
- **Sanitization:** `mobile/lib/sanitize.ts` — XSS sanitization en inputs de texto.
- **Friendly errors:** `mobile/lib/errors.ts` — `friendlyError()` oculta detalles técnicos.
- **Submit buttons:** `disabled={busy}` en todos los formularios.
- **Stock atómico:** las operaciones que tocan `stock_qty` + insertan movimiento deben hacerse en una sola RPC (función `api.ts`) para evitar desincronización.
- **Acceso por whitelist:** el login (`lib/auth.tsx`) valida que el usuario sea admin o esté en `invited_users`; si no, cierra sesión con error. El registro público no existe en la UI (solo se entra por invitación).
- **Préstamos (`loans`):** incluye `interest_mode` (`anticipado` | `vencido`, default `anticipado`). Anticipado causa interés al inicio de cada período (el primero en `loan_date`); vencido al cumplirse la fecha de cuota. Ver `ai/business-rules.md`.
