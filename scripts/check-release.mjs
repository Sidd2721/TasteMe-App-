#!/usr/bin/env node
import { existsSync } from 'node:fs';
import { readdir, readFile, stat } from 'node:fs/promises';
import { resolve } from 'node:path';

const root = process.cwd();
const clientBuild = process.env.CLIENT_BUILD === 'true';
const paths = [
  'apps/customer/dist',
  'apps/admin/dist',
  'seed/menu.json',
  'brand/tokens.json',
];
async function textUnder(path) {
  const info = await stat(path);
  if (info.isFile()) return readFile(path, 'utf8');
  const entries = await readdir(path, { withFileTypes: true });
  const text = await Promise.all(entries.map((entry) => textUnder(resolve(path, entry.name))));
  return text.join('\n');
}

const text = (await Promise.all(paths.filter((path) => existsSync(resolve(root, path))).map((path) => textUnder(resolve(root, path))))).join('\n');
const forbidden = ['service_role', 'SUPABASE_SERVICE_ROLE_KEY', 'TODO'];
for (const term of forbidden) {
  if (text.includes(term)) throw new Error(`Release scan failed: found ${term}.`);
}
if (clientBuild && /tasteme/i.test(text)) throw new Error('Client release scan failed: stand-in source marker found.');
const capacitorConfig = resolve(root, 'apps/customer/capacitor.config.ts');
if (existsSync(capacitorConfig) && /server\s*:\s*{[^}]*url/i.test(await readFile(capacitorConfig, 'utf8'))) {
  throw new Error('Release scan failed: Capacitor server.url must not ship.');
}
console.log(`Release safeguards passed for ${clientBuild ? 'client' : 'stand-in'} build.`);
