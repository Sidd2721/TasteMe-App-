#!/usr/bin/env node
/**
 * Extracts the public menu literal from the stand-in site without evaluating
 * any downloaded JavaScript. Scraped page content is treated as data only.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

const siteUrl = 'https://tasteme.in';
const destination = resolve(process.cwd(), 'seed/menu.json');
const sourcePage = await fetch(siteUrl);
if (!sourcePage.ok) throw new Error(`Stand-in homepage returned ${sourcePage.status}`);

const homepage = await sourcePage.text();
const scriptMatch = homepage.match(/<script[^>]+src=["']([^"']*\/assets\/[^"']+\.js)["']/i);
if (!scriptMatch) throw new Error('Could not find the public application script.');

const bundleUrl = new URL(scriptMatch[1], siteUrl).href;
const bundleResponse = await fetch(bundleUrl);
if (!bundleResponse.ok) throw new Error(`Public application script returned ${bundleResponse.status}`);
const bundle = await bundleResponse.text();

function arrayLiteral(marker) {
  const markerIndex = bundle.indexOf(marker);
  if (markerIndex < 0) throw new Error(`Could not find ${marker}`);
  const start = bundle.indexOf('[', markerIndex + marker.length);
  if (start < 0) throw new Error(`Could not read ${marker}`);

  let quote = '';
  let escaped = false;
  let depth = 0;
  for (let index = start; index < bundle.length; index += 1) {
    const char = bundle[index];
    if (quote) {
      if (escaped) escaped = false;
      else if (char === '\\') escaped = true;
      else if (char === quote) quote = '';
      continue;
    }
    if (char === '`' || char === '"' || char === "'") {
      quote = char;
      continue;
    }
    if (char === '[') depth += 1;
    if (char === ']') {
      depth -= 1;
      if (depth === 0) return bundle.slice(start, index + 1);
    }
  }
  throw new Error(`Unterminated ${marker} literal.`);
}

function dataOnlyParse(literal) {
  // The public menu literals are static records. Convert only their notation
  // to JSON; this intentionally does not execute downloaded source code.
  const json = literal
    .replace(/`/g, '"')
    .replace(/([{,])([A-Za-z_$][\w$]*):/g, '$1"$2":');
  return JSON.parse(json);
}

function slug(value) {
  return value
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

const rawCategories = dataOnlyParse(arrayLiteral('d_='));
const rawCreams = dataOnlyParse(arrayLiteral('f_='));
const rawDrinks = dataOnlyParse(arrayLiteral('p_='));
const rawMains = dataOnlyParse(arrayLiteral('m_='));

const signatureNames = new Set([
  'Classic Mumbai Pav Bhaji',
  'Pani Puri (Golgappa)',
  'Aloo Paratha',
  'Vada Pav',
  'Tawa Pulav (Mumbai Style)',
  'Veg Hakka Noodles',
  'Club Sandwich',
  'Chai',
]);

const categories = rawCategories.map(({ id, name, short, img }) => ({
  id,
  name,
  short_name: short,
  source_image: img,
  position: rawCategories.findIndex((category) => category.id === id),
}));

function tagsFor(name) {
  return [
    ...(signatureNames.has(name) ? ['Signature'] : []),
    ...(name.startsWith('Jain') ? ['Jain'] : []),
  ];
}

function beverageOptions() {
  return [{
    id: 'size',
    name: 'Cup size',
    min: 1,
    max: 1,
    options: [
      { id: '350-ml', name: '350 ml', price_delta_minor: 0 },
      { id: '500-ml', name: '500 ml', price_delta_minor: 400 },
    ],
  }];
}

function optionsFor(item) {
  if (item.category_id === 'juice' || item.category_id === 'shake') return beverageOptions();
  if (item.name === 'Veg Manchurian (Dry / Gravy)') {
    return [{
      id: 'preparation',
      name: 'Preparation',
      min: 1,
      max: 1,
      options: [
        { id: 'dry', name: 'Dry', price_delta_minor: 0 },
        { id: 'gravy', name: 'Gravy', price_delta_minor: 0 },
      ],
    }];
  }
  return [];
}

function menuItem({ category_id, name, description, price, source_image }) {
  const item = {
    id: `${category_id}-${slug(name.replace(/\s*\(350 ml\)/i, ''))}`,
    category_id,
    name,
    description,
    price_minor: price * 100,
    source_image,
    image: null,
    tags: tagsFor(name),
    available: true,
  };
  return { ...item, modifier_groups: optionsFor(item) };
}

// `m_` is the source site's assembled public menu. The separate cream and
// drink arrays provide artwork for its own UI but are already represented in
// this final 69-item list; adding them again would duplicate products.
const items = rawMains.map((item) => menuItem({
  category_id: item.c,
  name: item.n,
  description: item.d,
  price: item.p,
  source_image: item.img,
}));

const payload = {
  content_profile: 'standin',
  source: {
    site: siteUrl,
    bundle: bundleUrl,
    retrieved_at: new Date().toISOString(),
    robots_txt: 'https://tasteme.in/robots.txt (HTTP 404 during pre-flight)',
    sitemap: 'https://tasteme.in/sitemap.xml (HTTP 404 during pre-flight)',
    source_currency: 'AED',
    price_note: 'Stand-in reference prices only; confirm client currency and final pricing.',
  },
  categories,
  items,
};

if (payload.categories.length !== 10 || payload.items.length !== 69) {
  throw new Error(`Source count changed: ${payload.categories.length} categories and ${payload.items.length} items.`);
}

await mkdir(dirname(destination), { recursive: true });
await writeFile(destination, `${JSON.stringify(payload, null, 2)}\n`);
console.log(JSON.stringify({ categories: payload.categories.length, items: payload.items.length, destination }, null, 2));
