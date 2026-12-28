import { Router } from 'express';
import { db, prep } from './db.js';
import { requireUser, requireAdmin, isMember } from './auth.js';
import { owns } from './store.js';

const all=(sql, ...p) => prep(sql).all(...p);
const get=(sql, ...p) => prep(sql).get(...p);
const run=(sql, ...p) => prep(sql).run(...p);

db.exec(`CREATE TABLE IF NOT EXISTS content.cosmetics (
  id TEXT PRIMARY KEY, type TEXT NOT NULL CHECK (type IN ('avatar','decoration','title')),
  name TEXT NOT NULL, collection TEXT NOT NULL DEFAULT 'classic', rarity TEXT NOT NULL DEFAULT 'common',
  description TEXT NOT NULL DEFAULT '', unlock TEXT NOT NULL DEFAULT 'free', -- 'free' | 'premium' | 'achievement:<key>'
  price INTEGER NOT NULL DEFAULT 0, published INTEGER NOT NULL DEFAULT 0, ord INTEGER NOT NULL DEFAULT 0
)`);
for (const col of ['avatar_title TEXT', 'crest TEXT']) {
  try {
    db.exec(`ALTER TABLE users ADD COLUMN ${col}`);
  } catch {}
}

export const ACHIEVEMENTS={
  champion: {
    label: 'Be a guild champion',
    test: (u) => !!get('SELECT 1 FROM guild_champions WHERE user_id=? LIMIT 1', u.id),
  },
  challenge_winner: {
    label: 'Win a challenge and verify',
    test: (u) =>
      !!get("SELECT 1 FROM challenge_winners WHERE user_id=? AND status='verified' LIMIT 1", u.id),
  },
  contest_rated: { label: 'Get a LeetCode contest rating', test: (u) => u.lc_rating!=null },
  solved_100: {
    label: 'Solve 100 problems',
    test: (u) =>
      get(
        "SELECT COUNT(*) n FROM progress WHERE user_id=? AND status IN ('solved_independent','solved_hints','mastered')",
        u.id,
      ).n>=100,
  },
  graphs_10: { label: 'Solve 10 graph problems', test: (u) => topicSolved(u, 'graphs')>=10 },
  trees_10: { label: 'Solve 10 tree problems', test: (u) => topicSolved(u, 'trees')>=10 },
  revision_50: {
    label: 'Log 50 clean revisions',
    test: (u) =>
      get("SELECT COUNT(*) n FROM revision_attempts WHERE user_id=? AND outcome='clean'", u.id).n>=
      50,
  },
};
const topicSolved=(u, slug) =>
  get(
    `SELECT COUNT(*) n FROM progress p JOIN questions q ON q.id=p.question_id JOIN topics t ON t.id=q.topic_id
  WHERE p.user_id=? AND t.slug=? AND p.status IN ('solved_independent','solved_hints','mastered')`,
    u.id,
    slug,
  ).n;

const C=(id, type, name, collection, rarity, unlock, price=0, description='') => ({
  id,
  type,
  name,
  collection,
  rarity,
  unlock,
  price,
  description,
});
export const CREW=[
  ['fox', 'Snow fox', 'The Scout', 'Reads the snow for the safe pass. From the Frontier.'],
  [
    'owl',
    'Archivist owl',
    'The Archivist',
    'Knows where every answer is shelved. From the Archive.',
  ],
  ['cat', 'Black cat', 'The Courier', 'Runs word between camps, cat included.'],
  ['crane', 'Crane', 'The Ronin', 'Walks the road ahead and clears it. From the Way.'],
  ['snowman', 'Snowman', 'The Cartographer', 'Draws the map as the crew walks it.'],
  [
    'lucky-cat',
    'Lucky cat',
    'The Lantern-keeper',
    'Keeps a light on for the late climbers. From Sakura.',
  ],
  [
    'ghost',
    'Friendly ghost',
    'The Wisp Guide',
    'Leads lost travellers home by ghost-light. From Hollow Moon.',
  ],
  ['pumpkin', "Jack-o'-lantern", 'The Pumpkin Warden', 'Guards the camp on Hollow Moon nights.'],
  [
    'cauldron',
    'Cauldron',
    'The Alchemist',
    'Brews the crew a fix for every ailment. From Arcanum.',
  ],
  [
    'grimoire',
    'Grimoire',
    'The Spellwright',
    'Writes the charms that open sealed doors. From Arcanum.',
  ],
  [
    'wizard-owl',
    'Owl familiar',
    'The Star Navigator',
    'Steers the crew by the old constellations. From Arcanum.',
  ],
  ['moon', 'Moon', 'The Moon Oracle', 'Reads tomorrow in the eclipse. From Hollow Moon.'],
];
const SEED=[
  ...CREW.slice(0, 6).map(([id, , n, d]) =>
    C(id, 'avatar', n, 'expedition-crew', 'common', 'free', 0, d),
  ),
  ...CREW.slice(6).map(([id, , n, d]) =>
    C(id, 'avatar', n, 'expedition-crew', 'epic', 'premium', 900, d),
  ),
  C('laurel', 'decoration', 'Laurel wreath', 'classic', 'common', 'free'),
  ...[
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
  ].map(([id, n, price]) =>
    C(id, 'decoration', n, 'classic', price>=2400 ? 'epic' : 'rare', 'premium', price),
  ),

  C(
    'imperial-coil',
    'decoration',
    'Imperial Coil',
    'dragon-dynasty',
    'legendary',
    'premium',
    4900,
    'A jade-and-gold dragon coils around you, guarding a glowing pearl.',
  ),
  C(
    'cloudborn',
    'decoration',
    'Cloudborn',
    'dragon-dynasty',
    'epic',
    'premium',
    2900,
    'A young dragon rises from a bank of auspicious clouds.',
  ),
  C(
    'obsidian-wyrm',
    'decoration',
    'Obsidian Wyrm',
    'dragon-dynasty',
    'epic',
    'premium',
    2900,
    'Dark wings, ember-lit edges, a few drifting sparks.',
  ),
  C(
    'moonlit-torii',
    'decoration',
    'Moonlit Torii',
    'japan-after-dark',
    'rare',
    'free',
    0,
    'A lacquered gate frames you under a crescent moon.',
  ),
  C(
    'kitsune-mask',
    'decoration',
    'Kitsune Mask',
    'japan-after-dark',
    'epic',
    'premium',
    1900,
    'A white fox mask with vermilion markings and a silk tassel.',
  ),
  C(
    'yozakura',
    'decoration',
    'Yozakura Branch',
    'japan-after-dark',
    'rare',
    'free',
    0,
    'A night-blossom branch; a few petals drift.',
  ),
  C(
    'mayura',
    'decoration',
    'Mayura',
    'epics-heritage',
    'legendary',
    'premium',
    4900,
    'A peacock fan of teal, gold and indigo eyespots.',
  ),
  C(
    'indigo-mandala',
    'decoration',
    'Indigo Mandala',
    'epics-heritage',
    'epic',
    'premium',
    2400,
    'Layered gold petals on deep indigo.',
  ),
  C(
    'toran-arch',
    'decoration',
    'Toran Arch',
    'epics-heritage',
    'rare',
    'free',
    0,
    'A carved sandstone gateway hung with a mango-leaf toran.',
  ),
  C(
    'nakshatra',
    'decoration',
    'Nakshatra Orbit',
    'epics-heritage',
    'epic',
    'premium',
    2400,
    'A star chart of lunar mansions, planets slowly turning.',
  ),
  C(
    'eclipse',
    'decoration',
    'Eclipse',
    'cosmic-fantasy',
    'legendary',
    'premium',
    3900,
    'You are the moon; the corona flares around you.',
  ),
  C(
    'crystal-spire',
    'decoration',
    'Crystal Spire',
    'cosmic-fantasy',
    'rare',
    'free',
    0,
    'Faceted crystals grow from the frame.',
  ),
  C(
    'graph-walker',
    'decoration',
    'Graph Walker',
    'dev-competitive',
    'rare',
    'free',
    0,
    'A node network; a BFS pulse walks the edges.',
  ),
  C(
    'circuit-trace',
    'decoration',
    'Circuit Trace',
    'dev-competitive',
    'rare',
    'premium',
    1500,
    'Copper traces, pads and a little chip.',
  ),
  C(
    'grandmaster-laurel',
    'decoration',
    'Grandmaster Laurel',
    'dev-competitive',
    'legendary',
    'achievement:contest_rated',
    0,
    'For members with a LeetCode contest rating.',
  ),
  C(
    'collegiate-crest',
    'decoration',
    'Collegiate Crest',
    'campus-legends',
    'rare',
    'free',
    0,
    'Your colours and monogram on a shield. Unofficial: not a college logo.',
  ),
  C(
    'guild-champion',
    'decoration',
    'Guild Champion',
    'campus-legends',
    'legendary',
    'achievement:champion',
    0,
    "For a guild's top four of the month.",
  ),
  C(
    'intercollege-victor',
    'decoration',
    'Inter-college Victor',
    'campus-legends',
    'legendary',
    'achievement:challenge_winner',
    0,
    'For verified challenge winners.',
  ),

  C('title:graph-explorer', 'title', 'Graph Explorer', 'titles', 'rare', 'achievement:graphs_10'),
  C('title:master-of-trees', 'title', 'Master of Trees', 'titles', 'rare', 'achievement:trees_10'),
  C(
    'title:algorithm-architect',
    'title',
    'Algorithm Architect',
    'titles',
    'epic',
    'achievement:solved_100',
  ),
  C(
    'title:revision-keeper',
    'title',
    'Revision Keeper',
    'titles',
    'rare',
    'achievement:revision_50',
  ),
  C(
    'title:guild-champion',
    'title',
    'Guild Champion',
    'titles',
    'legendary',
    'achievement:champion',
  ),
  C(
    'title:challenge-winner',
    'title',
    'Challenge Winner',
    'titles',
    'legendary',
    'achievement:challenge_winner',
  ),
  C(
    'title:contest-climber',
    'title',
    'Contest Climber',
    'titles',
    'epic',
    'achievement:contest_rated',
  ),
];
SEED.forEach((c, i) =>
  run(
    'INSERT OR IGNORE INTO cosmetics (id, type, name, collection, rarity, description, unlock, price, published, ord) VALUES (?,?,?,?,?,?,?,?,1,?)',
    c.id,
    c.type,
    c.name,
    c.collection,
    c.rarity,
    c.description,
    c.unlock,
    c.price,
    i,
  ),
);
for (const [id, old, name, description] of CREW) {
  run(
    "UPDATE cosmetics SET name=?, description=?, collection='expedition-crew', rarity=CASE WHEN unlock='premium' THEN 'epic' ELSE rarity END WHERE id=? AND type='avatar' AND name=?",
    name,
    description,
    id,
    old,
  );
  run('UPDATE store_items SET name=? WHERE id=? AND name=?', name, `avatar:${id}`, old);
}
for (const c of SEED.filter((x) => x.unlock==='premium')) syncStore(c.id);

function storeId(c) {
  return `${c.type==='avatar' ? 'avatar' : 'deco'}:${c.id}`;
}
function syncStore(id) {
  const c=get('SELECT * FROM cosmetics WHERE id=?', id);
  if (!c||c.type==='title') return;
  if (c.unlock==='premium') {
    run(
      `INSERT INTO store_items (id, kind, name, description, price, active, ord) VALUES (?,?,?,?,?,?,?)
      ON CONFLICT (id) DO UPDATE SET price=excluded.price, active=excluded.active, description=CASE WHEN excluded.description <> '' THEN excluded.description ELSE store_items.description END`,
      storeId(c),
      c.type==='avatar' ? 'avatar' : 'deco',
      c.name,
      c.description||'Yours for life.',
      c.price,
      c.published ? 1 : 0,
      50+c.ord,
    );
  } else run('UPDATE store_items SET active=0 WHERE id=?', storeId(c));
}

export function lockReason(user, c) {
  if (!c) return 'unknown';
  if (user.role==='admin') return null;
  if (!c.published) return 'unknown';
  if (c.unlock==='free') return null;
  if (c.unlock==='premium') return owns(user, storeId(c))||isMember(user) ? null : 'premium';
  const key=c.unlock.startsWith('achievement:') ? c.unlock.slice(12) : '';
  return ACHIEVEMENTS[key]?.test(user) ? null : `achievement:${key}`;
}
export const findCosmetic=(id) => get('SELECT * FROM cosmetics WHERE id=?', String(id||''));

const HEX=/^#[0-9a-f]{6}$/i;

export function cleanCrest(b) {
  const c={
    a: HEX.test(b?.a) ? b.a : '#7a1f2b',
    b: HEX.test(b?.b) ? b.b : '#d8b45c',
    m: String(b?.m||'')
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 4),
  };
  return c;
}

export const cosmetics=Router();
cosmetics.get('/', requireUser, (req, res) => {
  const u=req.user,
    admin=u.role==='admin';
  const rows=all(`SELECT * FROM cosmetics ${admin ? '' : 'WHERE published=1'} ORDER BY ord`);
  res.json({
    equipped: {
      avatar: u.avatar||null,
      decoration: u.avatar_deco||null,
      title: u.avatar_title||null,
    },
    crest: u.crest ? JSON.parse(u.crest) : cleanCrest({}),
    achievements: Object.fromEntries(
      Object.entries(ACHIEVEMENTS).map(([k, a]) => [k, { label: a.label, done: a.test(u) }]),
    ),
    items: rows.map((c) => {
      const lock=lockReason(u, c);
      return {
        id: c.id,
        type: c.type,
        name: c.name,
        collection: c.collection,
        rarity: c.rarity,
        description: c.description,
        unlock: c.unlock,
        price: c.price,
        published: !!c.published,
        unlocked: !lock,
        lock,
        store: c.unlock==='premium' ? storeId(c) : null,
      };
    }),
  });
});

cosmetics.put('/equip', requireUser, (req, res) => {
  const type=['avatar', 'decoration', 'title'].includes(req.body?.type) ? req.body.type : null;
  if (!type) return res.status(400).json({ error: 'Unknown cosmetic type.' });
  const col={ avatar: 'avatar', decoration: 'avatar_deco', title: 'avatar_title' }[type];
  const id=req.body?.id??null;
  if (id!==null) {
    const c=findCosmetic(id);
    if (!c||c.type!==type) return res.status(400).json({ error: 'Unknown cosmetic.' });
    const lock=lockReason(req.user, c);
    if (lock)
      return res.status(lock==='unknown' ? 400 : 402).json({
        error:
          lock==='premium'
            ? 'Unlock this in the store, or with Premium.'
            : 'Earn this through its achievement first.',
        lock,
      });
  }
  run(`UPDATE users SET ${col}=? WHERE id=?`, id, req.user.id);
  if (type==='decoration'&&req.body?.crest)
    run(
      'UPDATE users SET crest=? WHERE id=?',
      JSON.stringify(cleanCrest(req.body.crest)),
      req.user.id,
    );
  res.json({ ok: true, [col]: id });
});
cosmetics.put('/crest', requireUser, (req, res) => {
  const c=cleanCrest(req.body);
  run('UPDATE users SET crest=? WHERE id=?', JSON.stringify(c), req.user.id);
  res.json(c);
});

export const cosmeticsAdmin=Router();
cosmeticsAdmin.use((req, res, next) => requireAdmin(req, res, next));
cosmeticsAdmin.get('/', (req, res) =>
  res.json({
    items: all('SELECT * FROM cosmetics ORDER BY published, ord'),
    achievements: Object.fromEntries(Object.entries(ACHIEVEMENTS).map(([k, a]) => [k, a.label])),
  }),
);
cosmeticsAdmin.put('/:id', (req, res) => {
  const c=findCosmetic(req.params.id);
  if (!c) return res.status(404).json({ error: 'Not found.' });
  const unlock=req.body?.unlock??c.unlock;
  if (
    !(
      unlock==='free'||
      unlock==='premium'||
      (unlock.startsWith('achievement:')&&ACHIEVEMENTS[unlock.slice(12)])
    )
  )
    return res.status(400).json({ error: 'Unknown unlock rule.' });
  if (c.type==='title'&&unlock==='premium')
    return res.status(400).json({ error: 'Titles are earned, not sold.' });
  const rupees=
    req.body?.price_rupees!==undefined ? Number(req.body.price_rupees) : c.price/100;
  if (!Number.isFinite(rupees)||rupees<0||rupees>100000)
    return res.status(400).json({ error: 'Price must be between ₹0 and ₹1,00,000.' });
  run(
    'UPDATE cosmetics SET unlock=?, price=?, published=?, name=? WHERE id=?',
    unlock,
    Math.round(rupees*100),
    req.body?.published!==undefined ? (req.body.published ? 1 : 0) : c.published,
    String(req.body?.name??c.name).slice(0, 40),
    c.id,
  );
  syncStore(c.id);
  res.json(findCosmetic(c.id));
});

cosmeticsAdmin.post('/', (req, res) => {
  const id=String(req.body?.id||'')
    .trim()
    .toLowerCase();
  if (!/^[a-z0-9][a-z0-9-]{1,40}$/.test(id)||findCosmetic(id))
    return res
      .status(400)
      .json({ error: 'Use a new lowercase id that matches the art in the code.' });
  const type=['avatar', 'decoration'].includes(req.body?.type) ? req.body.type : 'decoration';
  run(
    "INSERT INTO cosmetics (id, type, name, collection, rarity, description, unlock, price, published, ord) VALUES (?,?,?,?,?,?,'free',0,0,999)",
    id,
    type,
    String(req.body?.name||id).slice(0, 40),
    String(req.body?.collection||'community').slice(0, 30),
    ['common', 'rare', 'epic', 'legendary'].includes(req.body?.rarity) ? req.body.rarity : 'rare',
    String(req.body?.description||'').slice(0, 200),
  );
  res.json(findCosmetic(id));
});
