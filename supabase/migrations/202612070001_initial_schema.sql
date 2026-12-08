-- Client demo foundation. Run only against the dedicated <slug>-demo project.
-- Monetary values are integer minor units; all privileged write paths use edge functions.

create extension if not exists pgcrypto;

create table public.branches (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  name text not null,
  timezone text not null default 'Asia/Kolkata',
  currency char(3) not null default 'AED',
  currency_exponent smallint not null default 2 check (currency_exponent between 0 and 3),
  vat_rate_basis_points integer not null default 0 check (vat_rate_basis_points between 0 and 100000),
  vat_mode text not null default 'inclusive' check (vat_mode in ('inclusive', 'exclusive')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.tables (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references public.branches(id) on delete cascade,
  code text not null check (code ~ '^[A-Z0-9-]{2,32}$'),
  label text not null,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (branch_id, code)
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references public.branches(id) on delete cascade,
  slug text not null,
  name text not null,
  description text,
  image_path text,
  sort_order integer not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (branch_id, slug)
);

create table public.items (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references public.branches(id) on delete cascade,
  category_id uuid not null references public.categories(id) on delete restrict,
  slug text not null,
  name text not null,
  description text,
  price_minor integer not null check (price_minor >= 0),
  image_path text,
  tags text[] not null default '{}',
  available boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (branch_id, slug)
);

create table public.modifier_groups (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references public.branches(id) on delete cascade,
  slug text not null,
  name text not null,
  min_selections smallint not null default 0 check (min_selections >= 0),
  max_selections smallint not null default 1 check (max_selections >= min_selections),
  required boolean not null default false,
  active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (branch_id, slug)
);

create table public.modifiers (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.modifier_groups(id) on delete cascade,
  name text not null,
  price_delta_minor integer not null default 0,
  available boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.item_modifier_groups (
  item_id uuid not null references public.items(id) on delete cascade,
  modifier_group_id uuid not null references public.modifier_groups(id) on delete cascade,
  sort_order integer not null default 0,
  primary key (item_id, modifier_group_id)
);

create table public.banners (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references public.branches(id) on delete cascade,
  title text not null,
  subtitle text,
  image_path text,
  cta_label text,
  cta_target text,
  active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  phone text,
  role text not null default 'customer' check (role in ('customer', 'staff', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references public.branches(id) on delete restrict,
  table_id uuid references public.tables(id) on delete set null,
  customer_id uuid not null references auth.users(id) on delete restrict,
  order_number text not null,
  order_day date not null default current_date,
  order_type text not null check (order_type in ('dine_in', 'pickup')),
  customer_name text,
  customer_phone text,
  notes text,
  status text not null default 'placed' check (status in ('placed', 'accepted', 'preparing', 'ready', 'completed', 'cancelled')),
  payment_status text not null default 'unpaid' check (payment_status in ('unpaid', 'paid', 'failed')),
  subtotal_minor integer not null check (subtotal_minor >= 0),
  vat_minor integer not null check (vat_minor >= 0),
  total_minor integer not null check (total_minor >= 0),
  currency char(3) not null,
  currency_exponent smallint not null,
  placed_at timestamptz not null default now(),
  accepted_at timestamptz,
  preparing_at timestamptz,
  ready_at timestamptz,
  completed_at timestamptz,
  cancelled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (branch_id, order_day, order_number)
);

create index orders_customer_id_idx on public.orders(customer_id);
create index orders_branch_status_idx on public.orders(branch_id, status, placed_at desc);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  item_id uuid references public.items(id) on delete set null,
  item_name text not null,
  unit_price_minor integer not null check (unit_price_minor >= 0),
  quantity integer not null check (quantity > 0),
  notes text,
  created_at timestamptz not null default now()
);

create table public.order_item_modifiers (
  id uuid primary key default gen_random_uuid(),
  order_item_id uuid not null references public.order_items(id) on delete cascade,
  modifier_id uuid references public.modifiers(id) on delete set null,
  modifier_name text not null,
  price_delta_minor integer not null default 0,
  created_at timestamptz not null default now()
);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  provider text not null check (provider in ('mock', 'stripe')),
  provider_payment_id text not null,
  status text not null check (status in ('pending', 'paid', 'failed', 'refunded')),
  amount_minor integer not null check (amount_minor >= 0),
  currency char(3) not null,
  idempotency_key text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (order_id, idempotency_key),
  unique (provider, provider_payment_id)
);

create table public.favourites (
  customer_id uuid not null references auth.users(id) on delete cascade,
  item_id uuid not null references public.items(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (customer_id, item_id)
);

create table public.dashboard_layouts (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references public.branches(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  layout jsonb not null default '{"widgets":[]}'::jsonb,
  date_range text not null default 'today',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (branch_id, user_id)
);

create table public.audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users(id) on delete set null,
  branch_id uuid references public.branches(id) on delete cascade,
  entity_type text not null,
  entity_id uuid,
  action text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- Role helpers use security definer with an empty search path; roles are never
-- taken from mutable auth metadata.
create or replace function public.current_profile_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select p.role from public.profiles p where p.id = auth.uid()
$$;

create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(public.current_profile_role() in ('staff', 'admin'), false)
$$;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace function public.prevent_self_role_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if auth.uid() = old.id and new.role is distinct from old.role then
    raise exception 'Users cannot change their own role';
  end if;
  return new;
end;
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name, role)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'display_name', null), 'customer')
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger profiles_no_self_role_change before update on public.profiles
for each row execute function public.prevent_self_role_change();

create trigger auth_user_profile after insert on auth.users
for each row execute function public.handle_new_user();

create trigger branches_updated_at before update on public.branches for each row execute function public.set_updated_at();
create trigger categories_updated_at before update on public.categories for each row execute function public.set_updated_at();
create trigger items_updated_at before update on public.items for each row execute function public.set_updated_at();
create trigger modifier_groups_updated_at before update on public.modifier_groups for each row execute function public.set_updated_at();
create trigger modifiers_updated_at before update on public.modifiers for each row execute function public.set_updated_at();
create trigger banners_updated_at before update on public.banners for each row execute function public.set_updated_at();
create trigger profiles_updated_at before update on public.profiles for each row execute function public.set_updated_at();
create trigger orders_updated_at before update on public.orders for each row execute function public.set_updated_at();
create trigger payments_updated_at before update on public.payments for each row execute function public.set_updated_at();
create trigger dashboard_layouts_updated_at before update on public.dashboard_layouts for each row execute function public.set_updated_at();

alter table public.branches enable row level security;
alter table public.tables enable row level security;
alter table public.categories enable row level security;
alter table public.items enable row level security;
alter table public.modifier_groups enable row level security;
alter table public.modifiers enable row level security;
alter table public.item_modifier_groups enable row level security;
alter table public.banners enable row level security;
alter table public.profiles enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.order_item_modifiers enable row level security;
alter table public.payments enable row level security;
alter table public.favourites enable row level security;
alter table public.dashboard_layouts enable row level security;
alter table public.audit_log enable row level security;

-- Public menu reads; staff-only menu writes.
create policy "public read branches" on public.branches for select using (true);
create policy "public read tables" on public.tables for select using (active);
create policy "public read categories" on public.categories for select using (active);
create policy "public read items" on public.items for select using (available);
create policy "public read modifier groups" on public.modifier_groups for select using (active);
create policy "public read modifiers" on public.modifiers for select using (available);
create policy "public read item modifier groups" on public.item_modifier_groups for select using (true);
create policy "public read banners" on public.banners for select using (active);

create policy "staff manage branches" on public.branches for all using (public.is_staff()) with check (public.is_staff());
create policy "staff manage tables" on public.tables for all using (public.is_staff()) with check (public.is_staff());
create policy "staff manage categories" on public.categories for all using (public.is_staff()) with check (public.is_staff());
create policy "staff manage items" on public.items for all using (public.is_staff()) with check (public.is_staff());
create policy "staff manage modifier groups" on public.modifier_groups for all using (public.is_staff()) with check (public.is_staff());
create policy "staff manage modifiers" on public.modifiers for all using (public.is_staff()) with check (public.is_staff());
create policy "staff manage item modifier groups" on public.item_modifier_groups for all using (public.is_staff()) with check (public.is_staff());
create policy "staff manage banners" on public.banners for all using (public.is_staff()) with check (public.is_staff());

create policy "profiles select own or staff" on public.profiles for select using (id = auth.uid() or public.is_staff());
create policy "profiles insert self" on public.profiles for insert with check (id = auth.uid() and role = 'customer');
create policy "profiles update own non-role data" on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());

create policy "orders select own or staff" on public.orders for select using (customer_id = auth.uid() or public.is_staff());
create policy "orders staff update" on public.orders for update using (public.is_staff()) with check (public.is_staff());
create policy "order items select own or staff" on public.order_items for select using (public.is_staff() or exists (select 1 from public.orders o where o.id = order_id and o.customer_id = auth.uid()));
create policy "order item modifiers select own or staff" on public.order_item_modifiers for select using (public.is_staff() or exists (select 1 from public.order_items oi join public.orders o on o.id = oi.order_id where oi.id = order_item_id and o.customer_id = auth.uid()));
create policy "payments select own or staff" on public.payments for select using (public.is_staff() or exists (select 1 from public.orders o where o.id = order_id and o.customer_id = auth.uid()));

create policy "favourites select own" on public.favourites for select using (customer_id = auth.uid());
create policy "favourites insert own" on public.favourites for insert with check (customer_id = auth.uid());
create policy "favourites delete own" on public.favourites for delete using (customer_id = auth.uid());
create policy "layouts manage own or staff" on public.dashboard_layouts for all using (user_id = auth.uid() or public.is_staff()) with check (user_id = auth.uid() or public.is_staff());
create policy "audit staff read" on public.audit_log for select using (public.is_staff());

-- Realtime is intentional and remains protected by the policies above.
alter publication supabase_realtime add table public.orders;
alter publication supabase_realtime add table public.order_items;
alter publication supabase_realtime add table public.categories;
alter publication supabase_realtime add table public.items;

insert into storage.buckets (id, name, public) values ('menu-images', 'menu-images', true)
on conflict (id) do nothing;
create policy "public read menu images" on storage.objects for select using (bucket_id = 'menu-images');
create policy "staff upload menu images" on storage.objects for insert with check (bucket_id = 'menu-images' and public.is_staff());
create policy "staff update menu images" on storage.objects for update using (bucket_id = 'menu-images' and public.is_staff()) with check (bucket_id = 'menu-images' and public.is_staff());
create policy "staff delete menu images" on storage.objects for delete using (bucket_id = 'menu-images' and public.is_staff());
