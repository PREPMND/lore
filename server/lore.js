import { Router } from 'express';
import { db } from './db.js';
import { requireAdmin } from './auth.js';

db.exec('CREATE TABLE IF NOT EXISTS content.settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)');

export const LORE_DEFAULTS={
  enabled: true,
  when: 'logged-out',
  title: 'LORE',
  subtitle: 'of the Algorithm',
  tagline: 'Every problem has a story. Learn to read it.',
  perPlay: 8,
  facts: [
    ['c. 1800 BC', 'Babylonian scribes write step-by-step procedures on clay tablets'],
    [
      'c. 500 BC',
      'Pāṇini writes Sanskrit grammar as formal rules, an ancestor of the notation that defines programming languages',
    ],
    ['c. 300 BC', 'Euclid finds the greatest common divisor'],
    ['c. 200 BC', 'Pingala counts poetic metres in binary'],
    ['c. 240 BC', 'Eratosthenes sieves out the prime numbers'],
    ['499', "Aryabhata's kuttaka solves linear equations step by step"],
    ['628', 'Brahmagupta sets out rules for computing with zero'],
    ['c. 700', 'Virahanka finds the numbers we now call Fibonacci, centuries before Fibonacci'],
    ['c. 820', 'al-Khwarizmi gives the algorithm its name'],
    ['1150', "Bhāskara II's chakravala method cracks Pell's equation"],
    ['c. 1400', 'Madhava of Sangamagrama sums infinite series for π'],
    ['1843', 'Ada Lovelace writes the first program'],
    ['1936', 'Turing defines what can be computed'],
    ['1945', 'von Neumann sorts by merging'],
    ['1956', 'Dijkstra finds the shortest path in twenty minutes'],
    ['1959', 'Hoare invents Quicksort'],
    ['1962', 'Ford and Fulkerson push flow through networks'],
    ['1968', 'Knuth begins The Art of Computer Programming'],
    ['1970', 'Bayer and McCreight invent the B-tree that powers databases'],
    ['1998', 'PageRank ranks the web with a random walk'],
  ],
};

export function getLore() {
  const row=db.prepare("SELECT value FROM settings WHERE key='lore'").get();
  return row ? { ...LORE_DEFAULTS, ...JSON.parse(row.value) } : LORE_DEFAULTS;
}

function clean(b) {
  const s=(v, n, d) => {
    const t=String(v??'')
      .trim()
      .slice(0, n);
    return t||d;
  };
  const facts=(Array.isArray(b.facts) ? b.facts : [])
    .slice(0, 80)
    .map((f) => [s(f?.[0], 20, ''), s(f?.[1], 140, '')])
    .filter(([y, l]) => y&&l);
  if (facts.length<3) return { error: 'Keep at least three facts.' };
  return {
    enabled: b.enabled!==false,
    when: b.when==='first' ? 'first' : 'logged-out',
    title: s(b.title, 16, LORE_DEFAULTS.title),
    subtitle: s(b.subtitle, 40, LORE_DEFAULTS.subtitle),
    tagline: s(b.tagline, 120, LORE_DEFAULTS.tagline),
    perPlay: Math.min(Math.max(parseInt(b.perPlay)||8, 3), 12),
    facts,
  };
}

export const lore=Router();
lore.get('/', (req, res) => res.json(getLore()));

export const loreAdmin=Router();
loreAdmin.use((req, res, next) => requireAdmin(req, res, next));
loreAdmin.get('/', (req, res) => res.json(getLore()));
loreAdmin.put('/', (req, res) => {
  const v=clean(req.body||{});
  if (v.error) return res.status(400).json(v);
  db.prepare(
    "INSERT INTO settings (key, value) VALUES ('lore', ?) ON CONFLICT (key) DO UPDATE SET value=excluded.value",
  ).run(JSON.stringify(v));
  res.json(v);
});
loreAdmin.post('/reset', (req, res) => {
  db.prepare("DELETE FROM settings WHERE key='lore'").run();
  res.json(LORE_DEFAULTS);
});
