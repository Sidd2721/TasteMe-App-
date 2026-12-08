#!/usr/bin/env node
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const root = process.cwd();
const files = ['price-calculator.ts', 'types.ts'];
for (const file of files) {
  const [source, copy] = await Promise.all([
    readFile(resolve(root, 'packages/shared/src', file)),
    readFile(resolve(root, 'supabase/functions/_shared', file)),
  ]);
  const sourceHash = createHash('sha256').update(source).digest('hex');
  const copyHash = createHash('sha256').update(copy).digest('hex');
  if (sourceHash !== copyHash) throw new Error(`${file} differs between shared package and edge functions.`);
  console.log(`${file} ${sourceHash}`);
}
