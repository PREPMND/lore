import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, existsSync, renameSync } from 'node:fs';
import { dirname } from 'node:path';
import { seedQuestions } from './seed.js';
import { SNAPSHOT_FILE } from './snapshot.js';

const USER_DB=process.env.USER_DB_PATH||'data/users.db';
const CONTENT_DB=process.env.CONTENT_DB_PATH||'data/content.db';
const LEGACY_DB='data/expedition.db';
for (const p of [USER_DB, CONTENT_DB]) mkdirSync(dirname(p), { recursive: true });

const migrating=!existsSync(USER_DB)&&existsSync(LEGACY_DB);

if (migrating) {
  const old=new DatabaseSync(LEGACY_DB);
  old.prepare('VACUUM INTO ?').run(USER_DB);
  old.close();
}

export const db=new DatabaseSync(USER_DB);
db.exec('PRAGMA journal_mode = WAL;');
db.prepare('ATTACH DATABASE ? AS content').run(CONTENT_DB);
db.exec('PRAGMA content.journal_mode = WAL;');

db.exec(`
CREATE TABLE IF NOT EXISTS content.topics (
  id INTEGER PRIMARY KEY, slug TEXT UNIQUE NOT NULL, name TEXT NOT NULL, description TEXT DEFAULT '',
  ord INTEGER DEFAULT 0, map_x REAL DEFAULT 50, map_y REAL DEFAULT 50, on_map INTEGER DEFAULT 1,
  image_url TEXT, archived INTEGER DEFAULT 0
);
CREATE TABLE IF NOT EXISTS content.topic_links (
  from_id INTEGER NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
  to_id INTEGER NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
  kind TEXT NOT NULL DEFAULT 'prereq', PRIMARY KEY (from_id, to_id)
);
CREATE TABLE IF NOT EXISTS content.questions (
  id INTEGER PRIMARY KEY, title TEXT NOT NULL, source TEXT DEFAULT 'leetcode', source_id TEXT, source_url TEXT,
  difficulty TEXT DEFAULT 'Medium', topic_id INTEGER REFERENCES topics(id) ON DELETE SET NULL,
  related_topics TEXT DEFAULT '[]', tags TEXT DEFAULT '[]', statement TEXT DEFAULT '', examples TEXT DEFAULT '[]',
  constraints TEXT DEFAULT '', io_desc TEXT DEFAULT '', hints TEXT DEFAULT '[]', approach TEXT DEFAULT '',
  time_c TEXT DEFAULT '', space_c TEXT DEFAULT '', image_url TEXT, image_alt TEXT, image_place TEXT DEFAULT 'after',
  status TEXT NOT NULL DEFAULT 'draft', created_at TEXT DEFAULT CURRENT_TIMESTAMP, updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
  templates TEXT DEFAULT '{}'
);
CREATE UNIQUE INDEX IF NOT EXISTS content.q_source ON questions(source, source_id) WHERE source_id IS NOT NULL AND source_id <> '';
CREATE TABLE IF NOT EXISTS content.variants (
  id INTEGER PRIMARY KEY, question_id INTEGER NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  title TEXT NOT NULL, scenario TEXT DEFAULT '', statement TEXT DEFAULT '', io_desc TEXT DEFAULT '',
  examples TEXT DEFAULT '[]', constraints TEXT DEFAULT '', hints TEXT DEFAULT '[]', image_url TEXT, image_alt TEXT,
  status TEXT NOT NULL DEFAULT 'draft', created_at TEXT DEFAULT CURRENT_TIMESTAMP, updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
  templates TEXT DEFAULT '{}'
);
`);

const tableIn=(schema, t) =>
  !!db.prepare(`SELECT 1 FROM ${schema}.sqlite_master WHERE type='table' AND name=?`).get(t);
const cols=(schema, t) =>
  db
    .prepare(`PRAGMA ${schema}.table_info(${t})`)
    .all()
    .map((c) => c.name);

if (tableIn('main', 'questions')) {
  db.exec('PRAGMA foreign_keys = OFF');
  db.exec('BEGIN');
  try {
    for (const t of ['topics', 'topic_links', 'questions', 'variants']) {
      if (!tableIn('main', t)) continue;
      const shared=cols('main', t)
        .filter((c) => cols('content', t).includes(c))
        .join(', ');
      if (!db.prepare(`SELECT COUNT(*) c FROM content.${t}`).get().c)
        db.exec(`INSERT INTO content.${t} (${shared}) SELECT ${shared} FROM main.${t}`);
    }
    for (const t of ['variants', 'questions', 'topic_links', 'topics'])
      if (tableIn('main', t)) db.exec(`DROP TABLE main.${t}`);
    for (const t of ['progress', 'revision_attempts', 'collection_questions', 'platform_solves']) {
      const row=db
        .prepare("SELECT sql FROM main.sqlite_master WHERE type='table' AND name=?")
        .get(t);
      if (!row||!/REFERENCES questions/i.test(row.sql)) continue;
      const sql=row.sql
        .replace(/\s+REFERENCES questions\(id\)(\s+ON DELETE (CASCADE|SET NULL))?/gi, '')
        .replace(new RegExp(`CREATE TABLE ${t}`, 'i'), `CREATE TABLE ${t}_new`);
      const c=cols('main', t).join(', ');
      db.exec(
        `${sql}; INSERT INTO ${t}_new (${c}) SELECT ${c} FROM ${t}; DROP TABLE ${t}; ALTER TABLE ${t}_new RENAME TO ${t};`,
      );
    }
    db.exec('COMMIT');
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}
db.exec('PRAGMA foreign_keys = ON');
if (migrating) {
  renameSync(LEGACY_DB, `${LEGACY_DB}.pre-split.bak`);
  for (const x of ['-wal', '-shm'])
    if (existsSync(LEGACY_DB+x)) renameSync(LEGACY_DB+x, `${LEGACY_DB}.pre-split.bak${x}`);
}

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY, email TEXT UNIQUE NOT NULL, name TEXT, password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'learner', theme TEXT DEFAULT 'sakura', reveal_minutes INTEGER DEFAULT 10,
  reduced_motion INTEGER DEFAULT 0, created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS collections (
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, name TEXT NOT NULL,
  description TEXT DEFAULT '', archived INTEGER DEFAULT 0, created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS collection_questions (
  collection_id INTEGER NOT NULL REFERENCES collections(id) ON DELETE CASCADE,
  question_id INTEGER NOT NULL, position INTEGER DEFAULT 0, PRIMARY KEY (collection_id, question_id)
);
CREATE TABLE IF NOT EXISTS progress (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, question_id INTEGER NOT NULL,
  status TEXT, notes TEXT DEFAULT '{}', started_at TEXT, revealed_at TEXT,
  revision_due TEXT, revision_interval INTEGER DEFAULT 3, imported_accepted INTEGER DEFAULT 0,
  last_visited TEXT, updated_at TEXT DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY (user_id, question_id)
);
CREATE TABLE IF NOT EXISTS revision_attempts (
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL, question_id INTEGER NOT NULL, outcome TEXT NOT NULL, at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS activity (
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL, kind TEXT NOT NULL, question_id INTEGER, topic_id INTEGER,
  detail TEXT, at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS import_records (
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL, provider TEXT NOT NULL, handle TEXT, matched INTEGER, unmatched INTEGER,
  at TEXT DEFAULT CURRENT_TIMESTAMP
);
`);

const TOPICS=[
  [
    'arrays-hashing',
    'Arrays & Hashing',
    'Lookups, counting, and the art of trading memory for time.',
    12,
    70,
  ],
  ['two-pointers', 'Two Pointers', 'Converging and racing indices across ordered data.', 24, 52],
  [
    'sliding-window',
    'Sliding Window',
    'Maintaining a moving range with incremental updates.',
    22,
    30,
  ],
  [
    'stacks-queues',
    'Stacks & Queues',
    'Order of arrival, monotonic structures, and deferred work.',
    28,
    82,
  ],
  [
    'binary-search',
    'Binary Search',
    'Halving the search space over sorted or monotonic answers.',
    38,
    40,
  ],
  ['linked-lists', 'Linked Lists', 'Pointer surgery, cycles, and in-place rewiring.', 40, 68],
  ['trees', 'Trees', 'Recursion over hierarchies: traversals, depths, and paths.', 52, 56],
  ['tries', 'Tries', 'Prefix trees for words and incremental matching.', 54, 22],
  ['bst', 'Binary Search Trees', 'Ordered trees, in-order invariants, and range queries.', 62, 74],
  ['heaps', 'Heaps', 'Priority queues, top-k, and streaming medians.', 66, 40],
  ['backtracking', 'Backtracking', 'Exhaustive search with pruning over decision trees.', 74, 20],
  ['intervals', 'Intervals', 'Sorting by endpoints, merging, and sweeping.', 78, 62],
  ['greedy', 'Greedy', 'Local choices with provable global outcomes.', 84, 82],
  ['graphs', 'Graphs', 'BFS, DFS, topological order, shortest paths.', 86, 44],
  [
    'dynamic-programming',
    'Dynamic Programming',
    'Overlapping subproblems and optimal substructure.',
    94,
    24,
  ],
  ['bit-manipulation', 'Bit Manipulation', 'XOR tricks, masks, and counting bits.', 10, 40],
];
const LINKS=[
  ['arrays-hashing', 'two-pointers'],
  ['two-pointers', 'sliding-window'],
  ['arrays-hashing', 'stacks-queues'],
  ['two-pointers', 'binary-search'],
  ['two-pointers', 'linked-lists'],
  ['linked-lists', 'trees'],
  ['binary-search', 'trees'],
  ['trees', 'tries'],
  ['trees', 'bst'],
  ['trees', 'heaps'],
  ['trees', 'backtracking'],
  ['heaps', 'intervals'],
  ['intervals', 'greedy'],
  ['trees', 'graphs'],
  ['backtracking', 'graphs'],
  ['backtracking', 'dynamic-programming'],
  ['graphs', 'dynamic-programming'],
  ['arrays-hashing', 'bit-manipulation'],
];

try {
  db.exec("ALTER TABLE content.questions ADD COLUMN origin TEXT NOT NULL DEFAULT 'original'");
  db.exec(
    "UPDATE content.questions SET origin='imported' WHERE source='leetcode' AND (approach IS NULL OR approach='')",
  );
} catch {}
try {
  db.exec('ALTER TABLE content.questions ADD COLUMN rewritten TEXT');
} catch {}
export const freshContent=
  !db.prepare('SELECT COUNT(*) c FROM topics').get().c&&existsSync(SNAPSHOT_FILE);
if (!freshContent&&!db.prepare('SELECT COUNT(*) c FROM topics').get().c) {
  const ins=db.prepare(
    'INSERT INTO topics (slug,name,description,ord,map_x,map_y) VALUES (?,?,?,?,?,?)',
  );
  TOPICS.forEach(([s, n, d, x, y], i) => ins.run(s, n, d, i, x, y));
  const id=(s) => db.prepare('SELECT id FROM topics WHERE slug=?').get(s).id;
  const link=db.prepare('INSERT INTO topic_links (from_id,to_id,kind) VALUES (?,?,?)');
  LINKS.forEach(([a, b]) => link.run(id(a), id(b), 'prereq'));
  seedQuestions(db, id);
}

export const parse=(
  row,
  keys=['tags', 'examples', 'hints', 'related_topics', 'notes', 'templates'],
) => {
  if (!row) return row;
  for (const k of keys)
    if (typeof row[k]==='string') {
      try {
        row[k]=JSON.parse(row[k]);
      } catch {}
    }
  return row;
};

for (const col of [
  'lc_username TEXT',
  'cf_handle TEXT',
  'platform_stats TEXT',
  'onboarded INTEGER DEFAULT 0',
]) {
  try {
    db.exec(`ALTER TABLE users ADD COLUMN ${col}`);
  } catch {}
}

db.exec(`CREATE TABLE IF NOT EXISTS platform_solves (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, source TEXT NOT NULL, slug TEXT NOT NULL, title TEXT,
  first_solved INTEGER, last_solved INTEGER, question_id INTEGER,
  review_due TEXT, review_interval INTEGER DEFAULT 3, reviews INTEGER DEFAULT 0, synced_at TEXT DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, source, slug))`);

for (const col of ['code TEXT', 'code_lang TEXT']) {
  try {
    db.exec(`ALTER TABLE progress ADD COLUMN ${col}`);
  } catch {}
}

for (const t of ['questions', 'variants']) {
  try {
    db.exec(`ALTER TABLE content.${t} ADD COLUMN templates TEXT DEFAULT '{}'`);
  } catch {}
}

db.exec("UPDATE users SET theme='sakura' WHERE theme='atlas' OR theme IS NULL");

for (const col of ['source TEXT', 'slug TEXT', 'title TEXT']) {
  try {
    db.exec(`ALTER TABLE revision_attempts ADD COLUMN ${col}`);
  } catch {}
}

const statements=new Map();
export function prep(sql) {
  let s=statements.get(sql);
  if (!s) {
    if (statements.size>1000) statements.clear();
    s=db.prepare(sql);
    statements.set(sql, s);
  }
  return s;
}
