-- Stable source identifiers let the browser send only opaque UUIDs to the order function.
alter table public.modifiers add column slug text;

update public.modifiers
set slug = lower(regexp_replace(name, '[^a-zA-Z0-9]+', '-', 'g'))
where slug is null;

alter table public.modifiers alter column slug set not null;
alter table public.modifiers add constraint modifiers_group_slug_key unique (group_id, slug);
