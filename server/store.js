import { Router } from 'express';
import { db, prep } from './db.js';
import { requireUser, requireAdmin, isMember } from './auth.js';

const all=(sql, ...p) => prep(sql).all(...p);
const get=(sql, ...p) => prep(sql).get(...p);
const run=(sql, ...p) => prep(sql).run(...p);

const KINDS_SQL="CHECK (kind IN ('theme','pack','bundle','avatar','deco'))";
const existing=get("SELECT sql FROM sqlite_master WHERE type='table' AND name='store_items'");
if (existing&&!existing.sql.includes("'avatar'")) {
  db.exec('BEGIN');
  db.exec('ALTER TABLE store_items RENAME TO store_items_old');
  db.exec(`CREATE TABLE store_items (id TEXT PRIMARY KEY, kind TEXT NOT NULL ${KINDS_SQL}, name TEXT NOT NULL, description TEXT NOT NULL DEFAULT '',
    price INTEGER NOT NULL DEFAULT 0, includes TEXT NOT NULL DEFAULT '[]', active INTEGER NOT NULL DEFAULT 1, ord INTEGER NOT NULL DEFAULT 0, created_at TEXT DEFAULT CURRENT_TIMESTAMP)`);
  db.exec('INSERT INTO store_items SELECT * FROM store_items_old');
  db.exec('DROP TABLE store_items_old');
  db.exec('COMMIT');
}
db.exec(`
CREATE TABLE IF NOT EXISTS store_items (
  id TEXT PRIMARY KEY,                    -- 'theme:<id>', 'avatar:<id>', 'deco:<id>', 'pack:<slug>' or 'bundle:<slug>'
  kind TEXT NOT NULL ${KINDS_SQL},
  name TEXT NOT NULL, description TEXT NOT NULL DEFAULT '',
  price INTEGER NOT NULL DEFAULT 0,        -- paise
  includes TEXT NOT NULL DEFAULT '[]',     -- bundle: item ids; pack: question ids
  active INTEGER NOT NULL DEFAULT 1, ord INTEGER NOT NULL DEFAULT 0,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS user_items (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  item_id TEXT NOT NULL, source TEXT NOT NULL DEFAULT 'purchase', at TEXT DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, item_id)
);`);

const DEFAULTS=[
  {
    id: 'theme:hollow',
    kind: 'theme',
    name: 'Hollow Moon',
    description:
      'A happy Halloween night: pumpkin patches, friendly ghosts, bats and a big orange moon.',
    price: 1900,
    ord: 1,
  },
  {
    id: 'theme:arcane',
    kind: 'theme',
    name: 'Arcanum',
    description:
      'A midnight academy of spells: floating candles, glowing potions, sealed grimoires and trials by moonlight.',
    price: 1900,
    ord: 2,
  },
  {
    id: 'bundle:collector',
    kind: 'bundle',
    name: 'Collector',
    description: 'Every premium theme, together.',
    price: 2900,
    ord: 0,
    includes: ['theme:hollow', 'theme:arcane'],
  },
];

const AVATAR_ITEMS=[
  ['ghost', 'The Wisp Guide'],
  ['pumpkin', 'The Pumpkin Warden'],
  ['cauldron', 'The Alchemist'],
  ['grimoire', 'The Spellwright'],
  ['wizard-owl', 'The Star Navigator'],
  ['moon', 'The Moon Oracle'],
];
const DECO_ITEMS=[
  ['dragon', 'Dragon', 1900],
  ['crown', 'Crown', 1500],
  ['pumpkin-vine', 'Pumpkin vine', 900],
  ['sakura-wreath', 'Sakura wreath', 900],
  ['frost', 'Frost', 900],
  ['rune-ring', 'Rune ring', 900],
  ['phoenix', 'Phoenix', 2900],
  ['storm-dragon', 'Storm dragon', 2900],
  ['galaxy', 'Galaxy', 1900],
  ['koi', 'Koi', 1500],
  ['kitsune', 'Kitsune tails', 2400],
];
AVATAR_ITEMS.forEach(([id, name], i) =>
  DEFAULTS.push({
    id: `avatar:${id}`,
    kind: 'avatar',
    name,
    description: 'A premium avatar for your profile. Yours for life.',
    price: 900,
    ord: 20+i,
  }),
);
DECO_ITEMS.forEach(([id, name, price], i) =>
  DEFAULTS.push({
    id: `deco:${id}`,
    kind: 'deco',
    name: `${name} decoration`,
    description: 'Drawn around your avatar wherever it appears. Yours for life.',
    price,
    ord: 40+i,
  }),
);
DEFAULTS.push(
  {
    id: 'bundle:avatars',
    kind: 'bundle',
    name: 'Avatar collection',
    description: 'All six premium avatars.',
    price: 2900,
    ord: 10,
    includes: AVATAR_ITEMS.map(([id]) => `avatar:${id}`),
  },
  {
    id: 'bundle:decorations',
    kind: 'bundle',
    name: 'Decoration collection',
    description: 'Every premium decoration: dragons, phoenix, galaxy and more.',
    price: 7900,
    ord: 11,
    includes: DECO_ITEMS.map(([id]) => `deco:${id}`),
  },
  {
    id: 'bundle:everything',
    kind: 'bundle',
    name: 'Everything',
    description: 'Every premium theme, avatar and decoration. Yours for life.',
    price: 9900,
    ord: 12,
    includes: [
      'theme:hollow',
      'theme:arcane',
      ...AVATAR_ITEMS.map(([id]) => `avatar:${id}`),
      ...DECO_ITEMS.map(([id]) => `deco:${id}`),
    ],
  },
);
for (const d of DEFAULTS)
  run(
    'INSERT OR IGNORE INTO store_items (id, kind, name, description, price, includes, ord) VALUES (?,?,?,?,?,?,?)',
    d.id,
    d.kind,
    d.name,
    d.description,
    d.price,
    JSON.stringify(d.includes||[]),
    d.ord,
  );

for (const d of DEFAULTS)
  if (d.kind==='bundle')
    run('UPDATE store_items SET includes=? WHERE id=?', JSON.stringify(d.includes), d.id);

run("DELETE FROM store_items WHERE id='theme:archive'");
run(
  "UPDATE store_items SET includes=? WHERE id='bundle:collector' AND includes LIKE '%theme:archive%'",
  JSON.stringify(['theme:hollow', 'theme:arcane']),
);

const parse=(i) => ({ ...i, includes: JSON.parse(i.includes||'[]'), active: !!i.active });
export const getItem=(id) => {
  const i=get('SELECT * FROM store_items WHERE id=?', String(id||''));
  return i ? parse(i) : null;
};

export function unlockedItems(user) {
  if (!user) return [];
  if (isMember(user)) return ['*'];
  const owned=all('SELECT item_id FROM user_items WHERE user_id=?', user.id).map(
    (r) => r.item_id,
  );
  const out=new Set(owned);
  for (const id of owned)
    if (id.startsWith('bundle:')) for (const inc of getItem(id)?.includes||[]) out.add(inc);
  return [...out];
}
const has=(list, id) => list.includes('*')||list.includes(id);

export const owns=(user, id) => has(unlockedItems(user), id);

export const themeLocked=(user, theme) =>
  !!get('SELECT 1 FROM store_items WHERE id=?', `theme:${theme}`)&&
  !has(unlockedItems(user), `theme:${theme}`);

export function canOpenPremium(user, questionId) {
  const list=unlockedItems(user);
  if (list.includes('*')) return true;
  return list
    .filter((id) => id.startsWith('pack:'))
    .some((id) => (getItem(id)?.includes||[]).map(Number).includes(Number(questionId)));
}

export const grantItem=(userId, itemId, source='purchase') =>
  run(
    'INSERT OR IGNORE INTO user_items (user_id, item_id, source) VALUES (?,?,?)',
    userId,
    itemId,
    source,
  );

export const store=Router();
store.get('/', requireUser, (req, res) => {
  const unlocked=unlockedItems(req.user);
  const items=all('SELECT * FROM store_items WHERE active=1 ORDER BY ord, created_at').map(parse);
  const names=Object.fromEntries(
    all('SELECT id, name, price FROM store_items').map((i) => [i.id, i]),
  );
  res.json({
    premium: unlocked.includes('*'),
    items: items.map((i) => ({
      ...i,
      unlocked: has(unlocked, i.id),
      owned: unlocked.includes(i.id),

      contents:
        i.kind==='bundle' ? i.includes.map((id) => names[id]?.name).filter(Boolean) : undefined,
      worth:
        i.kind==='bundle'
          ? i.includes.reduce((s, id) => s+(names[id]?.price||0), 0)
          : undefined,
      questions: i.kind==='pack' ? i.includes.length : undefined,
      includes: undefined,
    })),
  });
});

export const storeAdmin=Router();

storeAdmin.use((req, res, next) => requireAdmin(req, res, next));
const ID=/^(theme|avatar|deco|pack|bundle):[a-z0-9][a-z0-9-]{1,40}$/;
function itemBody(b, kind) {
  const name=String(b.name??'')
    .trim()
    .slice(0, 60);
  if (name.length<2) return { error: 'Give the item a name.' };
  const rupees=Number(b.price_rupees);
  if (!Number.isFinite(rupees)||rupees<0||rupees>100000)
    return { error: 'Price must be between ₹0 and ₹1,00,000.' };
  let includes=Array.isArray(b.includes) ? b.includes.slice(0, 200) : [];
  if (kind==='bundle') {
    includes=[...new Set(includes.map(String))].filter(
      (id) => !id.startsWith('bundle:')&&get('SELECT 1 FROM store_items WHERE id=?', id),
    );
    if (includes.length<2) return { error: 'A bundle needs at least two items.' };
  } else if (kind==='pack') {
    includes=[...new Set(includes.map(Number))].filter(
      (id) => Number.isInteger(id)&&get('SELECT 1 FROM questions WHERE id=?', id),
    );
    if (!includes.length) return { error: 'A pack needs at least one question.' };
  } else includes=[];
  return {
    name,
    description: String(b.description??'')
      .trim()
      .slice(0, 300),
    price: Math.round(rupees*100),
    includes: JSON.stringify(includes),
    active: b.active===false ? 0 : 1,
    ord: Math.max(0, Math.min(+b.ord||0, 999)),
  };
}
storeAdmin.get('/', (req, res) =>
  res.json({
    items: all(
      `SELECT s.*, (SELECT COUNT(*) FROM user_items u WHERE u.item_id=s.id AND u.source='purchase') sold FROM store_items s ORDER BY s.ord, s.created_at`,
    ).map(parse),
    questions: all('SELECT id, title FROM questions WHERE premium=1 ORDER BY title'),
  }),
);
storeAdmin.post('/', (req, res) => {
  const id=String(req.body?.id||'')
    .trim()
    .toLowerCase();
  if (!ID.test(id))
    return res.status(400).json({
      error: "Use an id like 'bundle:placement-season', 'pack:graphs' or 'theme:<theme id>'.",
    });
  if (getItem(id)) return res.status(409).json({ error: 'An item with that id already exists.' });
  const kind=id.split(':')[0],
    d=itemBody(req.body||{}, kind);
  if (d.error) return res.status(400).json(d);
  run(
    'INSERT INTO store_items (id, kind, name, description, price, includes, active, ord) VALUES (?,?,?,?,?,?,?,?)',
    id,
    kind,
    d.name,
    d.description,
    d.price,
    d.includes,
    d.active,
    d.ord,
  );
  res.json(getItem(id));
});
storeAdmin.put('/:id', (req, res) => {
  const cur=getItem(req.params.id);
  if (!cur) return res.status(404).json({ error: 'Item not found.' });
  const d=itemBody({ ...cur, price_rupees: cur.price/100, ...req.body }, cur.kind);
  if (d.error) return res.status(400).json(d);
  run(
    'UPDATE store_items SET name=?, description=?, price=?, includes=?, active=?, ord=? WHERE id=?',
    d.name,
    d.description,
    d.price,
    d.includes,
    d.active,
    d.ord,
    cur.id,
  );
  res.json(getItem(cur.id));
});
storeAdmin.post('/grant', (req, res) => {
  const u=get(
    'SELECT id FROM users WHERE email=?',
    String(req.body?.email||'')
      .trim()
      .toLowerCase(),
  );
  const item=getItem(req.body?.item);
  if (!u) return res.status(404).json({ error: 'No account with that email.' });
  if (!item) return res.status(404).json({ error: 'Item not found.' });
  if (req.body?.remove) run('DELETE FROM user_items WHERE user_id=? AND item_id=?', u.id, item.id);
  else grantItem(u.id, item.id, 'grant');
  res.json({ ok: true });
});
