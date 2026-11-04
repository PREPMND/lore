import { writeFileSync, readFileSync, existsSync, mkdirSync } from 'node:fs';
import { db } from '../server/db.js';
import {
  exportSnapshot,
  importSnapshot,
  stringify,
  SNAPSHOT_FILE,
  ensureDir,
} from '../server/snapshot.js';

const [cmd, ...args]=process.argv.slice(2),
  flag=args.find((a) => a.startsWith('--')&&a!=='--from');
const fromAt=args.indexOf('--from'),
  source=fromAt>=0 ? args[fromAt+1] : SNAPSHOT_FILE;
if (cmd==='export') {
  const full=flag==='--full',
    out=full ? 'content/bank.full.json' : SNAPSHOT_FILE;
  const snap=exportSnapshot(db, { publicOnly: !full });
  ensureDir(out);
  writeFileSync(out, stringify(snap));
  const n=Object.values(snap.tables).reduce((s, r) => s+r.length, 0);
  console.log(
    `Wrote ${out}${snap.public ? ' (public: no Premium questions)' : ' (FULL: includes Premium questions, keep private)'}: ${snap.tables.questions?.length||0} questions, ${n} rows in ${Object.keys(snap.tables).length} tables.`,
  );
} else if (cmd==='import') {
  if (!existsSync(source)) {
    console.error(`No ${source} found.`);
    process.exit(1);
  }
  const count=db.prepare('SELECT COUNT(*) n FROM content.questions').get().n;
  if (count&&flag!=='--replace') {
    console.error(
      `The bank already has ${count} questions. Use: npm run content:import -- --replace`,
    );
    process.exit(1);
  }
  if (count) {
    mkdirSync('backups', { recursive: true });
    const file=`backups/content-before-import-${new Date().toISOString().replace(/[:.]/g, '-')}.db`;
    db.prepare('VACUUM content INTO ?').run(file);
    console.log(`Backed up the current bank to ${file}.`);
  }
  const rows=importSnapshot(db, JSON.parse(readFileSync(source, 'utf8')));
  console.log(`Imported ${rows} rows. Restart the server (pm2 restart dsa) to be safe.`);
} else {
  console.log('Usage: npm run content:export | npm run content:import [-- --replace]');
  process.exit(1);
}
