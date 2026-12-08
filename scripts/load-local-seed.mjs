import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createClient } from '@supabase/supabase-js';

const root = resolve(import.meta.dirname, '..');
const url = process.env.SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceRoleKey) throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required for local seeding.');

const client = createClient(url, serviceRoleKey, {
  auth: { persistSession: false, autoRefreshToken: false },
  global: { headers: { Authorization: `Bearer ${serviceRoleKey}` } },
});
const menu = JSON.parse(await readFile(resolve(root, 'seed/menu.json'), 'utf8'));

function ensure(result, label) {
  if (result.error) throw new Error(`${label}: ${result.error.message}`);
  return result.data;
}

const [branch] = ensure(await client.from('branches').upsert({
  slug: 'standin-demo', name: 'TableTaste Stand-in', timezone: 'Asia/Dubai', currency: 'AED', currency_exponent: 2,
  vat_rate_basis_points: 0, vat_mode: 'exclusive',
}, { onConflict: 'slug' }).select('id'), 'upsert branch');

const branchId = branch.id;
const tableRows = ['TABLE-01', 'TABLE-02', 'TABLE-03', 'TABLE-04', 'TABLE-05'].map((code) => ({ branch_id: branchId, code, label: code.replace('-', ' '), active: true }));
ensure(await client.from('tables').upsert(tableRows, { onConflict: 'branch_id,code' }), 'upsert tables');

const categoryRows = menu.categories.map((category) => ({
  branch_id: branchId, slug: category.id, name: category.name, image_path: category.source_image,
  sort_order: category.position, active: true,
}));
ensure(await client.from('categories').upsert(categoryRows, { onConflict: 'branch_id,slug' }), 'upsert categories');
const categories = ensure(await client.from('categories').select('id,slug').eq('branch_id', branchId), 'read categories');
const categoryIdBySlug = new Map(categories.map((category) => [category.slug, category.id]));

const itemRows = menu.items.map((item, index) => ({
  branch_id: branchId, category_id: categoryIdBySlug.get(item.category_id), slug: item.id, name: item.name,
  description: item.description, price_minor: item.price_minor, image_path: item.source_image,
  tags: item.tags, available: item.available, sort_order: index,
}));
ensure(await client.from('items').upsert(itemRows, { onConflict: 'branch_id,slug' }), 'upsert items');
const items = ensure(await client.from('items').select('id,slug').eq('branch_id', branchId), 'read items');
const itemIdBySlug = new Map(items.map((item) => [item.slug, item.id]));

const sourceGroups = new Map();
for (const item of menu.items) for (const group of item.modifier_groups) sourceGroups.set(group.id, group);
const groupRows = [...sourceGroups.values()].map((group, index) => ({
  branch_id: branchId, slug: group.id, name: group.name, min_selections: group.min, max_selections: group.max,
  required: group.min > 0, active: true, sort_order: index,
}));
if (groupRows.length) ensure(await client.from('modifier_groups').upsert(groupRows, { onConflict: 'branch_id,slug' }), 'upsert modifier groups');
const groups = ensure(await client.from('modifier_groups').select('id,slug').eq('branch_id', branchId), 'read modifier groups');
const groupIdBySlug = new Map(groups.map((group) => [group.slug, group.id]));

const optionRows = [];
for (const group of sourceGroups.values()) for (const [sortOrder, option] of group.options.entries()) {
  optionRows.push({ group_id: groupIdBySlug.get(group.id), slug: option.id, name: option.name, price_delta_minor: option.price_delta_minor, available: true, sort_order: sortOrder });
}
if (optionRows.length) ensure(await client.from('modifiers').upsert(optionRows, { onConflict: 'group_id,slug' }), 'upsert modifiers');

const itemGroupRows = [];
for (const item of menu.items) for (const [sortOrder, group] of item.modifier_groups.entries()) {
  itemGroupRows.push({ item_id: itemIdBySlug.get(item.id), modifier_group_id: groupIdBySlug.get(group.id), sort_order: sortOrder });
}
if (itemGroupRows.length) ensure(await client.from('item_modifier_groups').upsert(itemGroupRows), 'link item modifier groups');

console.log(JSON.stringify({ branch: 'standin-demo', tables: tableRows.length, categories: categoryRows.length, items: itemRows.length, modifierGroups: groupRows.length, modifiers: optionRows.length }));
