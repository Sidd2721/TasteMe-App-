-- RLS policies decide which rows each API role can access; these grants allow
-- PostgREST to reach the policy layer. The service role remains server-only.
grant usage on schema public to anon, authenticated, service_role;
grant select on public.branches, public.tables, public.categories, public.items, public.modifier_groups, public.modifiers, public.item_modifier_groups, public.banners to anon, authenticated;
grant select on public.profiles, public.orders, public.order_items, public.order_item_modifiers, public.payments, public.favourites, public.dashboard_layouts, public.audit_log to authenticated;
grant all privileges on all tables in schema public to service_role;
