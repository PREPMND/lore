import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { prep } from './db.js';
import { appUrl } from './mail.js';
import { matchGuess } from './patterns.js';
import { PLANS } from './premium.js';

const all=(sql, ...p) => prep(sql).all(...p);
const get=(sql, ...p) => prep(sql).get(...p);
const env=(k, d='') => (process.env[k]||d).trim();
const KEY=`${process.env.JWT_SECRET||'dev-only-secret-change-me'}:public-drill`;
const SECONDS=60,
  DRILL=3;

const pool=() =>
  all(
    `SELECT MIN(v.id) id, v.title, v.updated_at, q.id question_id FROM variants v JOIN questions q ON q.id=v.question_id
    WHERE v.status='published' AND q.status='published' AND COALESCE(q.premium,0)=0 AND q.pattern_id IS NOT NULL
    GROUP BY q.id ORDER BY q.id LIMIT ?`,
    Math.max(DRILL,+env('PUBLIC_SCENARIOS', '40')||40),
  );
const reveal=(variantId) => {
  const r=get(
    `SELECT v.*, q.difficulty, p.name pattern, p.summary, p.aliases, p.family, p.id pattern_id, t.name topic
    FROM variants v JOIN questions q ON q.id=v.question_id JOIN content.patterns p ON p.id=q.pattern_id LEFT JOIN topics t ON t.id=q.topic_id WHERE v.id=?`,
    variantId,
  );
  return r&&{ ...r, aliases: JSON.parse(r.aliases) };
};

export const publicApi=Router();

publicApi.get('/site', (req, res) =>
  res.json({
    owner: env('LEGAL_NAME'),
    email: env('CONTACT_EMAIL'),
    phone: env('CONTACT_PHONE'),
    address: env('CONTACT_ADDRESS'),
    plans: Object.entries(PLANS).map(([id, p]) => ({
      id,
      label: p.label,
      days: p.days,
      amount: p.amount,
    })),
    questions: get("SELECT COUNT(*) n FROM questions WHERE status='published'").n,
    scenarios: get("SELECT COUNT(*) n FROM variants WHERE status='published'").n,
    patterns: get('SELECT COUNT(*) n FROM content.patterns').n,
  }),
);

publicApi.post('/drill', (req, res) => {
  const picks=pool()
    .map((v) => [Math.random(), v])
    .sort((a, b) => a[0]-b[0])
    .slice(0, DRILL)
    .map(([, v]) => v);
  if (picks.length<DRILL)
    return res.status(409).json({ error: 'The free drill is not ready yet.' });
  res.json({
    seconds: SECONDS,
    items: picks.map((p) => {
      const v=get('SELECT id, title, scenario, statement FROM variants WHERE id=?', p.id);
      return {
        token: jwt.sign({ v: v.id }, KEY, { expiresIn: '30m' }),
        title: v.title,
        scenario: v.scenario,
        statement: v.statement,
      };
    }),
  });
});

publicApi.post('/drill/answer', (req, res) => {
  let id;
  try {
    id=jwt.verify(String(req.body?.token||''), KEY, { algorithms: ['HS256'] }).v;
  } catch {
    return res.status(400).json({ error: 'This drill has expired. Start a new one.' });
  }
  const r=reveal(id);
  if (!r) return res.status(404).json({ error: 'That scenario is no longer available.' });
  const guess=String(req.body?.guess||'')
    .trim()
    .slice(0, 200);
  res.json({
    verdict: guess
      ? matchGuess(guess, {
          id: r.pattern_id,
          name: r.pattern,
          family: r.family,
          aliases: r.aliases,
        })||'off'
      : 'timeout',
    pattern: r.pattern,
    summary: r.summary,
    topic: r.topic,
  });
});

const esc=(s) =>
  String(s??'').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const prose=(s) =>
  esc(s)
    .split(/\n{2,}/)
    .map(
      (p) =>
        `<p>${p
          .replace(/`([^`]+)`/g, '<code>$1</code>')
          .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
          .replace(/\n/g, '<br>')}</p>`,
    )
    .join('');
const list=(v) => {
  try {
    const a=JSON.parse(v||'[]');
    return Array.isArray(a) ? a : [];
  } catch {
    return [];
  }
};
export const slugOf=(v) =>
  `${
    String(v.title)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 70)||'scenario'
  }-${v.id}`;

const STYLE=`:root{color-scheme:dark}*{box-sizing:border-box}body{margin:0;background:#181326;color:#efe9f7;font:500 17px/1.65 system-ui,sans-serif}
main,header,footer{max-width:760px;margin:auto;padding:20px}header{display:flex;justify-content:space-between;align-items:center;gap:12px}a{color:#ffb3cb}
h1{font:700 clamp(28px,6vw,42px)/1.15 Georgia,serif;margin:12px 0}h2{font:700 22px Georgia,serif;margin:28px 0 8px}code{background:#2b2342;padding:1px 6px;border-radius:5px;overflow-wrap:anywhere}
pre{background:#110d1d;border:1px solid #3a3056;border-radius:12px;padding:14px;white-space:pre-wrap;overflow-wrap:anywhere}blockquote{margin:0;padding:4px 18px;border-left:3px solid #f2c46b;color:#d8cfe8}
.btn{display:inline-block;background:#f2c46b;color:#231a08;font-weight:700;text-decoration:none;padding:10px 20px;border-radius:999px}.mute{color:#b5a9cc;font-size:15px}
details{border:1px solid #3a3056;border-radius:12px;padding:12px 16px;margin:14px 0}summary{cursor:pointer;font-weight:700}ul.list{list-style:none;padding:0}ul.list li{border-bottom:1px solid #322849;padding:12px 0}`;

const page=({
  title,
  description,
  path,
  body,
}) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(description)}"><link rel="canonical" href="${esc(appUrl()+path)}">
<meta property="og:type" content="article"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}"><meta property="og:url" content="${esc(appUrl()+path)}"><meta name="twitter:card" content="summary">
<style>${STYLE}</style></head><body><header><a href="/"><b>DSA Expedition</b></a><a class="btn" href="/login?new=1">Start free</a></header><main>${body}</main>
<footer class="mute"><a href="/practice">All practice scenarios</a> · <a href="/terms">Terms</a> · <a href="/privacy">Privacy</a> · <a href="/contact">Contact</a><br>Original practice material. Not affiliated with LeetCode or any company.</footer></body></html>`;
const html=(res, body, status=200) =>
  res
    .status(status)
    .set({
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': status===200 ? 'public, max-age=300, s-maxage=3600' : 'no-store',
    })
    .send(body);

export const publicPages=Router();

publicPages.get('/practice', (req, res) =>
  html(
    res,
    page({
      title: 'OA-style DSA practice scenarios, free to read',
      description:
        'Original coding-assessment style problems: realistic stories, exact signatures, strict constraints. Guess the pattern, then check.',
      path: '/practice',
      body: `<h1>Practice scenarios</h1><p>Online assessments hide a familiar pattern inside a long story. Read one, name the pattern, then check yourself.</p><p><a class="btn" href="/#drill">Try the one-minute drill</a></p><ul class="list">${pool()
        .map((v) => `<li><a href="/practice/${slugOf(v)}">${esc(v.title)}</a></li>`)
        .join('')}</ul>`,
    }),
  ),
);

publicPages.get('/practice/:slug', (req, res) => {
  const id=Number(/-(\d+)$/.exec(req.params.slug)?.[1]);
  const open=pool();
  const at=open.findIndex((v) => v.id===id);
  if (at<0)
    return html(
      res,
      page({
        title: 'Scenario not found',
        description: 'This scenario is not public.',
        path: '/practice',
        body: '<h1>Scenario not found</h1><p><a href="/practice">See all practice scenarios</a></p>',
      }),
      404,
    );
  if (req.params.slug!==slugOf(open[at]))
    return res.redirect(301, `/practice/${slugOf(open[at])}`);
  const v=reveal(id),
    next=open[(at+1)%open.length];
  const ex=list(v.examples)
    .map(
      (e, i) =>
        `<h2>Example ${i+1}</h2><pre>Input: ${esc(e.input)}\nOutput: ${esc(e.output)}${e.explain ? `\n\n${esc(e.explain)}` : ''}</pre>`,
    )
    .join('');
  const hints=list(v.hints)
    .map((h, i) => `<details><summary>Hint ${i+1}</summary>${prose(h)}</details>`)
    .join('');
  html(
    res,
    page({
      title: `${v.title}: OA-style practice problem`,
      description: String(v.scenario).replace(/\s+/g, ' ').slice(0, 155),
      path: `/practice/${slugOf(v)}`,
      body: `<p class="mute">Practice scenario · ${esc(v.difficulty)}</p><h1>${esc(v.title)}</h1><blockquote>${prose(v.scenario)}</blockquote><h2>Your task</h2>${prose(v.statement)}<h2>Input and output</h2>${prose(v.io_desc)}${ex}${v.constraints ? `<h2>Constraints</h2>${prose(v.constraints)}` : ''}${hints}
<details><summary>Which pattern is this?</summary><p><b>${esc(v.pattern)}</b></p><p>${esc(v.summary)}</p></details>
<p><a class="btn" href="/login?new=1">Solve it with an editor and revision plan</a></p><p>Next: <a href="/practice/${slugOf(next)}">${esc(next.title)}</a></p>`,
    }),
  );
});

publicPages.get('/robots.txt', (req, res) =>
  res
    .type('text/plain')
    .send(`User-agent: *\nDisallow: /api/\nAllow: /\n\nSitemap: ${appUrl()}/sitemap.xml\n`),
);
publicPages.get('/sitemap.xml', (req, res) => {
  const urls=['/', '/practice', '/terms', '/privacy', '/refunds', '/contact'].map((u) => [
    u,
    null,
  ]);
  for (const v of pool())
    urls.push([`/practice/${slugOf(v)}`, String(v.updated_at||'').slice(0, 10)]);
  res
    .type('application/xml')
    .set('Cache-Control', 'public, max-age=3600')
    .send(
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls
        .map(
          ([u, d]) =>
            `<url><loc>${esc(appUrl()+u)}</loc>${d ? `<lastmod>${d}</lastmod>` : ''}</url>`,
        )
        .join('')}</urlset>`,
    );
});
