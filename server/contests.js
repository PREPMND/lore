import { Router } from 'express';
import { createHash, randomBytes } from 'node:crypto';
import { db, prep } from './db.js';
import { requireUser } from './auth.js';
import { lcGraphql } from './providers.js';
import { appUrl, sendMail, actionEmail } from './mail.js';

const all=(sql, ...p) => prep(sql).all(...p);
const get=(sql, ...p) => prep(sql).get(...p);
const run=(sql, ...p) => prep(sql).run(...p);
const sha=(t) => createHash('sha256').update(t).digest('hex');

db.exec(`CREATE TABLE IF NOT EXISTS contests (
  site TEXT NOT NULL, id TEXT NOT NULL, name TEXT NOT NULL, kind TEXT NOT NULL DEFAULT '', start_at INTEGER NOT NULL, duration_s INTEGER NOT NULL, url TEXT NOT NULL,
  estimated INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (site, id)
);
CREATE INDEX IF NOT EXISTS contests_start ON contests(start_at);
CREATE TABLE IF NOT EXISTS contest_sources (
  site TEXT PRIMARY KEY, tried_at INTEGER, ok_at INTEGER, etag TEXT, error TEXT
);
CREATE TABLE IF NOT EXISTS user_contests (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, site TEXT NOT NULL, contest_id TEXT NOT NULL, name TEXT NOT NULL,
  at INTEGER NOT NULL, rank INTEGER, old_rating INTEGER, new_rating INTEGER, PRIMARY KEY (user_id, site, contest_id)
);
CREATE TABLE IF NOT EXISTS cf_attempts (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, contest_id INTEGER NOT NULL, idx TEXT NOT NULL, name TEXT NOT NULL,
  rating INTEGER, tags TEXT NOT NULL DEFAULT '[]', solved INTEGER NOT NULL DEFAULT 0, in_contest INTEGER NOT NULL DEFAULT 0, at INTEGER NOT NULL,
  PRIMARY KEY (user_id, contest_id, idx)
);
CREATE TABLE IF NOT EXISTS cf_problems (
  contest_id INTEGER NOT NULL, idx TEXT NOT NULL, name TEXT NOT NULL, rating INTEGER, tags TEXT NOT NULL DEFAULT '[]', PRIMARY KEY (contest_id, idx)
);
CREATE INDEX IF NOT EXISTS cf_problems_rating ON cf_problems(rating);
CREATE TABLE IF NOT EXISTS calendar_tokens (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, token_hash TEXT NOT NULL UNIQUE, sites TEXT NOT NULL DEFAULT 'cf,cc,at,lc', created_at TEXT DEFAULT CURRENT_TIMESTAMP
);`);
for (const col of [
  'at_handle TEXT',
  'contest_digest INTEGER DEFAULT 0',
  'contest_synced_at TEXT',
]) {
  try {
    db.exec(`ALTER TABLE users ADD COLUMN ${col}`);
  } catch {}
}

export const SITES={
  cf: { name: 'Codeforces', every: 3*3600 },
  cc: { name: 'CodeChef', every: 3*3600 },
  at: { name: 'AtCoder', every: 12*3600 },
  lc: { name: 'LeetCode', every: 6*3600 },
};
const now=() => Math.floor(Date.now()/1000);

async function getJson(url, { etag, headers={} }={}) {
  const r=await fetch(url, {
    signal: AbortSignal.timeout(20000),
    headers: {
      'user-agent': 'DSA-Expedition contest calendar',
      accept: 'application/json',
      ...(etag ? { 'if-none-match': etag } : {}),
      ...headers,
    },
  });
  if (r.status===304) return { notModified: true };
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return { body: await r.json(), etag: r.headers.get('etag') };
}

async function atUpcoming() {
  const r=await fetch('https://atcoder.jp/contests/?lang=en', {
    signal: AbortSignal.timeout(20000),
    headers: { 'user-agent': 'DSA-Expedition contest calendar' },
  });
  if (!r.ok) throw new Error('AtCoder '+r.status);
  const html=(await r.text()).split('contest-table-upcoming')[1]?.split('</table>')[0]||'';
  const out=[];
  for (const row of html.split('<tr>').slice(2)) {
    const t=/<time[^>]*>([^<]+)<\/time>/.exec(row)?.[1];
    const a=/href="\/contests\/([a-z0-9_-]+)">([^<]+)<\/a>/.exec(row);
    const d=/>(\d+):(\d\d)<\/td>/.exec(row);
    if (!t||!a) continue;
    const at=Math.floor(
      Date.parse(t.replace(' ', 'T').replace(/([+-]\d\d)(\d\d)$/, '$1:$2'))/1000,
    );
    if (!(at>0)) continue;
    out.push({
      id: a[1],
      name: a[2].trim(),
      kind: a[1].replace(/d+$/, ''),
      start_at: at,
      duration_s: d ? (+d[1]*60+ +d[2])*60 : 0,
      url: `https://atcoder.jp/contests/${a[1]}`,
    });
  }
  return out;
}

const FETCH={
  async cf() {
    const { body }=await getJson('https://codeforces.com/api/contest.list?gym=false');
    if (body?.status!=='OK') throw new Error(body?.comment||'bad reply');
    return body.result
      .filter((c) => c.startTimeSeconds)
      .map((c) => ({
        id: String(c.id),
        name: c.name,
        kind: /Div\. 1 \+ 2|Global/.test(c.name)
          ? 'div12'
          : /Div\. 1/.test(c.name)
            ? 'div1'
            : /Div\. 3/.test(c.name)
              ? 'div3'
              : /Div\. 4/.test(c.name)
                ? 'div4'
                : /Educational|Div\. 2/.test(c.name)
                  ? 'div2'
                  : '',
        start_at: c.startTimeSeconds,
        duration_s: c.durationSeconds,
        url: `https://codeforces.com/contests/${c.id}`,
      }));
  },
  async cc() {
    const { body }=await getJson(
      'https://www.codechef.com/api/list/contests/all?sort_by=START&sorting_order=asc&offset=0&mode=all',
    );
    const list=[...(body?.present_contests||[]), ...(body?.future_contests||[])];
    if (!Array.isArray(body?.future_contests)) throw new Error('unexpected reply');
    return list.map((c) => ({
      id: c.contest_code,
      name: c.contest_name,
      kind: /Starters/i.test(c.contest_name) ? 'starters' : '',
      start_at: Math.floor(Date.parse(c.contest_start_date_iso)/1000),
      duration_s: (+c.contest_duration||0)*60,
      url: `https://www.codechef.com/${c.contest_code}`,
    }));
  },
  async at(etag) {
    const soon=await atUpcoming().catch(() => []);
    const r=await getJson('https://kenkoooo.com/atcoder/resources/contests.json', { etag });
    if (r.notModified) return { notModified: true, list: soon };
    const from=now()-30*86400;
    return {
      etag: r.etag,
      list: r.body
        .filter((c) => c.start_epoch_second>=from)
        .map((c) => ({
          id: c.id,
          name: c.title,
          kind: c.id.replace(/\d+$/, ''),
          start_at: c.start_epoch_second,
          duration_s: c.duration_second,
          url: `https://atcoder.jp/contests/${c.id}`,
        }))
        .concat(soon.filter((u) => !r.body.some((c) => c.id===u.id))),
    };
  },
  async lc() {
    try {
      const d=await lcGraphql('{ upcomingContests { title titleSlug startTime duration } }', {});
      if (Array.isArray(d?.upcomingContests)&&d.upcomingContests.length)
        return d.upcomingContests.map((c) => ({
          id: c.titleSlug,
          name: c.title,
          kind: /biweekly/i.test(c.titleSlug) ? 'biweekly' : 'weekly',
          start_at: c.startTime,
          duration_s: c.duration,
          url: `https://leetcode.com/contest/${c.titleSlug}`,
        }));
    } catch {}
    const d=new Date(),
      out=[];
    d.setUTCHours(2, 30, 0, 0);
    d.setUTCDate(d.getUTCDate()+((7-d.getUTCDay())%7));
    if (d.getTime()<Date.now()) d.setUTCDate(d.getUTCDate()+7);
    for (let i=0; i<3; i++) {
      const t=Math.floor(d.getTime()/1000)+i*7*86400;
      out.push({
        id: `weekly-${t}`,
        name: 'LeetCode Weekly Contest',
        kind: 'weekly',
        start_at: t,
        duration_s: 5400,
        url: 'https://leetcode.com/contest/',
        estimated: 1,
      });
    }
    return out;
  },
};

const putContest=db.prepare(
  'INSERT OR REPLACE INTO contests (site, id, name, kind, start_at, duration_s, url, estimated) VALUES (?,?,?,?,?,?,?,?)',
);
async function refreshSite(site) {
  const src=get('SELECT * FROM contest_sources WHERE site=?', site)||{};
  run(
    'INSERT INTO contest_sources (site, tried_at) VALUES (?,?) ON CONFLICT(site) DO UPDATE SET tried_at=excluded.tried_at',
    site,
    now(),
  );
  try {
    let out=await FETCH[site](src.etag);
    let etag=src.etag||null;
    if (out?.notModified) {
      for (const c of out.list||[])
        putContest.run(site, c.id, c.name, c.kind||'', c.start_at, c.duration_s||0, c.url, 0);
      run('UPDATE contest_sources SET ok_at=?, error=NULL WHERE site=?', now(), site);
      return;
    }
    if (!Array.isArray(out)) {
      etag=out.etag;
      out=out.list;
    }
    db.exec('BEGIN');
    try {
      run('DELETE FROM contests WHERE site=? AND start_at>?', site, now()-14*86400);
      for (const c of out)
        if (c.id&&c.name&&c.start_at>0)
          putContest.run(
            site,
            c.id,
            c.name,
            c.kind||'',
            c.start_at,
            c.duration_s||0,
            c.url,
            c.estimated||0,
          );
      run('DELETE FROM contests WHERE start_at<?', now()-30*86400);
      db.exec('COMMIT');
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    }
    run('UPDATE contest_sources SET ok_at=?, etag=?, error=NULL WHERE site=?', now(), etag, site);
  } catch (e) {
    run('UPDATE contest_sources SET error=? WHERE site=?', String(e.message).slice(0, 120), site);
  }
}

let busy=false;
export async function refreshContests(force=false) {
  if (busy) return;
  busy=true;
  try {
    for (const site of Object.keys(SITES)) {
      const s=get('SELECT tried_at FROM contest_sources WHERE site=?', site);
      if (force||!s?.tried_at||now()-s.tried_at>=SITES[site].every) {
        await refreshSite(site);
        await new Promise((r) => setTimeout(r, 1200));
      }
    }
    const p=get("SELECT tried_at FROM contest_sources WHERE site='cf-problems'");
    if (force||!p?.tried_at||now()-p.tried_at>=24*3600) await refreshCfProblems();
  } finally {
    busy=false;
  }
}
async function refreshCfProblems() {
  run(
    "INSERT INTO contest_sources (site, tried_at) VALUES ('cf-problems',?) ON CONFLICT(site) DO UPDATE SET tried_at=excluded.tried_at",
    now(),
  );
  try {
    const { body }=await getJson('https://codeforces.com/api/problemset.problems');
    if (body?.status!=='OK') throw new Error('bad reply');
    const put=db.prepare(
      'INSERT OR REPLACE INTO cf_problems (contest_id, idx, name, rating, tags) VALUES (?,?,?,?,?)',
    );
    db.exec('BEGIN');
    for (const p of body.result.problems)
      if (p.contestId)
        put.run(p.contestId, p.index, p.name, p.rating??null, JSON.stringify(p.tags||[]));
    db.exec('COMMIT');
    run("UPDATE contest_sources SET ok_at=?, error=NULL WHERE site='cf-problems'", now());
  } catch (e) {
    try {
      db.exec('ROLLBACK');
    } catch {}
    run(
      "UPDATE contest_sources SET error=? WHERE site='cf-problems'",
      String(e.message).slice(0, 120),
    );
  }
}

if (process.env.CONTESTS_FETCH!=='0') {
  setTimeout(() => refreshContests().catch(() => {}), 15000).unref();
  setInterval(() => refreshContests().catch(() => {}), 30*60e3).unref();
  setInterval(
    () => sendDigests().catch((e) => console.error('digest', e.message)),
    15*60e3,
  ).unref();
}

async function cfCall(path) {
  const { body }=await getJson(`https://codeforces.com/api/${path}`);
  if (body?.status!=='OK') throw new Error(body?.comment||'Codeforces returned an error.');
  return body.result;
}
async function syncUser(u) {
  const errors={},
    put=db.prepare(
      'INSERT OR REPLACE INTO user_contests (user_id, site, contest_id, name, at, rank, old_rating, new_rating) VALUES (?,?,?,?,?,?,?,?)',
    );
  if (u.cf_handle) {
    try {
      const h=encodeURIComponent(u.cf_handle);
      const rating=await cfCall(`user.rating?handle=${h}`);
      await new Promise((r) => setTimeout(r, 600));
      const subs=await cfCall(`user.status?handle=${h}&from=1&count=10000`);
      const seen=new Map();
      for (const s of subs) {
        const p=s.problem;
        if (!p?.contestId) continue;
        const k=`${p.contestId}/${p.index}`,
          prev=seen.get(k);
        const inContest=
          s.author?.participantType==='CONTESTANT'||
          s.author?.participantType==='OUT_OF_COMPETITION';
        seen.set(k, {
          contest_id: p.contestId,
          idx: p.index,
          name: p.name,
          rating: p.rating??null,
          tags: JSON.stringify(p.tags||[]),
          solved: (prev?.solved||0)|(s.verdict==='OK' ? 1 : 0),
          in_contest: (prev?.in_contest||0)|(inContest ? 1 : 0),
          at: Math.min(prev?.at??Infinity, s.creationTimeSeconds),
        });
      }
      const putA=db.prepare(
        'INSERT OR REPLACE INTO cf_attempts (user_id, contest_id, idx, name, rating, tags, solved, in_contest, at) VALUES (?,?,?,?,?,?,?,?,?)',
      );
      db.exec('BEGIN');
      for (const r of rating)
        put.run(
          u.id,
          'cf',
          String(r.contestId),
          r.contestName,
          r.ratingUpdateTimeSeconds,
          r.rank,
          r.oldRating,
          r.newRating,
        );
      for (const a of seen.values())
        putA.run(u.id, a.contest_id, a.idx, a.name, a.rating, a.tags, a.solved, a.in_contest, a.at);
      db.exec('COMMIT');
    } catch (e) {
      try {
        db.exec('ROLLBACK');
      } catch {}
      errors.codeforces=e.message;
    }
  }
  if (u.at_handle) {
    try {
      const { body }=await getJson(
        `https://atcoder.jp/users/${encodeURIComponent(u.at_handle)}/history/json`,
      );
      if (!Array.isArray(body)) throw new Error('AtCoder returned an unexpected reply.');
      for (const r of body)
        if (r.IsRated)
          put.run(
            u.id,
            'at',
            r.ContestScreenName.split('.')[0],
            r.ContestName,
            Math.floor(Date.parse(r.EndTime)/1000),
            r.Place,
            r.OldRating,
            r.NewRating,
          );
    } catch (e) {
      errors.atcoder=e.message;
    }
  }
  if (u.lc_username) {
    try {
      const d=await lcGraphql(
        'query($u:String!){ userContestRankingHistory(username:$u){ attended rating ranking contest { title startTime } } }',
        { u: u.lc_username },
      );
      let prev=1500;
      for (const r of d?.userContestRankingHistory||[]) {
        if (!r.attended) continue;
        const next=Math.round(r.rating);
        put.run(
          u.id,
          'lc',
          r.contest.title.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
          r.contest.title,
          r.contest.startTime,
          r.ranking,
          prev,
          next,
        );
        prev=next;
      }
    } catch (e) {
      errors.leetcode=e.message;
    }
  }
  run("UPDATE users SET contest_synced_at=datetime('now') WHERE id=?", u.id);
  return errors;
}

const DIFF=(r) => (r==null ? 'Medium' : r<1400 ? 'Easy' : r<2000 ? 'Medium' : 'Hard');
const cfUrl=(c, i) => `https://codeforces.com/problemset/problem/${c}/${i}`;
const comfort=(uid) => {
  const r=get(
    "SELECT new_rating FROM user_contests WHERE user_id=? AND site='cf' ORDER BY at DESC LIMIT 1",
    uid,
  )?.new_rating;
  if (r) return r;
  const s=all(
    'SELECT rating FROM cf_attempts WHERE user_id=? AND solved=1 AND rating IS NOT NULL ORDER BY rating',
    uid,
  );
  return s.length ? s[Math.floor(s.length*0.7)].rating : 1200;
};

function picks(uid) {
  const level=comfort(uid);
  const solved=new Set(
    all('SELECT contest_id, idx FROM cf_attempts WHERE user_id=? AND solved=1', uid).map(
      (r) => `${r.contest_id}/${r.idx}`,
    ),
  );
  const fresh=(p) => !solved.has(`${p.contest_id}/${p.idx}`);
  const item=(p, section, reason) => ({
    id: `cf-${p.contest_id}-${p.idx}`,
    title: `${p.contest_id}${p.idx} · ${p.name}`,
    difficulty: DIFF(p.rating),
    topic: section,
    reason,
    href: cfUrl(p.contest_id, p.idx),
  });
  const entered=all(
    "SELECT contest_id, name FROM user_contests WHERE user_id=? AND site='cf' ORDER BY at DESC LIMIT 40",
    uid,
  );
  const upsolve=[];
  for (const c of entered) {
    const ps=all(
      'SELECT * FROM cf_problems WHERE contest_id=? AND rating IS NOT NULL ORDER BY rating',
      +c.contest_id,
    ).filter(fresh);
    for (const p of ps) upsolve.push({ p, c, gap: p.rating-level });
  }
  upsolve.sort((a, b) => (a.gap<0)-(b.gap<0)||Math.abs(a.gap)-Math.abs(b.gap));
  const tagStats=new Map();
  for (const a of all('SELECT tags, solved FROM cf_attempts WHERE user_id=?', uid))
    for (const t of JSON.parse(a.tags)) {
      const s=tagStats.get(t)||{ tried: 0, solved: 0 };
      s.tried++;
      s.solved+=a.solved;
      tagStats.set(t, s);
    }
  const weakTags=[...tagStats]
    .filter(([, s]) => s.tried>=4)
    .map(([t, s]) => ({ t, rate: s.solved/s.tried, tried: s.tried }))
    .sort((a, b) => a.rate-b.rate)
    .slice(0, 3);
  const weak=[];
  for (const w of weakTags) {
    const ps=all(
      'SELECT * FROM cf_problems WHERE rating BETWEEN ? AND ? AND tags LIKE ? ORDER BY (contest_id*31+rating)%97 LIMIT 12',
      level-100,
      level+200,
      `%"${w.t}"%`,
    ).filter(fresh);
    for (const p of ps.slice(0, 3))
      weak.push(
        item(
          p,
          'Weak topic',
          `Weak topic: ${w.t} (${Math.round(w.rate*100)}% solved) · rated ${p.rating}`,
        ),
      );
  }
  const step=all(
    'SELECT * FROM cf_problems WHERE rating BETWEEN ? AND ? ORDER BY (contest_id*17+rating)%89 LIMIT 30',
    level+100,
    level+300,
  )
    .filter(fresh)
    .slice(0, 8)
    .map((p) =>
      item(p, 'Next level', `Next step: rated ${p.rating}, a little above your ${level}`),
    );
  return {
    level,
    weakTags,
    upsolve: upsolve
      .slice(0, 10)
      .map(({ p, c }) =>
        item(
          p,
          'Upsolve',
          `Upsolve from ${c.name.replace(/Codeforces Round /, 'Round ')} · rated ${p.rating}`,
        ),
      ),
    weak,
    step,
  };
}

function warmup(uid, level) {
  const next=get(
    'SELECT * FROM contests WHERE start_at BETWEEN ? AND ? ORDER BY start_at LIMIT 1',
    now(),
    now()+36*3600,
  );
  if (!next) return null;
  if (next.site==='lc') {
    const qs=all(
      `SELECT q.id, q.difficulty, t.name topic, (SELECT v.title FROM variants v WHERE v.question_id=q.id AND v.status='published' ORDER BY v.id LIMIT 1) title
      FROM questions q LEFT JOIN topics t ON t.id=q.topic_id LEFT JOIN progress p ON p.question_id=q.id AND p.user_id=?
      WHERE q.status='published' AND q.premium=0 AND p.status IS NULL AND q.difficulty=? ORDER BY (q.id*13)%31 LIMIT 2`,
      uid,
      'Medium',
    );
    const easy=get(
      `SELECT q.id, q.difficulty, (SELECT v.title FROM variants v WHERE v.question_id=q.id AND v.status='published' ORDER BY v.id LIMIT 1) title
      FROM questions q LEFT JOIN progress p ON p.question_id=q.id AND p.user_id=? WHERE q.status='published' AND q.premium=0 AND p.status IS NULL AND q.difficulty='Easy' ORDER BY (q.id*7)%29 LIMIT 1`,
      uid,
    );
    return {
      contest: next,
      items: [easy, ...qs].filter(Boolean).map((q, i) => ({
        id: q.id,
        title: q.title||'Practice scenario',
        difficulty: q.difficulty,
        topic: 'Warm-up',
        reason: `Warm-up ${i+1} of 3 for ${next.name} · about ${i ? 15 : 10} min`,
      })),
    };
  }
  const solved=new Set(
    all('SELECT contest_id, idx FROM cf_attempts WHERE user_id=? AND solved=1', uid).map(
      (r) => `${r.contest_id}/${r.idx}`,
    ),
  );
  const base=
    next.kind==='div1'
      ? level
      : next.kind==='div3'||next.kind==='div4'||next.site==='at'
        ? level-300
        : level-150;
  const items=[];
  for (const [i, r] of [base-200, base, base+100].entries()) {
    const p=all(
      'SELECT * FROM cf_problems WHERE rating=? ORDER BY (contest_id*7)%53 LIMIT 15',
      Math.max(800, Math.round(r/100)*100),
    ).find((x) => !solved.has(`${x.contest_id}/${x.idx}`));
    if (p)
      items.push({
        id: `cf-${p.contest_id}-${p.idx}`,
        title: `${p.contest_id}${p.idx} · ${p.name}`,
        difficulty: DIFF(p.rating),
        topic: 'Warm-up',
        reason: `Warm-up ${i+1} of 3 for ${next.name} · about 15 min`,
        href: cfUrl(p.contest_id, p.idx),
      });
  }
  return { contest: next, items };
}

const due=(uid) =>
  all(
    `SELECT q.id, q.difficulty, t.name topic, (SELECT v.title FROM variants v WHERE v.question_id=q.id AND v.status='published' ORDER BY v.id LIMIT 1) scenario, q.title
    FROM progress p JOIN questions q ON q.id=p.question_id LEFT JOIN topics t ON t.id=q.topic_id
    WHERE p.user_id=? AND p.revision_due<=date('now') ORDER BY p.revision_due LIMIT 6`,
    uid,
  ).map((q) => ({
    id: q.id,
    title: q.scenario||q.title,
    difficulty: q.difficulty,
    topic: 'Revision',
    reason: 'Due again on your revision checklist',
  }));

export const contests=Router();

contests.get('/', requireUser, (req, res) => {
  refreshContests().catch(() => {});
  res.json({
    contests: all(
      'SELECT * FROM contests WHERE start_at+duration_s>? ORDER BY start_at LIMIT 200',
      now(),
    ),
    sources: Object.entries(SITES).map(([site, s]) => {
      const r=get('SELECT ok_at, error FROM contest_sources WHERE site=?', site)||{};
      return {
        site,
        name: s.name,
        ok_at: r.ok_at||null,
        stale: !r.ok_at||now()-r.ok_at>s.every*3,
        error: r.error||null,
      };
    }),
  });
});

contests.post('/sync', requireUser, async (req, res) => {
  const h=String(req.body?.at_handle??req.user.at_handle??'').trim();
  if (h&&!/^[A-Za-z0-9_]{3,16}$/.test(h))
    return res.status(400).json({ error: 'Enter a valid AtCoder username.' });
  if (req.body?.at_handle!==undefined)
    run('UPDATE users SET at_handle=? WHERE id=?', h||null, req.user.id);
  const u=get('SELECT * FROM users WHERE id=?', req.user.id);
  if (!u.cf_handle&&!u.at_handle&&!u.lc_username)
    return res.status(400).json({ error: 'Link a Codeforces, AtCoder or LeetCode account first.' });
  const errors=await syncUser(u);
  res.json({
    errors,
    contests: get('SELECT COUNT(*) n FROM user_contests WHERE user_id=?', u.id).n,
  });
});

contests.get('/mine', requireUser, (req, res) => {
  const uid=req.user.id;
  const history=all(
    'SELECT * FROM user_contests WHERE user_id=? ORDER BY at DESC LIMIT 100',
    uid,
  );
  const p=picks(uid);
  res.json({
    handles: { cf: req.user.cf_handle, at: req.user.at_handle, lc: req.user.lc_username },
    synced_at: req.user.contest_synced_at,
    history,
    upsolve: p.upsolve,
  });
});

contests.get('/progress', requireUser, (req, res) => {
  const uid=req.user.id;
  const weeks=[];
  const start=new Date();
  start.setUTCHours(0, 0, 0, 0);
  start.setUTCDate(start.getUTCDate()-((start.getUTCDay()+6)%7)-7*11);
  for (let i=0; i<12; i++) {
    const a=new Date(start.getTime()+i*7*864e5),
      b=new Date(a.getTime()+7*864e5);
    const iso=(d) => d.toISOString().slice(0, 19).replace('T', ' ');
    weeks.push({
      week: a.toISOString().slice(0, 10),
      synced: get(
        'SELECT COUNT(*) n FROM platform_solves WHERE user_id=? AND first_solved>=? AND first_solved<?',
        uid,
        iso(a),
        iso(b),
      ).n,
      here: get(
        "SELECT COUNT(*) n FROM progress WHERE user_id=? AND status IN ('solved_independent','solved_hints','mastered') AND updated_at>=? AND updated_at<?",
        uid,
        iso(a),
        iso(b),
      ).n,
    });
  }
  const tags=new Map();
  for (const a of all('SELECT tags, solved FROM cf_attempts WHERE user_id=?', uid))
    for (const t of JSON.parse(a.tags)) {
      const s=tags.get(t)||{ tag: t, tried: 0, solved: 0 };
      s.tried++;
      s.solved+=a.solved;
      tags.set(t, s);
    }
  res.json({
    ratings: all(
      "SELECT site, name, at, new_rating rating FROM user_contests WHERE user_id=? AND site IN ('cf','at','lc') AND new_rating IS NOT NULL ORDER BY at",
      uid,
    ),
    weeks,
    tags: [...tags.values()].sort((a, b) => b.tried-a.tried).slice(0, 14),
    topics: all(
      `SELECT t.name, COUNT(q.id) total, SUM(p.status IN ('solved_independent','solved_hints','mastered') OR p.imported_accepted=1) solved
      FROM topics t JOIN questions q ON q.topic_id=t.id AND q.status='published' LEFT JOIN progress p ON p.question_id=q.id AND p.user_id=?
      WHERE t.archived=0 GROUP BY t.id ORDER BY t.ord`,
      uid,
    ),
  });
});

contests.get('/next', requireUser, (req, res) => {
  const uid=req.user.id,
    p=picks(uid),
    w=warmup(uid, p.level);
  res.json({
    level: p.level,
    warmup: w,
    items: [...due(uid), ...p.upsolve.slice(0, 6), ...p.weak, ...p.step.slice(0, 5)],
  });
});

contests.get('/summary', requireUser, (req, res) => {
  const uid=req.user.id,
    p=picks(uid);
  const next=get(
    'SELECT site, name, start_at, url FROM contests WHERE start_at>? ORDER BY start_at LIMIT 1',
    now(),
  );
  res.json({ next, upsolves: p.upsolve.length, weak: p.weakTags.length });
});

contests.get('/calendar', requireUser, (req, res) => {
  const t=get('SELECT sites, created_at FROM calendar_tokens WHERE user_id=?', req.user.id);
  res.json({
    on: !!t,
    sites: (t?.sites||'cf,cc,at,lc').split(','),
    digest: !!req.user.contest_digest,
  });
});
contests.post('/calendar', requireUser, (req, res) => {
  const sites=(Array.isArray(req.body?.sites) ? req.body.sites : Object.keys(SITES))
    .filter((s) => SITES[s])
    .join(',');
  if (!sites) return res.status(400).json({ error: 'Pick at least one site.' });
  const token=randomBytes(24).toString('base64url');
  run(
    'INSERT INTO calendar_tokens (user_id, token_hash, sites) VALUES (?,?,?) ON CONFLICT(user_id) DO UPDATE SET token_hash=excluded.token_hash, sites=excluded.sites, created_at=CURRENT_TIMESTAMP',
    req.user.id,
    sha(token),
    sites,
  );
  res.json({ url: `${appUrl()}/calendar/${token}.ics`, sites: sites.split(',') });
});
contests.delete('/calendar', requireUser, (req, res) => {
  run('DELETE FROM calendar_tokens WHERE user_id=?', req.user.id);
  res.json({ ok: true });
});
contests.put('/digest', requireUser, (req, res) => {
  if (req.body?.on&&!req.user.email_verified)
    return res.status(403).json({ error: 'Confirm your email first.' });
  run('UPDATE users SET contest_digest=? WHERE id=?', req.body?.on ? 1 : 0, req.user.id);
  res.json({ on: !!req.body?.on });
});

const icsText=(s) =>
  String(s)
    .replace(/[\\;,]/g, (c) => `\\${c}`)
    .replace(/\r?\n/g, '\\n');
const icsTime=(t) =>
  new Date(t*1000)
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}/, '');
export const calendarFeed=Router();
calendarFeed.get('/calendar/:token.ics', (req, res) => {
  const t=get('SELECT * FROM calendar_tokens WHERE token_hash=?', sha(String(req.params.token)));
  if (!t) return res.status(404).type('text/plain').send('This calendar link was turned off.');
  const sites=t.sites.split(',').filter((s) => SITES[s]);
  const list=all(
    `SELECT * FROM contests WHERE start_at>? AND site IN (${sites.map(() => '?').join(',')}) ORDER BY start_at LIMIT 300`,
    now()-86400,
    ...sites,
  );
  const host=new URL(appUrl()).host;
  const lines=[
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//DSA Expedition//Contests//EN',
    'CALSCALE:GREGORIAN',
    'X-WR-CALNAME:Coding contests',
    'REFRESH-INTERVAL;VALUE=DURATION:PT6H',
  ];
  for (const c of list)
    lines.push(
      'BEGIN:VEVENT',
      `UID:${c.site}-${icsText(c.id)}@${host}`,
      `DTSTAMP:${icsTime(now())}`,
      `DTSTART:${icsTime(c.start_at)}`,
      `DTEND:${icsTime(c.start_at+Math.max(c.duration_s, 1800))}`,
      `SUMMARY:${icsText(`${SITES[c.site].name}: ${c.name}${c.estimated ? ' (usual time)' : ''}`)}`,
      `URL:${c.url}`,
      `DESCRIPTION:${icsText(c.url)}`,
      'BEGIN:VALARM',
      'TRIGGER:-PT30M',
      'ACTION:DISPLAY',
      `DESCRIPTION:${icsText(c.name)} starts in 30 minutes`,
      'END:VALARM',
      'END:VEVENT',
    );
  lines.push('END:VCALENDAR');
  res
    .set({
      'Content-Type': 'text/calendar; charset=utf-8',
      'Cache-Control': 'private, max-age=900',
    })
    .send(lines.join('\r\n'));
});

let lastDigest='';
async function sendDigests() {
  const d=new Date();
  const day=d.toISOString().slice(0, 10);
  if (d.getUTCHours()!==2||lastDigest===day) return;
  lastDigest=day;
  const soon=all(
    'SELECT * FROM contests WHERE start_at BETWEEN ? AND ? ORDER BY start_at',
    now(),
    now()+30*3600,
  );
  if (!soon.length) return;
  const people=all(
    'SELECT id, email, name FROM users WHERE contest_digest=1 AND email_verified=1 LIMIT 250',
  );
  for (const u of people) {
    const ups=picks(u.id).upsolve.length;
    const list=soon
      .map(
        (c) =>
          `${SITES[c.site].name}: ${c.name}, ${new Date(c.start_at*1000).toUTCString().slice(0, 22)} UTC`,
      )
      .join('\n');
    const m=actionEmail(
      'Contests in the next day',
      `${list.replace(/\n/g, '<br>')}${ups ? `<br><br>${ups} upsolve${ups===1 ? '' : 's'} waiting for you.` : ''}`,
      'Open contests',
      `${appUrl()}/contests`,
    );
    await sendMail({
      to: u.email,
      subject: `Today: ${soon.length} contest${soon.length===1 ? '' : 's'}`,
      ...m,
      text: `${list}\n\n${appUrl()}/contests\n\nTurn this email off on the Contests page.`,
    }).catch(() => {});
  }
}
