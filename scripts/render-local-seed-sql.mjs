import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const menu = JSON.parse(await readFile(resolve(root, 'seed/menu.json'), 'utf8'));
const literal = (value) => `'${JSON.stringify(value).replaceAll("'", "''")}'::jsonb`;
const branchId = "(select id from public.branches where slug = 'standin-demo')";

const categories = menu.categories.map((category) => ({ slug: category.id, name: category.name, image_path: category.source_image, sort_order: category.position }));
const items = menu.items.map((item, sort_order) => ({ slug: item.id, category_slug: item.category_id, name: item.name, description: item.description, price_minor: item.price_minor, image_path: item.source_image, tags: item.tags, available: item.available, sort_order }));
const groupsBySlug = new Map();
for (const item of menu.items) for (const group of item.modifier_groups) groupsBySlug.set(group.id, group);
const groups = [...groupsBySlug.values()].map((group, sort_order) => ({ slug: group.id, name: group.name, min_selections: group.min, max_selections: group.max, required: group.min > 0, sort_order }));
const modifiers = [...groupsBySlug.values()].flatMap((group) => group.options.map((option, sort_order) => ({ group_slug: group.id, slug: option.id, name: option.name, price_delta_minor: option.price_delta_minor, sort_order })));
const itemGroups = menu.items.flatMap((item) => item.modifier_groups.map((group, sort_order) => ({ item_slug: item.id, group_slug: group.id, sort_order })));

console.log(`begin;
insert into public.branches (slug, name, timezone, currency, currency_exponent, vat_rate_basis_points, vat_mode)
values ('standin-demo', 'TableTaste Stand-in', 'Asia/Dubai', 'AED', 2, 0, 'exclusive')
on conflict (slug) do update set name = excluded.name, updated_at = now();

insert into public.tables (branch_id, code, label, active)
select ${branchId}, x.code, replace(x.code, '-', ' '), true
from jsonb_to_recordset(${literal(['TABLE-01', 'TABLE-02', 'TABLE-03', 'TABLE-04', 'TABLE-05'].map((code) => ({ code })))}) as x(code text)
on conflict (branch_id, code) do update set label = excluded.label, active = true;

insert into public.categories (branch_id, slug, name, image_path, sort_order, active)
select ${branchId}, x.slug, x.name, x.image_path, x.sort_order, true
from jsonb_to_recordset(${literal(categories)}) as x(slug text, name text, image_path text, sort_order integer)
on conflict (branch_id, slug) do update set name = excluded.name, image_path = excluded.image_path, sort_order = excluded.sort_order, active = true, updated_at = now();

insert into public.items (branch_id, category_id, slug, name, description, price_minor, image_path, tags, available, sort_order)
select ${branchId}, c.id, x.slug, x.name, x.description, x.price_minor, x.image_path, array(select jsonb_array_elements_text(x.tags)), x.available, x.sort_order
from jsonb_to_recordset(${literal(items)}) as x(slug text, category_slug text, name text, description text, price_minor integer, image_path text, tags jsonb, available boolean, sort_order integer)
join public.categories c on c.branch_id = ${branchId} and c.slug = x.category_slug
on conflict (branch_id, slug) do update set category_id = excluded.category_id, name = excluded.name, description = excluded.description, price_minor = excluded.price_minor, image_path = excluded.image_path, tags = excluded.tags, available = excluded.available, sort_order = excluded.sort_order, updated_at = now();

insert into public.modifier_groups (branch_id, slug, name, min_selections, max_selections, required, active, sort_order)
select ${branchId}, x.slug, x.name, x.min_selections, x.max_selections, x.required, true, x.sort_order
from jsonb_to_recordset(${literal(groups)}) as x(slug text, name text, min_selections smallint, max_selections smallint, required boolean, sort_order integer)
on conflict (branch_id, slug) do update set name = excluded.name, min_selections = excluded.min_selections, max_selections = excluded.max_selections, required = excluded.required, active = true, sort_order = excluded.sort_order, updated_at = now();

insert into public.modifiers (group_id, slug, name, price_delta_minor, available, sort_order)
select g.id, x.slug, x.name, x.price_delta_minor, true, x.sort_order
from jsonb_to_recordset(${literal(modifiers)}) as x(group_slug text, slug text, name text, price_delta_minor integer, sort_order integer)
join public.modifier_groups g on g.branch_id = ${branchId} and g.slug = x.group_slug
on conflict (group_id, slug) do update set name = excluded.name, price_delta_minor = excluded.price_delta_minor, available = true, sort_order = excluded.sort_order, updated_at = now();

insert into public.item_modifier_groups (item_id, modifier_group_id, sort_order)
select i.id, g.id, x.sort_order
from jsonb_to_recordset(${literal(itemGroups)}) as x(item_slug text, group_slug text, sort_order integer)
join public.items i on i.branch_id = ${branchId} and i.slug = x.item_slug
join public.modifier_groups g on g.branch_id = ${branchId} and g.slug = x.group_slug
on conflict (item_id, modifier_group_id) do update set sort_order = excluded.sort_order;
commit;`);
