-- Premium demo hardening. Additive only: no existing order, customer, or menu data is removed.

alter table public.payments drop constraint if exists payments_provider_check;
alter table public.payments add constraint payments_provider_check
  check (provider in ('mock', 'stripe', 'demo_simulated'));

create index if not exists orders_customer_placed_at_idx on public.orders(customer_id, placed_at desc);
create index if not exists orders_branch_paid_placed_at_idx on public.orders(branch_id, payment_status, placed_at desc);

-- The arbitrary Quick Demo code is validated by the Edge Function and intentionally
-- never passed here, persisted, logged, or hashed.
create or replace function public.confirm_demo_payment(p_order_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  order_row public.orders%rowtype;
begin
  select * into order_row from public.orders where id = p_order_id for update;
  if not found then raise exception 'Order not found'; end if;
  if order_row.payment_status = 'paid' then return true; end if;

  insert into public.payments(order_id, provider, provider_payment_id, status, amount_minor, currency, idempotency_key)
  values (
    order_row.id, 'demo_simulated', 'demo_' || order_row.id, 'paid',
    order_row.total_minor, order_row.currency, 'demo-payment:' || order_row.id
  ) on conflict (order_id, idempotency_key) do update set status = excluded.status, updated_at = now();

  update public.orders set payment_status = 'paid'
  where id = order_row.id and payment_status is distinct from 'paid';
  return true;
end;
$$;

revoke execute on function public.confirm_demo_payment(uuid) from public, anon, authenticated;
grant execute on function public.confirm_demo_payment(uuid) to service_role;

-- Receipts are immutable in their commercial facts, but the payment method must
-- accurately describe the provider which created the paid order.
create or replace function public.synchronise_receipt_payment_method()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  payment_provider text;
  method_label text;
begin
  if new.payment_status = 'paid' and old.payment_status is distinct from 'paid' then
    select provider into payment_provider
    from public.payments
    where order_id = new.id and status = 'paid'
    order by updated_at desc, created_at desc
    limit 1;
    method_label := case payment_provider
      when 'stripe' then 'Stripe Sandbox'
      when 'demo_simulated' then 'Quick Demo Payment — simulated'
      else 'Demonstration payment'
    end;
    update public.receipts
    set snapshot = jsonb_set(snapshot, '{paymentMethod}', to_jsonb(method_label), true)
    where order_id = new.id;
  end if;
  return new;
end;
$$;

drop trigger if exists orders_sync_receipt_payment_method on public.orders;
create trigger orders_sync_receipt_payment_method
after update of payment_status on public.orders
for each row execute function public.synchronise_receipt_payment_method();
