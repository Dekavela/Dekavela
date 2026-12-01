// scripts/git-updates.mjs
// Saves the latest Git commits into src/data/generated/updates.json.
// The notification panel shows them as "Website updated". Runs at build time, so visitors
// never call GitHub. If Git is not available, the old list (or an empty one) is kept.
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';

const OUT_DIR = 'src/data/generated';
const OUT = `${OUT_DIR}/updates.json`;

let rows = [];
try {
  const out = execFileSync(
    'git',
    ['log', '-n', '20', '--no-merges', '--pretty=format:%h%x1f%cI%x1f%s'],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }
  );
  rows = out
    .split('\n')
    .filter(Boolean)
    .map((line) => {
      const [id, at, message] = line.split('\x1f');
      return { id, at, message: (message ?? '').slice(0, 140) };
    })
    .filter((r) => r.id && r.at && r.message);
} catch {
  console.warn('[updates] Git history is not available here.');
}

if (rows.length === 0 && existsSync(OUT)) {
  console.warn('[updates] Keeping the previous list.');
} else {
  await mkdir(OUT_DIR, { recursive: true });
  await writeFile(OUT, JSON.stringify(rows, null, 2));
  console.log(`[updates] ${rows.length} commits`);
}