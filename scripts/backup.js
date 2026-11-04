import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, readdirSync, rmSync, existsSync } from 'node:fs';
import { join, basename } from 'node:path';

const dir=process.env.BACKUP_DIR||'backups',
  keep=+(process.env.BACKUP_KEEP||14);
const stamp=new Date().toISOString().slice(0, 16).replace(/[-:]/g, '').replace('T', '-');
mkdirSync(dir, { recursive: true });
for (const [name, path] of [
  ['users', process.env.USER_DB_PATH||'data/users.db'],
  ['content', process.env.CONTENT_DB_PATH||'data/content.db'],
]) {
  if (!existsSync(path)) {
    console.warn(`skip ${name}: ${path} not found`);
    continue;
  }
  const out=join(dir, `${name}-${stamp}.db`);
  const db=new DatabaseSync(path);
  db.prepare('VACUUM INTO ?').run(out);
  db.close();
  console.log(`backed up ${path} → ${out}`);
  const old=readdirSync(dir)
    .filter((f) => f.startsWith(`${name}-`)&&f.endsWith('.db'))
    .sort()
    .reverse()
    .slice(keep);
  for (const f of old) {
    rmSync(join(dir, f));
    console.log(`removed old backup ${basename(f)}`);
  }
}
