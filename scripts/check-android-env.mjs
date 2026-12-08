import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const envPath = resolve(process.cwd(), 'apps/customer/.env.production');
let source;
try {
  source = await readFile(envPath, 'utf8');
} catch {
  throw new Error('Create apps/customer/.env.production from .env.production.example before syncing a client APK.');
}

const values = Object.fromEntries(source.split(/\r?\n/)
  .map((line) => line.trim())
  .filter((line) => line && !line.startsWith('#') && line.includes('='))
  .map((line) => {
    const index = line.indexOf('=');
    return [line.slice(0, index), line.slice(index + 1)];
  }));

const url = values.VITE_SUPABASE_URL;
const key = values.VITE_SUPABASE_PUBLISHABLE_KEY;
if (!url || !/^https:\/\//.test(url) || /localhost|127\.0\.0\.1|YOUR-PROJECT/i.test(url)) {
  throw new Error('VITE_SUPABASE_URL must be an approved hosted HTTPS Supabase URL, not localhost.');
}
if (!key || /YOUR_PUBLIC/i.test(key)) throw new Error('Set the approved public Supabase key before syncing a client APK.');

console.log('Android production environment check passed.');
