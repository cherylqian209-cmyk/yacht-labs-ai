import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const root = process.cwd();
const ignoredDirs = new Set(['.git', 'node_modules', 'dist']);
const ignoredFiles = new Set(['package-lock.json']);
const markers = [`${'<'.repeat(7)}`, `${'='.repeat(7)}`, `${'>'.repeat(7)}`];
const badFiles = [];

function walk(dir) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const rel = full.replace(`${root}/`, '');
    const stat = statSync(full);

    if (stat.isDirectory()) {
      if (ignoredDirs.has(entry)) continue;
      walk(full);
      continue;
    }

    if (ignoredFiles.has(entry)) continue;
    if (/\.(png|jpg|jpeg|gif|webp|ico|pdf|lockb)$/i.test(entry)) continue;

    const content = readFileSync(full, 'utf8');
    if (markers.every((m) => content.includes(m))) {
      badFiles.push(rel);
    }
  }
}

walk(root);

if (badFiles.length) {
  console.error('Merge conflict markers detected in:');
  for (const file of badFiles) console.error(` - ${file}`);
  process.exit(1);
}

console.log('No merge conflict markers found.');
