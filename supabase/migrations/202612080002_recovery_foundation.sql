-- Recovery foundation: outlet selection, atomic orders, immutable receipts and live status events.
-- All human-facing locations below are explicitly simulated demo outlets; no operating address is asserted.

alter table public.branches
  add column if not exists active boolean not null default true,
  add column if not exists address text,
  add column if not exists city text,
  add column if not exists country text,
  add column if not exists opening_hours text,
  add column if not exists latitude numeric,
  add column if not exists longitude numeric,
  add column if not exists estimated_wait_minutes smallint not null default 15 check (estimated_wait_minutes between 1 and 180),
  add column if not exists is_demo boolean not null default false;

alter table public.profiles
  add column if not exists staff_branch_id uuid references public.branches(id) on delete set null;

alter table public.orders
  add column if not exists client_request_id uuid,
  add column if not exists selected_outlet_name text;

create unique index if not exists orders_customer_request_idx
  on public.orders(customer_id, client_request_id) where client_request_id is not null;

create table if not exists public.order_events (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  status text not null check (status in ('placed', 'accepted', 'preparing', 'ready', 'completed', 'cancelled')),
  message text not null,
  actor_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists order_events_order_created_idx on public.order_events(order_id, created_at asc);

create table if not exists public.receipts (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references public.orders(id) on delete cascade,
  receipt_number text not null unique,
  snapshot jsonb not null,
  generated_at timestamptz not null default now()
);

create table if not exists public.stripe_webhook_events (
  event_id text primary key,
  event_type text not null,
  received_at timestamptz not null default now()
);

alter table public.order_events enable row level security;
alter table public.receipts enable row level security;

create or replace function public.is_staff_for_branch(target_branch_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid()
      and (p.role = 'admin' or (p.role = 'staff' and p.staff_branch_id = target_branch_id))
  )
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(public.current_profile_role() = 'admin', false)
$$;

drop policy if exists "orders staff update" on public.orders;
create policy "orders assigned staff update" on public.orders for update
  using (public.is_staff_for_branch(branch_id)) with check (public.is_staff_for_branch(branch_id));

drop policy if exists "orders select own or staff" on public.orders;
create policy "orders own or assigned staff read" on public.orders for select
  using (customer_id = auth.uid() or public.is_staff_for_branch(branch_id));

drop policy if exists "staff manage items" on public.items;
create policy "staff manage assigned items" on public.items for all
  using (public.is_staff_for_branch(branch_id)) with check (public.is_staff_for_branch(branch_id));

drop policy if exists "staff manage categories" on public.categories;
create policy "staff manage assigned categories" on public.categories for all
  using (public.is_staff_for_branch(branch_id)) with check (public.is_staff_for_branch(branch_id));

drop policy if exists "staff manage branches" on public.branches;
create policy "admin manage branches" on public.branches for all
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "staff manage tables" on public.tables;
create policy "staff manage assigned tables" on public.tables for all
  using (public.is_staff_for_branch(branch_id)) with check (public.is_staff_for_branch(branch_id));

drop policy if exists "staff manage modifier groups" on public.modifier_groups;
create policy "staff manage assigned modifier groups" on public.modifier_groups for all
  using (public.is_staff_for_branch(branch_id)) with check (public.is_staff_for_branch(branch_id));

drop policy if exists "staff manage modifiers" on public.modifiers;
create policy "staff manage assigned modifiers" on public.modifiers for all
  using (exists (select 1 from public.modifier_groups g where g.id = group_id and public.is_staff_for_branch(g.branch_id)))
  with check (exists (select 1 from public.modifier_groups g where g.id = group_id and public.is_staff_for_branch(g.branch_id)));

drop policy if exists "staff manage item modifier groups" on public.item_modifier_groups;
create policy "staff manage assigned item modifier groups" on public.item_modifier_groups for all
  using (exists (select 1 from public.items i where i.id = item_id and public.is_staff_for_branch(i.branch_id)))
  with check (exists (select 1 from public.items i where i.id = item_id and public.is_staff_for_branch(i.branch_id)));

drop policy if exists "staff manage banners" on public.banners;
create policy "staff manage assigned banners" on public.banners for all
  using (public.is_staff_for_branch(branch_id)) with check (public.is_staff_for_branch(branch_id));

drop policy if exists "profiles select own or staff" on public.profiles;
create policy "profiles own or related staff read" on public.profiles for select using (
  id = auth.uid() or public.is_admin() or exists (
    select 1 from public.orders o where o.customer_id = profiles.id and public.is_staff_for_branch(o.branch_id)
  )
);

drop policy if exists "order items select own or staff" on public.order_items;
create policy "order items own or assigned staff read" on public.order_items for select using (
  exists (select 1 from public.orders o where o.id = order_id and (o.customer_id = auth.uid() or public.is_staff_for_branch(o.branch_id)))
);

drop policy if exists "order item modifiers select own or staff" on public.order_item_modifiers;
create policy "order modifiers own or assigned staff read" on public.order_item_modifiers for select using (
  exists (select 1 from public.order_items oi join public.orders o on o.id = oi.order_id where oi.id = order_item_id and (o.customer_id = auth.uid() or public.is_staff_for_branch(o.branch_id)))
);

drop policy if exists "payments select own or staff" on public.payments;
create policy "payments own or assigned staff read" on public.payments for select using (
  exists (select 1 from public.orders o where o.id = order_id and (o.customer_id = auth.uid() or public.is_staff_for_branch(o.branch_id)))
);

drop policy if exists "layouts manage own or staff" on public.dashboard_layouts;
create policy "layouts own or assigned staff" on public.dashboard_layouts for all using (
  user_id = auth.uid() or public.is_staff_for_branch(branch_id)
) with check (
  user_id = auth.uid() or public.is_staff_for_branch(branch_id)
);

drop policy if exists "audit staff read" on public.audit_log;
create policy "audit assigned staff read" on public.audit_log for select using (
  public.is_admin() or (branch_id is not null and public.is_staff_for_branch(branch_id))
);

create policy "order events own or assigned staff" on public.order_events for select using (
  exists (select 1 from public.orders o where o.id = order_id and (o.customer_id = auth.uid() or public.is_staff_for_branch(o.branch_id)))
);
create policy "receipts own or assigned staff" on public.receipts for select using (
  exists (select 1 from public.orders o where o.id = order_id and (o.customer_id = auth.uid() or public.is_staff_for_branch(o.branch_id)))
);

create or replace function public.record_order_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.order_events(order_id, status, message, actor_id)
    values (new.id, new.status, 'Order received', new.customer_id);
  elsif new.status is distinct from old.status then
    insert into public.order_events(order_id, status, message, actor_id)
    values (
      new.id,
      new.status,
      case new.status
        when 'accepted' then 'Kitchen accepted your order'
        when 'preparing' then 'Your food is being prepared'
        when 'ready' then 'Your order is ready'
        when 'completed' then 'Order completed'
        when 'cancelled' then 'Order cancelled'
        else 'Order updated'
      end,
      auth.uid()
    );
  end if;
  return new;
end;
$$;

drop trigger if exists orders_record_event on public.orders;
create trigger orders_record_event after insert or update of status on public.orders
for each row execute function public.record_order_event();

create or replace function public.create_paid_receipt()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  branch_row public.branches%rowtype;
  table_label text;
  line_snapshot jsonb;
begin
  if new.payment_status = 'paid' and old.payment_status is distinct from 'paid' then
    select * into branch_row from public.branches where id = new.branch_id;
    select label into table_label from public.tables where id = new.table_id;
    select coalesce(jsonb_agg(jsonb_build_object(
      'name', oi.item_name,
      'quantity', oi.quantity,
      'unitPriceMinor', oi.unit_price_minor,
      'notes', oi.notes,
      'modifiers', coalesce((select jsonb_agg(jsonb_build_object('name', oim.modifier_name, 'priceDeltaMinor', oim.price_delta_minor)) from public.order_item_modifiers oim where oim.order_item_id = oi.id), '[]'::jsonb)
    ) order by oi.created_at), '[]'::jsonb) into line_snapshot
    from public.order_items oi where oi.order_id = new.id;
    insert into public.receipts(order_id, receipt_number, snapshot)
    values (
      new.id,
      'R-' || new.order_number,
      jsonb_build_object(
        'restaurantName', branch_row.name,
        'outletName', coalesce(new.selected_outlet_name, branch_row.name),
        'outletAddress', coalesce(branch_row.address, 'Demonstration outlet — address pending client approval'),
        'orderNumber', new.order_number,
        'placedAt', new.placed_at,
        'tableLabel', coalesce(table_label, 'Pickup'),
        'currency', new.currency,
        'currencyExponent', new.currency_exponent,
        'subtotalMinor', new.subtotal_minor,
        'vatMinor', new.vat_minor,
        'vatRateBasisPoints', branch_row.vat_rate_basis_points,
        'vatMode', branch_row.vat_mode,
        'totalMinor', new.total_minor,
        'paymentMethod', 'Stripe Sandbox',
        'paymentReference', 'Payment reference available in secure records',
        'items', line_snapshot,
        'notice', 'DEMO — NOT A TAX INVOICE'
      )
    ) on conflict (order_id) do nothing;
  end if;
  return new;
end;
$$;

drop trigger if exists orders_create_paid_receipt on public.orders;
create trigger orders_create_paid_receipt after update of payment_status on public.orders
for each row execute function public.create_paid_receipt();

create or replace function public.create_order_atomic(
  p_customer_id uuid,
  p_branch_id uuid,
  p_table_id uuid,
  p_order_type text,
  p_customer_name text,
  p_customer_phone text,
  p_notes text,
  p_lines jsonb,
  p_client_request_id uuid
)
returns table(order_id uuid, order_number text, total_minor integer, currency char(3), currency_exponent smallint)
language plpgsql
security definer
set search_path = ''
as $$
declare
  branch_row public.branches%rowtype;
  existing_order public.orders%rowtype;
  item_row public.items%rowtype;
  modifier_row public.modifiers%rowtype;
  requested_line jsonb;
  requested_modifier text;
  group_row record;
  inserted_order public.orders%rowtype;
  inserted_item_id uuid;
  requested_item_id uuid;
  quantity integer;
  modifier_total integer;
  selected_count integer;
  unique_count integer;
  subtotal integer := 0;
  vat integer := 0;
  total integer := 0;
  generated_number text;
begin
  if p_customer_id is null or p_branch_id is null or p_client_request_id is null then
    raise exception 'Customer, outlet and request identifiers are required';
  end if;
  if p_order_type not in ('dine_in', 'pickup') or jsonb_typeof(p_lines) <> 'array' or jsonb_array_length(p_lines) < 1 then
    raise exception 'Invalid order request';
  end if;
  if jsonb_array_length(p_lines) > 30 then raise exception 'Too many order lines'; end if;

  select * into existing_order from public.orders where customer_id = p_customer_id and client_request_id = p_client_request_id;
  if found then
    return query select existing_order.id, existing_order.order_number, existing_order.total_minor, existing_order.currency, existing_order.currency_exponent;
    return;
  end if;

  select * into branch_row from public.branches where id = p_branch_id and active = true;
  if not found then raise exception 'Selected outlet is unavailable'; end if;
  if p_table_id is not null and not exists (select 1 from public.tables where id = p_table_id and branch_id = p_branch_id and active) then
    raise exception 'Selected table is unavailable for this outlet';
  end if;

  for requested_line in select value from jsonb_array_elements(p_lines) loop
    requested_item_id := (requested_line ->> 'itemId')::uuid;
    quantity := (requested_line ->> 'quantity')::integer;
    if requested_item_id is null or quantity is null or quantity < 1 or quantity > 20 then raise exception 'Invalid order line'; end if;
    select * into item_row from public.items where id = requested_item_id and branch_id = p_branch_id and available = true;
    if not found then raise exception 'An item is unavailable'; end if;
    select count(*), count(distinct modifier_id) into selected_count, unique_count
    from jsonb_array_elements_text(coalesce(requested_line -> 'modifierIds', '[]'::jsonb)) as requested(modifier_id);
    if selected_count <> unique_count then raise exception 'An item option was selected more than once'; end if;
    for group_row in
      select mg.id, mg.min_selections, mg.max_selections
      from public.item_modifier_groups img
      join public.modifier_groups mg on mg.id = img.modifier_group_id
      where img.item_id = requested_item_id and mg.active = true
    loop
      select count(*) into selected_count
      from jsonb_array_elements_text(coalesce(requested_line -> 'modifierIds', '[]'::jsonb)) as requested(modifier_id)
      join public.modifiers m on m.id = requested.modifier_id::uuid and m.group_id = group_row.id and m.available = true;
      if selected_count < group_row.min_selections or selected_count > group_row.max_selections then
        raise exception 'Item options do not meet the required selection limits';
      end if;
    end loop;
    modifier_total := 0;
    for requested_modifier in select jsonb_array_elements_text(coalesce(requested_line -> 'modifierIds', '[]'::jsonb)) loop
      select m.* into modifier_row from public.modifiers m where m.id = requested_modifier::uuid and m.available = true;
      if not found or not exists (
        select 1 from public.item_modifier_groups img where img.item_id = requested_item_id and img.modifier_group_id = modifier_row.group_id
      ) then raise exception 'A requested item option is unavailable'; end if;
      modifier_total := modifier_total + modifier_row.price_delta_minor;
    end loop;
    subtotal := subtotal + ((item_row.price_minor + modifier_total) * quantity);
  end loop;

  if branch_row.vat_mode = 'inclusive' then
    vat := floor((subtotal::numeric * branch_row.vat_rate_basis_points + ((10000 + branch_row.vat_rate_basis_points) / 2)) / (10000 + branch_row.vat_rate_basis_points));
    total := subtotal;
  else
    vat := floor((subtotal::numeric * branch_row.vat_rate_basis_points + 5000) / 10000);
    total := subtotal + vat;
  end if;
  generated_number := 'D' || to_char(current_date, 'YYMMDD') || '-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 5));

  insert into public.orders(
    branch_id, table_id, customer_id, client_request_id, order_number, order_type,
    customer_name, customer_phone, notes, subtotal_minor, vat_minor, total_minor,
    currency, currency_exponent, selected_outlet_name
  ) values (
    p_branch_id, p_table_id, p_customer_id, p_client_request_id, generated_number, p_order_type,
    nullif(left(trim(p_customer_name), 80), ''), nullif(left(trim(p_customer_phone), 40), ''), nullif(left(trim(p_notes), 300), ''),
    subtotal, vat, total, branch_row.currency, branch_row.currency_exponent, branch_row.name
  ) on conflict (customer_id, client_request_id) where client_request_id is not null do update set updated_at = excluded.updated_at
  returning * into inserted_order;

  if exists (select 1 from public.order_items oi where oi.order_id = inserted_order.id) then
    return query select inserted_order.id, inserted_order.order_number, inserted_order.total_minor, inserted_order.currency, inserted_order.currency_exponent;
    return;
  end if;

  for requested_line in select value from jsonb_array_elements(p_lines) loop
    requested_item_id := (requested_line ->> 'itemId')::uuid;
    quantity := (requested_line ->> 'quantity')::integer;
    select * into item_row from public.items where id = requested_item_id and branch_id = p_branch_id and available = true;
    insert into public.order_items(order_id, item_id, item_name, unit_price_minor, quantity, notes)
    values (inserted_order.id, item_row.id, item_row.name, item_row.price_minor, quantity, nullif(left(trim(requested_line ->> 'note'), 140), ''))
    returning id into inserted_item_id;
    for requested_modifier in select jsonb_array_elements_text(coalesce(requested_line -> 'modifierIds', '[]'::jsonb)) loop
      select m.* into modifier_row from public.modifiers m where m.id = requested_modifier::uuid and m.available = true;
      insert into public.order_item_modifiers(order_item_id, modifier_id, modifier_name, price_delta_minor)
      values (inserted_item_id, modifier_row.id, modifier_row.name, modifier_row.price_delta_minor);
    end loop;
  end loop;

  return query select inserted_order.id, inserted_order.order_number, inserted_order.total_minor, inserted_order.currency, inserted_order.currency_exponent;
end;
$$;

-- The second branch is intentionally simulated, allowing outlet-specific QA without inventing a real operating address.
insert into public.branches(slug, name, timezone, currency, currency_exponent, vat_rate_basis_points, vat_mode, active, address, city, country, opening_hours, estimated_wait_minutes, is_demo)
values
  ('standin-demo', 'TableTaste Demo Kitchen — Outlet A', 'Asia/Dubai', 'AED', 2, 0, 'exclusive', true, 'Simulated demonstration outlet — no public customer address', 'GCC Demo', 'UAE', 'Demo service hours: 11:00–23:00', 15, true),
  ('standin-demo-b', 'TableTaste Demo Kitchen — Outlet B', 'Asia/Dubai', 'AED', 2, 0, 'exclusive', true, 'Simulated demonstration outlet — no public customer address', 'GCC Demo', 'UAE', 'Demo service hours: 11:00–23:00', 20, true)
on conflict (slug) do update set
  name = excluded.name, active = excluded.active, address = excluded.address, city = excluded.city, country = excluded.country,
  opening_hours = excluded.opening_hours, estimated_wait_minutes = excluded.estimated_wait_minutes, is_demo = excluded.is_demo, updated_at = now();

-- Copy the approved seed catalogue to the simulated second outlet. The first outlet remains the original seed branch.
insert into public.categories(branch_id, slug, name, description, image_path, sort_order, active)
select target.id, source.slug, source.name, source.description, source.image_path, source.sort_order, source.active
from public.categories source
join public.branches origin on origin.id = source.branch_id and origin.slug = 'standin-demo'
join public.branches target on target.slug = 'standin-demo-b'
on conflict (branch_id, slug) do update set name = excluded.name, description = excluded.description, image_path = excluded.image_path, sort_order = excluded.sort_order, active = excluded.active, updated_at = now();

insert into public.modifier_groups(branch_id, slug, name, min_selections, max_selections, required, active, sort_order)
select target.id, source.slug, source.name, source.min_selections, source.max_selections, source.required, source.active, source.sort_order
from public.modifier_groups source
join public.branches origin on origin.id = source.branch_id and origin.slug = 'standin-demo'
join public.branches target on target.slug = 'standin-demo-b'
on conflict (branch_id, slug) do update set name = excluded.name, min_selections = excluded.min_selections, max_selections = excluded.max_selections, required = excluded.required, active = excluded.active, sort_order = excluded.sort_order, updated_at = now();

insert into public.items(branch_id, category_id, slug, name, description, price_minor, image_path, tags, available, sort_order)
select target.id, target_category.id, source.slug, source.name, source.description, source.price_minor, source.image_path, source.tags, source.available, source.sort_order
from public.items source
join public.branches origin on origin.id = source.branch_id and origin.slug = 'standin-demo'
join public.branches target on target.slug = 'standin-demo-b'
join public.categories source_category on source_category.id = source.category_id
join public.categories target_category on target_category.branch_id = target.id and target_category.slug = source_category.slug
on conflict (branch_id, slug) do update set category_id = excluded.category_id, name = excluded.name, description = excluded.description, price_minor = excluded.price_minor, image_path = excluded.image_path, tags = excluded.tags, available = excluded.available, sort_order = excluded.sort_order, updated_at = now();

insert into public.modifiers(group_id, slug, name, price_delta_minor, available, sort_order)
select target_group.id, source.slug, source.name, source.price_delta_minor, source.available, source.sort_order
from public.modifiers source
join public.modifier_groups source_group on source_group.id = source.group_id
join public.branches origin on origin.id = source_group.branch_id and origin.slug = 'standin-demo'
join public.branches target on target.slug = 'standin-demo-b'
join public.modifier_groups target_group on target_group.branch_id = target.id and target_group.slug = source_group.slug
on conflict (group_id, slug) do update set name = excluded.name, price_delta_minor = excluded.price_delta_minor, available = excluded.available, sort_order = excluded.sort_order, updated_at = now();

insert into public.item_modifier_groups(item_id, modifier_group_id, sort_order)
select target_item.id, target_group.id, source_link.sort_order
from public.item_modifier_groups source_link
join public.items source_item on source_item.id = source_link.item_id
join public.modifier_groups source_group on source_group.id = source_link.modifier_group_id
join public.branches origin on origin.id = source_item.branch_id and origin.slug = 'standin-demo'
join public.branches target on target.slug = 'standin-demo-b'
join public.items target_item on target_item.branch_id = target.id and target_item.slug = source_item.slug
join public.modifier_groups target_group on target_group.branch_id = target.id and target_group.slug = source_group.slug
on conflict (item_id, modifier_group_id) do update set sort_order = excluded.sort_order;

insert into public.tables(branch_id, code, label, active)
select target.id, source.code, source.label, source.active
from public.tables source
join public.branches origin on origin.id = source.branch_id and origin.slug = 'standin-demo'
join public.branches target on target.slug = 'standin-demo-b'
on conflict (branch_id, code) do update set label = excluded.label, active = excluded.active;

grant select on public.order_events, public.receipts to authenticated;
revoke execute on function public.create_order_atomic(uuid, uuid, uuid, text, text, text, text, jsonb, uuid) from public, anon, authenticated;
grant execute on function public.create_order_atomic(uuid, uuid, uuid, text, text, text, text, jsonb, uuid) to service_role;

create or replace function public.confirm_stripe_payment(
  p_order_id uuid,
  p_session_id text,
  p_event_id text,
  p_event_type text,
  p_amount_minor integer,
  p_currency char(3),
  p_paid boolean
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  order_row public.orders%rowtype;
begin
  insert into public.stripe_webhook_events(event_id, event_type) values (p_event_id, p_event_type)
  on conflict (event_id) do nothing;
  if not found then return false; end if;

  select * into order_row from public.orders where id = p_order_id for update;
  if not found then raise exception 'Order not found'; end if;
  if order_row.total_minor <> p_amount_minor or lower(order_row.currency) <> lower(p_currency) then
    raise exception 'Stripe amount or currency does not match the order';
  end if;

  insert into public.payments(order_id, provider, provider_payment_id, status, amount_minor, currency, idempotency_key)
  values (
    order_row.id, 'stripe', p_session_id, case when p_paid then 'paid' else 'failed' end,
    p_amount_minor, order_row.currency, 'stripe-session:' || p_session_id
  ) on conflict (provider, provider_payment_id) do update set status = excluded.status, updated_at = now();

  update public.orders
  set payment_status = case when p_paid then 'paid' else 'failed' end
  where id = order_row.id and payment_status is distinct from case when p_paid then 'paid' else 'failed' end;
  return true;
end;
$$;

revoke execute on function public.confirm_stripe_payment(uuid, text, text, text, integer, char(3), boolean) from public, anon, authenticated;
grant execute on function public.confirm_stripe_payment(uuid, text, text, text, integer, char(3), boolean) to service_role;

alter publication supabase_realtime add table public.order_events;
