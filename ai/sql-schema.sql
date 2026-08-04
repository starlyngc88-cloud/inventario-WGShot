-- WGShot - Esquema base (Supabase / PostgreSQL)
-- Ejecutar en el SQL Editor de Supabase. Idempotente: se puede re-ejecutar sin errores.
-- Modelo de datos COMPARTIDO pero con WHITELIST: solo los usuarios invitados (tabla
-- invited_users) o los administradores (wilson.019@hotmail.com, starlyn.gonzalez@gmail.com)
-- ven y editan la misma información. La columna user_id se conserva por compatibilidad.

-- ============================================================
-- TABLA WHITELIST (definida antes que is_member la referencia)
-- ============================================================
create table if not exists public.invited_users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'rejected')),
  token text,
  invited_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  accepted_at timestamptz
);

-- ============================================================
-- FUNCIONES DE ACCESO (definidas antes de las políticas que las usan)
-- ============================================================
-- Quién es administrador. Si cambia el equipo, actualizar esta lista
-- (debe coincidir con mobile/lib/access.ts).
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select auth.jwt() ->> 'email' in ('wilson.019@hotmail.com', 'starlyn.gonzalez@gmail.com');
$$;

-- Miembro = administrador o invitado con estado pending/accepted.
create or replace function public.is_member()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_admin()
      or exists (
        select 1 from public.invited_users iu
        where iu.email = auth.jwt() ->> 'email'
          and iu.status in ('pending', 'accepted')
      );
$$;

-- ============================================================
-- CATEGORIAS
-- ============================================================
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  emoji text,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.categories enable row level security;

drop policy if exists "categories_all" on public.categories;
create policy "categories_all" on public.categories
  for all using (public.is_member()) with check (public.is_member());

-- ============================================================
-- PRODUCTOS (licores)
-- ============================================================
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  brand text,
  category_id uuid references public.categories(id) on delete set null,
  presentation_ml integer not null default 750,
  cost_price numeric not null default 0 check (cost_price >= 0),
  sale_price numeric not null default 0 check (sale_price >= 0),
  stock_qty integer not null default 0,
  reorder_point integer not null default 3,
  reorder_qty integer not null default 6,
  active boolean not null default true,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.products enable row level security;

drop policy if exists "products_all" on public.products;
create policy "products_all" on public.products
  for all using (public.is_member()) with check (public.is_member());

create index if not exists idx_products_category on public.products(category_id);
create index if not exists idx_products_user on public.products(user_id);

-- ============================================================
-- CLIENTES
-- ============================================================
create table if not exists public.clients (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text,
  email text,
  notes text,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.clients enable row level security;

drop policy if exists "clients_all" on public.clients;
create policy "clients_all" on public.clients
  for all using (public.is_member()) with check (public.is_member());

create index if not exists idx_clients_user on public.clients(user_id);

-- ============================================================
-- MOVIMIENTOS DE STOCK
-- ============================================================
create table if not exists public.stock_movements (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  type text not null check (type in ('purchase', 'sale', 'adjustment', 'return_sale', 'return_purchase')),
  quantity integer not null,
  unit_price numeric not null default 0 check (unit_price >= 0),
  movement_date date not null default current_date,
  reference_id uuid,
  client_id uuid references public.clients(id) on delete set null,
  notes text,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

-- Migración: si stock_movements ya existía (sin client_id), agrega la columna.
alter table public.stock_movements add column if not exists client_id uuid references public.clients(id) on delete set null;

alter table public.stock_movements enable row level security;

drop policy if exists "stock_movements_all" on public.stock_movements;
create policy "stock_movements_all" on public.stock_movements
  for all using (public.is_member()) with check (public.is_member());

create index if not exists idx_movements_product on public.stock_movements(product_id);
create index if not exists idx_movements_date on public.stock_movements(movement_date);
create index if not exists idx_movements_type on public.stock_movements(type);
create index if not exists idx_movements_client on public.stock_movements(client_id);
create index if not exists idx_movements_user on public.stock_movements(user_id);

-- ============================================================
-- PRESTAMOS DE DINERO
-- ============================================================
create table if not exists public.loans (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete restrict,
  amount numeric not null check (amount > 0),
  interest_rate numeric not null default 0 check (interest_rate >= 0),
  status text not null default 'active' check (status in ('active', 'paid')),
  loan_date date not null default current_date,
  due_date date,
  notes text,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.loans enable row level security;

drop policy if exists "loans_all" on public.loans;
create policy "loans_all" on public.loans
  for all using (public.is_member()) with check (public.is_member());

create index if not exists idx_loans_client on public.loans(client_id);
create index if not exists idx_loans_user on public.loans(user_id);

-- ============================================================
-- ABONOS DE PRESTAMO
-- ============================================================
create table if not exists public.loan_payments (
  id uuid primary key default gen_random_uuid(),
  loan_id uuid not null references public.loans(id) on delete cascade,
  amount numeric not null check (amount > 0),
  payment_date date not null default current_date,
  notes text,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.loan_payments enable row level security;

drop policy if exists "loan_payments_all" on public.loan_payments;
create policy "loan_payments_all" on public.loan_payments
  for all using (public.is_member()) with check (public.is_member());

create index if not exists idx_loan_payments_loan on public.loan_payments(loan_id);
create index if not exists idx_loan_payments_user on public.loan_payments(user_id);

-- ============================================================
-- WHITELIST DE ACCESO (invitaciones)
-- ============================================================
-- La tabla se crea al inicio del archivo; aquí solo sus políticas.
alter table public.invited_users enable row level security;

drop policy if exists "invited_users_admin_all" on public.invited_users;
create policy "invited_users_admin_all" on public.invited_users
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "invited_users_self_read" on public.invited_users;
create policy "invited_users_self_read" on public.invited_users
  for select to authenticated
  using (email = auth.jwt() ->> 'email');

drop policy if exists "invited_users_self_accept" on public.invited_users;
create policy "invited_users_self_accept" on public.invited_users
  for update to authenticated
  using (email = auth.jwt() ->> 'email' and status = 'pending')
  with check (email = auth.jwt() ->> 'email' and status = 'accepted');
