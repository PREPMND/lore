import { Router } from 'express';
import { db, parse, prep } from './db.js';
import { requireUser } from './auth.js';
import { isPremium } from './premium.js';

const all=(sql, ...p) => prep(sql).all(...p);
const get=(sql, ...p) => prep(sql).get(...p);
const run=(sql, ...p) => prep(sql).run(...p);

db.exec(`CREATE TABLE IF NOT EXISTS feed_time (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, day TEXT NOT NULL, seconds INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, day))`);

export const FEED_DAILY_SECONDS=30*60;
const today=() => new Date().toISOString().slice(0, 10);
const used=(uid) =>
  get('SELECT seconds FROM feed_time WHERE user_id=? AND day=?', uid, today())?.seconds||0;
const allowance=(u) => (isPremium(u) ? null : Math.max(0, FEED_DAILY_SECONDS-used(u.id)));

const jitter=(s) => {
  let h=2166136261;
  for (const c of s) h=Math.imul(h^c.charCodeAt(0), 16777619);
  return (h>>>0)/4294967296;
};

export function rankFeed(user) {
  const projects=all(
    `SELECT p.id, p.title, p.tagline, p.tech, p.image_url, p.repo_url, p.demo_url, p.created_at, p.user_id, p.college_id,
      u.name author, c.short college_short, c.name college,
      (SELECT COUNT(*) FROM sparks s WHERE s.project_id = p.id) sparks,
      EXISTS(SELECT 1 FROM sparks s WHERE s.project_id = p.id AND s.user_id = ?) sparked
    FROM projects p JOIN users u ON u.id = p.user_id LEFT JOIN colleges c ON c.id = p.college_id
    WHERE p.hidden = 0 AND p.user_id <> ? ORDER BY p.created_at DESC LIMIT 600`,
    user.id,
    user.id,
  ).map((r) => parse(r, ['tech']));

  const mine=all(
    `SELECT p.tech, p.college_id FROM sparks s JOIN projects p ON p.id = s.project_id WHERE s.user_id = ?`,
    user.id,
  ).map((r) => parse(r, ['tech']));
  const tagW=new Map(),
    guildW=new Map();
  for (const m of mine) {
    for (const t of m.tech||[]) tagW.set(t.toLowerCase(), (tagW.get(t.toLowerCase())||0)+1);
    if (m.college_id) guildW.set(m.college_id, (guildW.get(m.college_id)||0)+1);
  }
  const maxTag=Math.max(1, ...tagW.values()),
    maxGuild=Math.max(1, ...guildW.values());

  const nowMs=Date.now(),
    day=today();
  const scored=projects
    .map((p) => {
      const tags=(p.tech||[]).map((t) => t.toLowerCase());
      const affinity=tags.length
        ? tags.reduce((s, t) => s+(tagW.get(t)||0)/maxTag, 0)/Math.sqrt(tags.length)
        : 0;
      const guild=
        (p.college_id&&p.college_id===user.college_id ? 0.7 : 0)+
        (p.college_id ? ((guildW.get(p.college_id)||0)/maxGuild)*0.3 : 0);
      const ageH=Math.max(
        0,
        (nowMs-new Date(p.created_at.replace(' ', 'T')+'Z').getTime())/36e5,
      );
      const momentum=Math.log1p(p.sparks)/Math.pow(ageH/24+2, 0.8);
      const fresh=ageH<48 ? 1-ageH/48 : 0;
      const explore=jitter(`${user.id}:${day}:${p.id}`);
      let score=
        (0.4*Math.min(affinity, 1.5))/1.5+
        0.15*guild+
        (0.3*Math.min(momentum, 1.5))/1.5+
        0.1*fresh+
        0.05*explore;
      if (p.sparked) score*=0.35;
      return { ...p, score };
    })
    .sort((a, b) => b.score-a.score);

  const out=[],
    pool=[...scored];
  while (pool.length) {
    const last=out[out.length-1];
    let i=0;
    if (last)
      for (let k=0; k<Math.min(4, pool.length); k++) {
        if (
          pool[k].user_id!==last.user_id&&
          (!last.college_id||pool[k].college_id!==last.college_id)&&
          pool[k].score>=pool[0].score*0.8
        ) {
          i=k;
          break;
        }
      }
    out.push(pool.splice(i, 1)[0]);
  }
  return out;
}

export const feed=Router();
feed.get('/feed', requireUser, (req, res) => {
  const left=allowance(req.user);
  if (left===0)
    return res.status(429).json({
      error: "You've used today's 30 minutes of the feed.",
      locked: true,
      limit: FEED_DAILY_SECONDS,
    });
  const offset=Math.max(0, parseInt(req.query.offset)||0);
  const ranked=rankFeed(req.user);
  res.json({
    items: ranked.slice(offset, offset+12).map(({ score, ...p }) => p),
    next: offset+12<ranked.length ? offset+12 : null,
    remaining: left,
    limit: FEED_DAILY_SECONDS,
    premium: isPremium(req.user),
  });
});

feed.post('/feed/tick', requireUser, (req, res) => {
  const s=Math.min(Math.max(parseInt(req.body?.seconds)||0, 0), 35);
  if (!isPremium(req.user)&&s)
    run(
      `INSERT INTO feed_time (user_id, day, seconds) VALUES (?,?,?) ON CONFLICT (user_id, day) DO UPDATE SET seconds = seconds + excluded.seconds`,
      req.user.id,
      today(),
      s,
    );
  res.json({ remaining: allowance(req.user) });
});
