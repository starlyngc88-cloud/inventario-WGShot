-- WGShot - Esquema multiempresa (Supabase / PostgreSQL)
-- Idempotente. Empresa heredada: "licores wgshot" con UUID fijo.
-- Root: starlyn.gonzalez@gmail.com. Los demas usuarios pertenecen a una sola empresa.

-- ============================================================
-- EMPRESAS
-- ============================================================
create table if not exists public.companies (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

insert into public.companies (id, name, active)
values ('00000000-0000-0000-0000-000000000001', 'licores wgshot', true)
on conflict (id) do nothing;

-- ============================================================
-- MIEMBROS DE EMPRESA
-- ============================================================
create table if not exists public.company_members (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete restrict,
  user_id uuid not null references auth.users(id) on delete cascade,
  email text not null,
  role text not null default 'member',
  status text not null default 'active',
  temp_password text,
  created_at timestamptz not null default now()
);

alter table public.company_members add column if not exists email text;
alter table public.company_members add column if not exists role text not null default 'member';
alter table public.company_members add column if not exists status text not null default 'active';
alter table public.company_members add column if not exists temp_password text;

alter table public.company_members drop constraint if exists company_members_role_check;
alter table public.company_members add constraint company_members_role_check
  check (role in ('owner', 'admin', 'member'));

alter table public.company_members drop constraint if exists company_members_status_check;
alter table public.company_members add constraint company_members_status_check
  check (status in ('active', 'suspended'));

alter table public.company_members drop constraint if exists company_members_user_id_key;
alter table public.company_members add constraint company_members_user_id_key unique (user_id);

alter table public.company_members drop constraint if exists company_members_company_id_user_id_key;
alter table public.company_members add constraint company_members_company_id_user_id_key
  unique (company_id, user_id);

create index if not exists idx_company_members_company on public.company_members(company_id);
create index if not exists idx_company_members_user on public.company_members(user_id);

-- ============================================================
-- PREFERENCIAS (empresa activa del root)
-- ============================================================
create table if not exists public.user_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  active_company_id uuid references public.companies(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_user_settings_company on public.user_settings(active_company_id);

-- ============================================================
-- WHITELIST / INVITACIONES (con empresa)
-- ============================================================
create table if not exists public.invited_users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'rejected')),
  token text,
  invited_by uuid references auth.users(id) on delete set null,
  company_id uuid,
  role text not null default 'member',
  temp_password text,
  created_at timestamptz not null default now(),
  accepted_at timestamptz
);

alter table public.invited_users add column if not exists company_id uuid;
alter table public.invited_users add column if not exists role text not null default 'member';
alter table public.invited_users add column if not exists temp_password text;

alter table public.invited_users drop constraint if exists invited_users_role_check;
alter table public.invited_users add constraint invited_users_role_check
  check (role in ('owner', 'admin', 'member'));

create index if not exists idx_invited_users_company on public.invited_users(company_id);

-- ============================================================
-- FUNCIONES DE ACCESO
-- ============================================================
create or replace function public.is_platform_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select lower(coalesce(auth.jwt() ->> 'email', '')) = 'starlyn.gonzalez@gmail.com';
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_platform_admin();
$$;

create or replace function public.current_company_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select case
    when public.is_platform_admin() then coalesce(
      (
        select us.active_company_id
        from public.user_settings us
        join public.companies c on c.id = us.active_company_id and c.active
        where us.user_id = auth.uid()
        limit 1
      ),
      (
        select cm.company_id
        from public.company_members cm
        join public.companies c on c.id = cm.company_id and c.active
        where cm.user_id = auth.uid() and cm.status = 'active'
        limit 1
      )
    )
    else (
      select cm.company_id
      from public.company_members cm
      join public.companies c on c.id = cm.company_id and c.active
      where cm.user_id = auth.uid() and cm.status = 'active'
      limit 1
    )
  end;
$$;

create or replace function public.is_company_admin(target_company_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_platform_admin()
    or exists (
      select 1
      from public.company_members cm
      where cm.user_id = auth.uid()
        and cm.company_id = target_company_id
        and cm.status = 'active'
        and cm.role in ('owner', 'admin')
    );
$$;

create or replace function public.is_member()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.current_company_id() is not null;
$$;

create or replace function public.set_active_company(target_company_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_platform_admin() then
    raise exception 'Solo el administrador principal puede cambiar de empresa';
  end if;
  if not exists (
    select 1 from public.companies where id = target_company_id and active
  ) then
    raise exception 'Empresa no encontrada o inactiva';
  end if;
  insert into public.user_settings (user_id, active_company_id)
  values (auth.uid(), target_company_id)
  on conflict (user_id) do update
    set active_company_id = excluded.active_company_id,
        updated_at = now();
end;
$$;

create or replace function public.bootstrap_session()
returns table (
  company_id uuid,
  company_name text,
  role text,
  is_platform_admin boolean
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_email text := lower(coalesce(auth.jwt() ->> 'email', ''));
  v_company uuid;
  v_role text;
  v_is_platform boolean := public.is_platform_admin();
begin
  if v_uid is null then
    return;
  end if;

  if v_is_platform then
    insert into public.company_members (company_id, user_id, email, role, status)
    values ('00000000-0000-0000-0000-000000000001', v_uid, v_email, 'owner', 'active')
    on conflict (user_id) do nothing;

    select us.active_company_id into v_company
    from public.user_settings us
    join public.companies c on c.id = us.active_company_id and c.active
    where us.user_id = v_uid
    limit 1;

    if v_company is null then
      v_company := '00000000-0000-0000-0000-000000000001';
      insert into public.user_settings (user_id, active_company_id)
      values (v_uid, v_company)
      on conflict (user_id) do update
        set active_company_id = excluded.active_company_id,
            updated_at = now();
    end if;

    select cm.role into v_role
    from public.company_members cm
    where cm.user_id = v_uid
      and cm.company_id = v_company
      and cm.status = 'active'
    limit 1;

    return query
      select c.id, c.name, coalesce(v_role, 'owner'), true
      from public.companies c
      where c.id = v_company and c.active;
    return;
  end if;

  select cm.company_id, cm.role into v_company, v_role
  from public.company_members cm
  join public.companies c on c.id = cm.company_id and c.active
  where cm.user_id = v_uid and cm.status = 'active'
  limit 1;

  if v_company is not null then
    return query
      select c.id, c.name, v_role, false
      from public.companies c
      where c.id = v_company;
    return;
  end if;

  select iu.company_id, iu.role into v_company, v_role
  from public.invited_users iu
  join public.companies c on c.id = iu.company_id and c.active
  where lower(iu.email) = v_email
    and iu.status in ('pending', 'accepted')
  limit 1;

  if v_company is not null then
    insert into public.company_members (company_id, user_id, email, role, status)
    values (v_company, v_uid, v_email, coalesce(v_role, 'member'), 'active')
    on conflict (user_id) do update
      set company_id = excluded.company_id,
          email = excluded.email,
          role = excluded.role,
          status = 'active';

    update public.invited_users
      set status = 'accepted',
          accepted_at = coalesce(accepted_at, now())
      where lower(invited_users.email) = v_email and invited_users.company_id = v_company;

    return query
      select c.id, c.name, coalesce(v_role, 'member'), false
      from public.companies c
      where c.id = v_company;
    return;
  end if;
end;
$$;

create or replace function public.revoke_company_member(target_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_company uuid;
  v_email text;
begin
  select company_id, email into v_company, v_email
  from public.company_members
  where user_id = target_user_id
  limit 1;

  if v_company is null then
    raise exception 'Miembro no encontrado';
  end if;
  if not (public.is_platform_admin() or public.is_company_admin(v_company)) then
    raise exception 'No autorizado';
  end if;
  if lower(v_email) = 'starlyn.gonzalez@gmail.com' then
    raise exception 'No se puede revocar al administrador principal';
  end if;

  update public.company_members
    set status = 'suspended'
    where user_id = target_user_id;

  update public.invited_users
    set status = 'rejected'
    where lower(email) = lower(v_email) and company_id = v_company;
end;
$$;

create or replace function public.create_company(company_name text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_email text := lower(coalesce(auth.jwt() ->> 'email', ''));
  v_company uuid;
begin
  if v_uid is null then
    raise exception 'No autenticado';
  end if;
  if not public.is_platform_admin() then
    raise exception 'Solo el administrador principal puede crear empresas';
  end if;
  if company_name is null or length(trim(company_name)) = 0 then
    raise exception 'El nombre es obligatorio';
  end if;

  insert into public.companies (name)
  values (trim(company_name))
  returning id into v_company;

  insert into public.company_members (company_id, user_id, email, role, status)
  values (v_company, v_uid, v_email, 'owner', 'active')
  on conflict (user_id) do nothing;

  return v_company;
end;
$$;

-- ============================================================
-- CATEGORIAS
-- ============================================================
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  emoji text,
  company_id uuid not null default public.current_company_id(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.categories add column if not exists company_id uuid;
update public.categories set company_id = '00000000-0000-0000-0000-000000000001' where company_id is null;
alter table public.categories alter column company_id set default public.current_company_id();
alter table public.categories alter column company_id set not null;
alter table public.categories drop constraint if exists categories_company_fkey;
alter table public.categories add constraint categories_company_fkey
  foreign key (company_id) references public.companies(id) on delete restrict;
create index if not exists idx_categories_company on public.categories(company_id);

-- ============================================================
-- PRODUCTOS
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
  company_id uuid not null default public.current_company_id(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.products add column if not exists company_id uuid;
update public.products set company_id = '00000000-0000-0000-0000-000000000001' where company_id is null;
alter table public.products alter column company_id set default public.current_company_id();
alter table public.products alter column company_id set not null;
alter table public.products drop constraint if exists products_company_fkey;
alter table public.products add constraint products_company_fkey
  foreign key (company_id) references public.companies(id) on delete restrict;
create index if not exists idx_products_category on public.products(category_id);
create index if not exists idx_products_company on public.products(company_id);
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
  company_id uuid not null default public.current_company_id(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.clients add column if not exists company_id uuid;
update public.clients set company_id = '00000000-0000-0000-0000-000000000001' where company_id is null;
alter table public.clients alter column company_id set default public.current_company_id();
alter table public.clients alter column company_id set not null;
alter table public.clients drop constraint if exists clients_company_fkey;
alter table public.clients add constraint clients_company_fkey
  foreign key (company_id) references public.companies(id) on delete restrict;
create index if not exists idx_clients_company on public.clients(company_id);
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
  company_id uuid not null default public.current_company_id(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.stock_movements add column if not exists client_id uuid references public.clients(id) on delete set null;
alter table public.stock_movements add column if not exists company_id uuid;
alter table public.stock_movements add column if not exists returned_quantity integer not null default 0;
update public.stock_movements set company_id = '00000000-0000-0000-0000-000000000001' where company_id is null;
alter table public.stock_movements alter column company_id set default public.current_company_id();
alter table public.stock_movements alter column company_id set not null;
alter table public.stock_movements drop constraint if exists stock_movements_company_fkey;
alter table public.stock_movements add constraint stock_movements_company_fkey
  foreign key (company_id) references public.companies(id) on delete restrict;
create index if not exists idx_movements_product on public.stock_movements(product_id);
create index if not exists idx_movements_date on public.stock_movements(movement_date);
create index if not exists idx_movements_type on public.stock_movements(type);
create index if not exists idx_movements_client on public.stock_movements(client_id);
create index if not exists idx_movements_company on public.stock_movements(company_id);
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
  payment_frequency text not null default 'monthly' check (payment_frequency in ('weekly', 'biweekly', 'monthly')),
  installment_count integer not null default 1 check (installment_count >= 1),
  interest_mode text not null default 'anticipado' check (interest_mode in ('vencido', 'anticipado')),
  notes text,
  company_id uuid not null default public.current_company_id(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.loans add column if not exists payment_frequency text not null default 'monthly';
alter table public.loans add column if not exists installment_count integer not null default 1;
alter table public.loans add column if not exists interest_mode text not null default 'anticipado';
do $$ begin
  alter table public.loans add constraint loans_interest_mode_check check (interest_mode in ('vencido', 'anticipado'));
exception when duplicate_object then null; end $$;
alter table public.loans add column if not exists company_id uuid;
update public.loans set company_id = '00000000-0000-0000-0000-000000000001' where company_id is null;
alter table public.loans alter column company_id set default public.current_company_id();
alter table public.loans alter column company_id set not null;
alter table public.loans drop constraint if exists loans_company_fkey;
alter table public.loans add constraint loans_company_fkey
  foreign key (company_id) references public.companies(id) on delete restrict;
create index if not exists idx_loans_client on public.loans(client_id);
create index if not exists idx_loans_company on public.loans(company_id);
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
  company_id uuid not null default public.current_company_id(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.loan_payments add column if not exists company_id uuid;
update public.loan_payments set company_id = '00000000-0000-0000-0000-000000000001' where company_id is null;
alter table public.loan_payments alter column company_id set default public.current_company_id();
alter table public.loan_payments alter column company_id set not null;
alter table public.loan_payments drop constraint if exists loan_payments_company_fkey;
alter table public.loan_payments add constraint loan_payments_company_fkey
  foreign key (company_id) references public.companies(id) on delete restrict;
create index if not exists idx_loan_payments_loan on public.loan_payments(loan_id);
create index if not exists idx_loan_payments_company on public.loan_payments(company_id);
create index if not exists idx_loan_payments_user on public.loan_payments(user_id);

-- ============================================================
-- INVITACIONES: BACKFILL DE EMPRESA
-- ============================================================
update public.invited_users
  set company_id = '00000000-0000-0000-0000-000000000001'
  where company_id is null;

alter table public.invited_users alter column company_id set default public.current_company_id();
alter table public.invited_users alter column company_id set not null;
alter table public.invited_users drop constraint if exists invited_users_company_fkey;
alter table public.invited_users add constraint invited_users_company_fkey
  foreign key (company_id) references public.companies(id) on delete restrict;

-- ============================================================
-- MIGRACION DE USUARIOS EXISTENTES A "licores wgshot"
-- ============================================================
insert into public.company_members (company_id, user_id, email, role, status)
select
  '00000000-0000-0000-0000-000000000001',
  u.id,
  lower(u.email),
  case
    when lower(u.email) = 'starlyn.gonzalez@gmail.com' then 'owner'
    else 'member'
  end,
  'active'
from auth.users u
where lower(u.email) in ('starlyn.gonzalez@gmail.com', 'wilson.019@hotmail.com')
on conflict (user_id) do nothing;

insert into public.company_members (company_id, user_id, email, role, status)
select
  '00000000-0000-0000-0000-000000000001',
  u.id,
  lower(u.email),
  'member',
  'active'
from auth.users u
where exists (select 1 from public.categories x where x.user_id = u.id)
   or exists (select 1 from public.products x where x.user_id = u.id)
   or exists (select 1 from public.clients x where x.user_id = u.id)
   or exists (select 1 from public.stock_movements x where x.user_id = u.id)
   or exists (select 1 from public.loans x where x.user_id = u.id)
   or exists (select 1 from public.loan_payments x where x.user_id = u.id)
on conflict (user_id) do nothing;

insert into public.company_members (company_id, user_id, email, role, status)
select
  iu.company_id,
  u.id,
  lower(u.email),
  iu.role,
  'active'
from public.invited_users iu
join auth.users u on lower(u.email) = lower(iu.email)
where iu.status in ('pending', 'accepted')
on conflict (user_id) do nothing;

insert into public.user_settings (user_id, active_company_id)
select u.id, '00000000-0000-0000-0000-000000000001'
from auth.users u
where lower(u.email) = 'starlyn.gonzalez@gmail.com'
on conflict (user_id) do nothing;

-- ============================================================
-- INTEGRIDAD ENTRE EMPRESAS
-- ============================================================
alter table public.categories drop constraint if exists categories_id_company_key;
alter table public.categories add constraint categories_id_company_key unique (id, company_id);

alter table public.products drop constraint if exists products_id_company_key;
alter table public.products add constraint products_id_company_key unique (id, company_id);

alter table public.clients drop constraint if exists clients_id_company_key;
alter table public.clients add constraint clients_id_company_key unique (id, company_id);

alter table public.loans drop constraint if exists loans_id_company_key;
alter table public.loans add constraint loans_id_company_key unique (id, company_id);

alter table public.products drop constraint if exists products_category_company_fkey;
alter table public.products add constraint products_category_company_fkey
  foreign key (category_id, company_id) references public.categories(id, company_id);

alter table public.stock_movements drop constraint if exists stock_movements_product_company_fkey;
alter table public.stock_movements add constraint stock_movements_product_company_fkey
  foreign key (product_id, company_id) references public.products(id, company_id) on delete cascade;

alter table public.stock_movements drop constraint if exists stock_movements_client_company_fkey;
alter table public.stock_movements add constraint stock_movements_client_company_fkey
  foreign key (client_id, company_id) references public.clients(id, company_id);

alter table public.loans drop constraint if exists loans_client_company_fkey;
alter table public.loans add constraint loans_client_company_fkey
  foreign key (client_id, company_id) references public.clients(id, company_id) on delete restrict;

alter table public.loan_payments drop constraint if exists loan_payments_loan_company_fkey;
alter table public.loan_payments add constraint loan_payments_loan_company_fkey
  foreign key (loan_id, company_id) references public.loans(id, company_id) on delete cascade;

-- ============================================================
-- VERIFICACION DE BACKFILL
-- ============================================================
do $$
declare
  v_nulls integer;
begin
  select count(*) into v_nulls from (
    select 1 from public.categories where company_id is null
    union all select 1 from public.products where company_id is null
    union all select 1 from public.clients where company_id is null
    union all select 1 from public.stock_movements where company_id is null
    union all select 1 from public.loans where company_id is null
    union all select 1 from public.loan_payments where company_id is null
    union all select 1 from public.invited_users where company_id is null
  ) pending;
  if v_nulls > 0 then
    raise exception 'Backfill incompleto: % filas sin company_id', v_nulls;
  end if;
end;
$$;

-- ============================================================
-- RLS
-- ============================================================
alter table public.companies enable row level security;
alter table public.company_members enable row level security;
alter table public.user_settings enable row level security;
alter table public.invited_users enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.clients enable row level security;
alter table public.stock_movements enable row level security;
alter table public.loans enable row level security;
alter table public.loan_payments enable row level security;

drop policy if exists "companies_select" on public.companies;
create policy "companies_select" on public.companies
  for select to authenticated
  using (public.is_platform_admin() or id = public.current_company_id());

drop policy if exists "companies_insert" on public.companies;
create policy "companies_insert" on public.companies
  for insert to authenticated
  with check (public.is_platform_admin());

drop policy if exists "companies_update" on public.companies;
create policy "companies_update" on public.companies
  for update to authenticated
  using (public.is_platform_admin() or public.is_company_admin(id))
  with check (public.is_platform_admin() or public.is_company_admin(id));

drop policy if exists "company_members_select" on public.company_members;
create policy "company_members_select" on public.company_members
  for select to authenticated
  using (
    public.is_platform_admin()
    or user_id = auth.uid()
    or (company_id = public.current_company_id() and public.is_company_admin(company_id))
  );

drop policy if exists "user_settings_select" on public.user_settings;
create policy "user_settings_select" on public.user_settings
  for select to authenticated
  using (user_id = auth.uid() or public.is_platform_admin());

drop policy if exists "user_settings_admin_all" on public.user_settings;
create policy "user_settings_admin_all" on public.user_settings
  for all to authenticated
  using (public.is_platform_admin())
  with check (public.is_platform_admin());

drop policy if exists "invited_users_admin_all" on public.invited_users;
drop policy if exists "invited_users_self_read" on public.invited_users;
drop policy if exists "invited_users_self_accept" on public.invited_users;
drop policy if exists "invited_users_select" on public.invited_users;
drop policy if exists "invited_users_manage" on public.invited_users;

create policy "invited_users_select" on public.invited_users
  for select to authenticated
  using (
    public.is_platform_admin()
    or company_id = public.current_company_id()
    or lower(email) = lower(auth.jwt() ->> 'email')
  );

create policy "invited_users_manage" on public.invited_users
  for all to authenticated
  using (public.is_platform_admin() or public.is_company_admin(company_id))
  with check (public.is_platform_admin() or public.is_company_admin(company_id));

drop policy if exists "categories_all" on public.categories;
drop policy if exists "categories_company_all" on public.categories;
create policy "categories_company_all" on public.categories
  for all to authenticated
  using (company_id = public.current_company_id())
  with check (company_id = public.current_company_id());

drop policy if exists "products_all" on public.products;
drop policy if exists "products_company_all" on public.products;
create policy "products_company_all" on public.products
  for all to authenticated
  using (company_id = public.current_company_id())
  with check (company_id = public.current_company_id());

drop policy if exists "clients_all" on public.clients;
drop policy if exists "clients_company_all" on public.clients;
create policy "clients_company_all" on public.clients
  for all to authenticated
  using (company_id = public.current_company_id())
  with check (company_id = public.current_company_id());

drop policy if exists "stock_movements_all" on public.stock_movements;
drop policy if exists "stock_movements_company_all" on public.stock_movements;
create policy "stock_movements_company_all" on public.stock_movements
  for all to authenticated
  using (company_id = public.current_company_id())
  with check (company_id = public.current_company_id());

drop policy if exists "loans_all" on public.loans;
drop policy if exists "loans_company_all" on public.loans;
create policy "loans_company_all" on public.loans
  for all to authenticated
  using (company_id = public.current_company_id())
  with check (company_id = public.current_company_id());

drop policy if exists "loan_payments_all" on public.loan_payments;
drop policy if exists "loan_payments_company_all" on public.loan_payments;
create policy "loan_payments_company_all" on public.loan_payments
  for all to authenticated
  using (company_id = public.current_company_id())
  with check (company_id = public.current_company_id());
