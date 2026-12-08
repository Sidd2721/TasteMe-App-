#!/usr/bin/env node
import { cp, mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

const root = process.cwd();
const source = resolve(root, 'packages/shared/src');
const destination = resolve(root, 'supabase/functions/_shared');
await mkdir(destination, { recursive: true });
await cp(resolve(source, 'price-calculator.ts'), resolve(destination, 'price-calculator.ts'));
await cp(resolve(source, 'types.ts'), resolve(destination, 'types.ts'));
console.log('Synchronized shared pricing code into edge-function shared code.');
