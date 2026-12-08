-- Fixed-window rate controls for authenticated Edge Function actions.
-- The table is service-role only; it contains no card, password, or demo-code data.
create table if not exists public.edge_rate_limits (
  subject_id uuid not null,
  action text not null check (action ~ '^[a-z0-9_-]{1,64}$'),
  bucket_started_at timestamptz not null,
  attempts integer not null default 0 check (attempts >= 0),
  updated_at timestamptz not null default now(),
  primary key (subject_id, action, bucket_started_at)
);

alter table public.edge_rate_limits enable row level security;

create or replace function public.consume_edge_rate_limit(
  p_subject_id uuid,
  p_action text,
  p_limit integer,
  p_window_seconds integer
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  bucket_start timestamptz;
  next_attempt integer;
begin
  if p_subject_id is null or p_action !~ '^[a-z0-9_-]{1,64}$' or p_limit < 1 or p_window_seconds < 1 then
    raise exception 'Invalid rate limit request';
  end if;
  bucket_start := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  insert into public.edge_rate_limits(subject_id, action, bucket_started_at, attempts)
  values (p_subject_id, p_action, bucket_start, 1)
  on conflict (subject_id, action, bucket_started_at) do update
    set attempts = public.edge_rate_limits.attempts + 1, updated_at = now()
    where public.edge_rate_limits.attempts < p_limit
  returning attempts into next_attempt;
  return found;
end;
$$;

revoke all on public.edge_rate_limits from public, anon, authenticated;
revoke execute on function public.consume_edge_rate_limit(uuid, text, integer, integer) from public, anon, authenticated;
grant execute on function public.consume_edge_rate_limit(uuid, text, integer, integer) to service_role;
