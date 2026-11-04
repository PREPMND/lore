import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const DIR='src/cosmetics/community';
const ID=/^[a-z0-9][a-z0-9-]{1,40}$/;
const LICENSES=['MIT', 'CC-BY-4.0', 'CC0-1.0'];

const BANNED=[
  [/<image\b/i, 'no <image> (draw it as SVG shapes)'],
  [/<foreignObject\b/i, 'no <foreignObject>'],
  [/<script\b/i, 'no <script>'],
  [/<a\b/, 'no links'],
  [/\bhref\s*=/, 'no href'],
  [/\bon[A-Z][a-zA-Z]*\s*=/, 'no event handlers'],
  [/dangerouslySetInnerHTML/, 'no raw HTML'],
  [/url\(\s*['"]?(https?:|data:|\/\/)/i, 'no external or data URLs'],
  [/https?:\/\//, 'no URLs'],
  [/\b(fetch|eval|Function|window|document|localStorage)\b/, 'no browser APIs'],
  [/useEffect|useState|useRef/, 'no hooks: art is a static drawing'],
];

let files=[];
try {
  files=readdirSync(DIR).filter((f) => f.endsWith('.tsx')&&!f.startsWith('_'));
} catch {}
const problems=[];
const ids=new Set();
for (const f of files) {
  const path=join(DIR, f),
    src=readFileSync(path, 'utf8'),
    bad=(m) => problems.push(`${path}: ${m}`);
  const id=f.slice(0,-4);
  if (!ID.test(id)) bad('file name must be lowercase-with-dashes, e.g. snow-leopard.tsx');
  if (ids.has(id)) bad('duplicate id');
  ids.add(id);
  if (statSync(path).size>12_000) bad('keep the file under 12 KB');
  const field=(k) => new RegExp(`\\b${k}:\\s*'([^']*)'`).exec(src)?.[1];
  if (field('id')!==id) bad(`id must be '${id}' (same as the file name)`);
  if (!['avatar', 'decoration'].includes(field('type')))
    bad("type must be 'avatar' or 'decoration'");
  const name=field('name');
  if (!name||name.length>30) bad('name is required, up to 30 characters');
  if (!field('author')) bad('author (your GitHub handle) is required');
  if (!LICENSES.includes(field('license'))) bad(`license must be one of ${LICENSES.join(', ')}`);
  if (!/satisfies CommunityCosmetic/.test(src))
    bad('end the default export with `satisfies CommunityCosmetic`');
  for (const m of src.matchAll(/^import .* from '([^']+)'/gm))
    if (m[1]!=='../format') bad(`only import types from '../format' (found '${m[1]}')`);
  for (const m of src.matchAll(/\bid="([^"]+)"/g))
    if (!m[1].startsWith(`${id}-`))
      bad(`gradient/filter ids must start with '${id}-' (found '${m[1]}')`);
  for (const [re, msg] of BANNED) if (re.test(src)) bad(msg);
}
if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log(`community cosmetics ok (${files.length})`);
