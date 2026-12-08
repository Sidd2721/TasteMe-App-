#!/usr/bin/env node
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const root = process.cwd();
const menu = JSON.parse(await readFile(resolve(root, 'seed/menu.json'), 'utf8'));
const tokens = JSON.parse(await readFile(resolve(root, 'brand/tokens.json'), 'utf8'));
const expectedCounts = { chaat: 7, pavbhaji: 6, paratha: 6, pulav: 6, chinese: 6, sandwich: 6, cream: 7, juice: 13, shake: 9, addon: 3 };
const actualCounts = Object.fromEntries(menu.categories.map((category) => [category.id, menu.items.filter((item) => item.category_id === category.id).length]));

if (menu.categories.length !== 10 || menu.items.length !== 69) throw new Error('Seed does not contain the validated 10 categories and 69 items.');
if (JSON.stringify(actualCounts) !== JSON.stringify(expectedCounts)) throw new Error(`Seed category counts changed: ${JSON.stringify(actualCounts)}`);
if (menu.items.some((item) => !Number.isInteger(item.price_minor))) throw new Error('A source price is not stored in minor units.');
if (menu.content_profile !== tokens.content_profile) throw new Error('Menu and brand content profiles disagree.');

if (process.env.CLIENT_BUILD === 'true') {
  if (menu.content_profile !== 'client' || tokens.content_profile !== 'client') {
    throw new Error('Refusing a client build while stand-in content is active.');
  }
  const fullText = await readFile(resolve(root, 'seed/menu.json'), 'utf8');
  if (/tasteme/i.test(fullText)) throw new Error('Refusing a client build containing stand-in source text.');
}

console.log(JSON.stringify({ profile: menu.content_profile, categories: menu.categories.length, items: menu.items.length, counts: actualCounts }, null, 2));
