import express from 'express';
import cookieParser from 'cookie-parser';
import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import { randomBytes, createHash, timingSafeEqual } from 'node:crypto';
import helmet from 'helmet';
import { rateLimit, ipKeyGenerator } from 'express-rate-limit';
import { db, parse, prep } from './db.js';
import { authRouter, requireUser, requireAdmin, userIdFromCookie } from './auth.js';
import {
  leetcodeProfile,
  codeforcesProfile,
  leetcodeSnippets,
  LC_TOPIC_TAGS,
} from './providers.js';
import { arena, arenaAdmin } from './arena.js';
import { feed } from './feed.js';
import {
  premium,
  premiumAdmin,
  premiumWebhook,
  isPremium,
  grant as grantPremium,
} from './premium.js';
import { challengeRoutes } from './challenges.js';
import { events, eventsAdmin } from './events.js';
import { cosmetics, cosmeticsAdmin } from './cosmetics.js';
import { store, storeAdmin, canOpenPremium } from './store.js';
import { ai } from './ai.js';
import { practice, practiceAdmin } from './practice.js';
import { lore, loreAdmin } from './lore.js';
import { team } from './team.js';
import { insights } from './insights.js';
import { drills } from './drills.js';
import { growth } from './growth.js';
import { contests, calendarFeed } from './contests.js';
import { rooms } from './rooms.js';
import runner from './run.js';
import { publicApi, publicPages } from './public.js';
import { watermark, allowView, noteNetwork } from './guard.js';
import './indexes.js';
import compression from 'compression';
import { freshContent } from './db.js';
import { importIfFresh, exportSnapshot, stringify } from './snapshot.js';
import { addNewQuestions } from './newContent.js';
if (freshContent)
  console.log(
    `Loaded the question bank from the snapshot: ${importIfFresh(db) ? 'done' : 'none found'}.`,
  );
{
  const added=addNewQuestions(db);
  if (added.made||added.scen)
    console.log(`Added ${added.made} questions and ${added.scen} scenarios from content/new.`);
  if (added.problems.length) console.log(added.problems.join('\n'));
}

const app=express();

if (process.env.TRUST_PROXY)
  app.set('trust proxy',+process.env.TRUST_PROXY||process.env.TRUST_PROXY);

const inlineHashes=existsSync('dist/index.html')
  ? [...readFileSync('dist/index.html', 'utf8').matchAll(/<script>([\s\S]*?)<\/script>/g)].map(
      (m) => `'sha256-${createHash('sha256').update(m[1]).digest('base64')}'`,
    )
  : [];

app.use(compression({ threshold: 1024 }));

app.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});
app.use((req, res, next) => {
  res.set(
    'Permissions-Policy',
    'camera=(), microphone=(self), geolocation=(), payment=(self "https://checkout.razorpay.com" "https://api.razorpay.com")',
  );
  next();
});
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", ...inlineHashes, 'https://checkout.razorpay.com'],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'data:', 'https://fonts.gstatic.com'],
        imgSrc: ["'self'", 'data:', 'blob:', 'https:'],
        connectSrc: ["'self'", 'https://*.razorpay.com'],
        frameSrc: ['https://*.razorpay.com'],
        workerSrc: ["'self'", 'blob:'],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        frameAncestors: ["'none'"],
        formAction: ["'self'"],

        upgradeInsecureRequests: process.env.NODE_ENV==='production' ? [] : null,
      },
    },
    strictTransportSecurity: process.env.NODE_ENV==='production',
    crossOriginEmbedderPolicy: false,
    crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
  }),
);

const limiter=(windowMin, limit, key) =>
  rateLimit({
    windowMs: windowMin*60e3,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    ...(key ? { keyGenerator: key } : {}),
    message: { error: 'Too many requests. Please wait a little and try again.' },
  });

const byUser=(req) => {
  const id=userIdFromCookie(req);
  return id ? `u${id}` : ipKeyGenerator(req.ip);
};
const teamLimit=limiter(15, 10);
const snapLimit=limiter(15, 20);
app.use('/api', limiter(1, 600));
app.use(
  ['/api/auth/login', '/api/auth/register', '/api/auth/reset', '/api/auth/verify'],
  limiter(15,+(process.env.AUTH_RATE_LIMIT||20)),
);
app.use(['/api/auth/forgot', '/api/auth/verify/send'], limiter(60, 5));
app.use('/api/me/sync', limiter(60, 12, byUser));
app.use(
  [
    '/api/arena/upload',
    '/api/admin/upload',
    '/api/avatar/upload',
    '/api/challenges/me',
    '/api/events/banner',
  ],
  limiter(24*60, 40, byUser),
);
app.use(['/api/premium/order', '/api/premium/order-item'], limiter(60, 20, byUser));
app.use('/api/ai/scenario', limiter(60, 30, byUser));
app.use('/api/ai/potion', limiter(10, 10, byUser));
app.use('/api/drills', limiter(60, 240, byUser));
app.use('/api/public/drill', limiter(60, 60));
app.use('/api/premium/coupon', limiter(60, 15, byUser));
app.use('/api/contests/sync', limiter(60, 6, byUser));
app.use('/calendar', limiter(60, 120));
app.use('/api/rooms', limiter(1, 90, byUser));
app.use('/api/rooms/slots', limiter(60, 20, byUser));
app.use('/api/rooms/ice', limiter(60, 30, byUser));
app.use('/api/run', limiter(1, 12, byUser));
app.use('/api/champions/chat', limiter(1, 30, byUser));

app.post('/api/premium/webhook', ...premiumWebhook);

app.use(
  [
    '/api/arena/upload',
    '/api/admin/upload',
    '/api/avatar/upload',
    '/api/challenges/me',
    '/api/events/banner',
    '/api/admin/team/import-content',
  ],
  express.json({ limit: '8mb' }),
);
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());
export const UPLOADS=process.env.UPLOADS_DIR||'uploads';
mkdirSync(UPLOADS, { recursive: true });

app.use(
  '/uploads',
  (req, res, next) => {
    res.set({
      'Content-Security-Policy':
        "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox",
      'X-Content-Type-Options': 'nosniff',
    });
    next();
  },
  express.static(UPLOADS),
);

app.get('/api/health', (req, res) => {
  try {
    db.prepare('SELECT 1').get();
    res.json({ ok: true });
  } catch {
    res.status(503).json({ ok: false });
  }
});
app.use('/api/auth', authRouter);
app.use('/api/drills', drills);
app.use('/api/public', publicApi);
app.use(publicPages);
app.use('/api', growth);
app.use('/api/contests', contests);
app.use(calendarFeed);
app.use('/api/rooms', rooms);
app.use('/api/run', runner);

const all=(sql, ...p) => prep(sql).all(...p);
const get=(sql, ...p) => prep(sql).get(...p);
const run=(sql, ...p) => prep(sql).run(...p);
const J=JSON.stringify;
const today=() => new Date().toISOString().slice(0, 10);
const addDays=(n) => new Date(Date.now()+n*864e5).toISOString().slice(0, 10);
const log=(uid, kind, { question_id=null, topic_id=null, detail=null }={}) =>
  run(
    'INSERT INTO activity (user_id,kind,question_id,topic_id,detail) VALUES (?,?,?,?,?)',
    uid,
    kind,
    question_id,
    topic_id,
    detail,
  );

const hideImported=(q) => {
  if (q.origin==='imported')
    Object.assign(q, {
      statement: '',
      examples: [],
      constraints: '',
      io_desc: '',
      hints: [],
      text_removed: true,
    });
  return q;
};
const WORDING=['statement', 'examples', 'constraints', 'io_desc', 'hints'];
const noteRewrite=(prev, id) => {
  if (prev?.origin!=='imported') return;
  const q=get('SELECT * FROM questions WHERE id=?', id);
  const empty=(v) => !v||v==='[]';
  const ours=new Set((prev.rewritten||'').split(','));
  for (const k of WORDING) if (empty(q[k])||q[k]!==prev[k]) ours.add(k);
  const done=WORDING.every((k) => ours.has(k))&&!empty(q.statement);
  run(
    'UPDATE questions SET rewritten=?, origin=? WHERE id=?',
    [...ours].filter(Boolean).join(','),
    done ? 'original' : 'imported',
    id,
  );
};

export const SOLVED=['solved_independent', 'solved_hints', 'mastered'];
const solvedSql=`('${SOLVED.join("','")}')`;

function topicStats(uid) {
  const rows=all(
    `SELECT t.*,
      (SELECT COUNT(*) FROM questions q WHERE q.topic_id=t.id AND q.status='published') total,
      (SELECT COUNT(*) FROM questions q JOIN progress p ON p.question_id=q.id AND p.user_id=? WHERE q.topic_id=t.id AND q.status='published' AND (p.status IS NOT NULL OR p.imported_accepted=1)) touched,
      (SELECT COUNT(*) FROM questions q JOIN progress p ON p.question_id=q.id AND p.user_id=? WHERE q.topic_id=t.id AND q.status='published' AND p.status IN ${solvedSql}) solved,
      (SELECT COUNT(*) FROM questions q JOIN progress p ON p.question_id=q.id AND p.user_id=? WHERE q.topic_id=t.id AND q.status='published' AND p.revision_due <= ?) due
    FROM topics t WHERE t.archived=0 ORDER BY t.ord`,
    uid,
    uid,
    uid,
    today(),
  );
  for (const t of rows) {
    const ratio=t.total ? t.solved/t.total : 0;
    t.state=!t.touched
      ? 'unexplored'
      : t.due
        ? 'revision'
        : ratio>=0.8&&t.total>=3
          ? 'strong'
          : ratio>=0.5
            ? 'practiced'
            : 'progress';
  }
  return rows;
}
app.get('/api/topics', requireUser, (req, res) => {
  res.json({ topics: topicStats(req.user.id), links: all('SELECT * FROM topic_links') });
});
app.get('/api/topics/:slug', requireUser, (req, res) => {
  const t=topicStats(req.user.id).find((x) => x.slug===req.params.slug);
  if (!t) return res.status(404).json({ error: 'Topic not found' });
  const linked=all(
    `SELECT l.kind, l.from_id, l.to_id, t.slug, t.name FROM topic_links l JOIN topics t ON t.id = CASE WHEN l.from_id=? THEN l.to_id ELSE l.from_id END WHERE (l.from_id=? OR l.to_id=?) AND t.archived=0`,
    t.id,
    t.id,
    t.id,
  ).map((l) => ({
    slug: l.slug,
    name: l.name,
    rel: l.to_id===t.id ? 'prerequisite' : 'leads to',
  }));

  if (
    !get(
      "SELECT 1 FROM activity WHERE user_id=? AND kind='topic_visit' AND topic_id=? AND at > datetime('now','-1 hour')",
      req.user.id,
      t.id,
    )
  )
    log(req.user.id, 'topic_visit', { topic_id: t.id });
  res.json({
    topic: t,
    linked,
    questions: listQuestions(req.user, { topic: t.slug, limit: 200 }).items,
  });
});

function listQuestions(user, f) {
  const where=[],
    p=[user.id];
  if (!(user.role==='admin'&&f.pub)) where.push("q.status='published'");
  else if (f.pub!=='any') {
    where.push('q.status=?');
    p.push(f.pub);
  }
  if (f.q) {
    where.push('(q.title LIKE ? OR q.tags LIKE ? OR q.statement LIKE ?)');
    p.push(`%${f.q}%`, `%${f.q}%`, `%${f.q}%`);
  }
  if (f.difficulty) {
    where.push('q.difficulty=?');
    p.push(f.difficulty);
  }
  if (f.topic) {
    where.push('(t.slug=? OR q.related_topics LIKE ?)');
    p.push(f.topic, `%"${f.topic}"%`);
  }
  if (f.tag) {
    where.push('q.tags LIKE ?');
    p.push(`%"${f.tag}"%`);
  }
  if (f.source) {
    where.push('q.source=?');
    p.push(f.source);
  }
  if (f.collection) {
    where.push('q.id IN (SELECT question_id FROM collection_questions WHERE collection_id=?)');
    p.push(+f.collection);
  }
  if (f.mine==='solved') where.push(`p.status IN ${solvedSql}`);
  if (f.mine==='unsolved') where.push(`(p.status IS NULL OR p.status NOT IN ${solvedSql})`);
  if (f.mine==='attempted') where.push('p.status IS NOT NULL');
  if (f.mine==='due') {
    where.push('p.revision_due <= ?');
    p.push(today());
  }
  const order=
    {
      title: 'q.title',
      difficulty: "CASE q.difficulty WHEN 'Easy' THEN 0 WHEN 'Medium' THEN 1 ELSE 2 END, q.title",
      recent: 'q.updated_at DESC',
      visited: 'p.last_visited DESC NULLS LAST',
    }[f.sort]||'t.ord, q.id';
  const base=`FROM questions q LEFT JOIN topics t ON t.id=q.topic_id LEFT JOIN progress p ON p.question_id=q.id AND p.user_id=? ${where.length ? 'WHERE '+where.join(' AND ') : ''}`;
  const limit=Math.min(+f.limit||24, 200),
    page=Math.max(+f.page||1, 1);
  const total=get(`SELECT COUNT(*) c ${base}`, ...p).c;
  const items=all(
    `SELECT q.id,q.title,q.difficulty,q.source,q.source_id,q.tags,q.status pub,q.updated_at,q.premium,t.name topic,t.slug topic_slug,
      p.status,p.revision_due,p.imported_accepted,p.revealed_at,
      (SELECT title FROM variants v WHERE v.question_id=q.id AND v.status='published' ORDER BY v.id LIMIT 1) variant_title,(SELECT COUNT(*) FROM variants v WHERE v.question_id=q.id AND v.status='published') variant_count
      ${base} ORDER BY ${order} LIMIT ? OFFSET ?`,
    ...p,
    limit,
    (page-1)*limit,
  ).map((r) => parse(r));
  return { items, total, page, pages: Math.ceil(total/limit) };
}
app.get('/api/questions', requireUser, (req, res) => res.json(listQuestions(req.user, req.query)));
app.get('/api/tags', requireUser, (req, res) => {
  const tags=new Set();
  all("SELECT tags FROM questions WHERE status='published'").forEach((r) =>
    JSON.parse(r.tags||'[]').forEach((t) => tags.add(t)),
  );
  res.json([...tags].sort());
});

app.get('/api/questions/:id', requireUser, (req, res) => {
  const q=parse(
    get(
      'SELECT q.*, t.name topic, t.slug topic_slug FROM questions q LEFT JOIN topics t ON t.id=q.topic_id WHERE q.id=?',
      +req.params.id,
    ),
  );
  if (!q||(q.status!=='published'&&req.user.role!=='admin'))
    return res.status(404).json({ error: 'Question not found' });
  if (q.premium&&!canOpenPremium(req.user, q.id))
    return res.status(402).json({
      error: 'This is a Premium exclusive.',
      premium: true,
      title: q.title,
      difficulty: q.difficulty,
    });
  if (!allowView(req.user, q.id))
    return res
      .status(429)
      .json({ error: "You've opened a lot of questions today. Come back tomorrow for more." });
  const uid=req.user.id;

  if (!req.query.peek)
    run(
      `INSERT INTO progress (user_id,question_id,started_at,last_visited) VALUES (?,?,datetime('now'),datetime('now'))
       ON CONFLICT DO UPDATE SET last_visited=datetime('now'), started_at=COALESCE(started_at, datetime('now'))`,
      uid,
      q.id,
    );
  const progress=parse(
    get('SELECT * FROM progress WHERE user_id=? AND question_id=?', uid, q.id),
  );
  hideImported(q);
  const variants=all(
    `SELECT * FROM variants WHERE question_id=? ${req.user.role==='admin'&&req.query.preview ? '' : "AND status='published'"} ORDER BY id`,
    q.id,
  ).map((v) => parse(v));

  if (q.premium) {
    q.statement=watermark(q.statement, uid);
    for (const v of variants) {
      v.scenario=watermark(v.scenario, uid);
      v.statement=watermark(v.statement, uid);
    }
  }
  q.related=all(
    `SELECT slug,name FROM topics WHERE slug IN (SELECT value FROM json_each(?))`,
    J(q.related_topics||[]),
  );
  res.json({
    question: q,
    variants,
    progress,
    attempts: all(
      'SELECT * FROM revision_attempts WHERE user_id=? AND question_id=? ORDER BY at DESC',
      uid,
      q.id,
    ),
    collections: all(
      'SELECT c.id,c.name, EXISTS(SELECT 1 FROM collection_questions cq WHERE cq.collection_id=c.id AND cq.question_id=?) has FROM collections c WHERE c.user_id=? AND c.archived=0',
      q.id,
      uid,
    ),
    reveal_minutes: req.user.reveal_minutes,
  });
});

const STATUSES=['attempted', 'solved_independent', 'solved_hints', 'viewed_solution', 'mastered'];
const REVIEW_OUTCOME={
  solved_independent: 'clean',
  mastered: 'clean',
  solved_hints: 'struggled',
  viewed_solution: 'failed',
};
app.post('/api/questions/:id/progress', requireUser, (req, res) => {
  const uid=req.user.id,
    qid=+req.params.id,
    b=req.body||{};
  if (!get('SELECT id FROM questions WHERE id=?', qid))
    return res.status(404).json({ error: 'Question not found' });
  run('INSERT INTO progress (user_id,question_id) VALUES (?,?) ON CONFLICT DO NOTHING', uid, qid);
  const cur=get('SELECT * FROM progress WHERE user_id=? AND question_id=?', uid, qid);
  if (b.status!==undefined) {
    if (b.status!==null&&!STATUSES.includes(b.status))
      return res.status(400).json({ error: 'Unknown status' });

    if (b.status==='mastered') {
      const clean=get(
        "SELECT COUNT(*) c FROM revision_attempts WHERE user_id=? AND question_id=? AND outcome='clean'",
        uid,
        qid,
      ).c;
      if (clean<2)
        return res
          .status(400)
          .json({ error: 'Mastered requires at least two clean revisions. Log revisions first.' });
    }

    let due=cur.revision_due,
      interval=cur.revision_interval;
    const outcome=REVIEW_OUTCOME[b.status];
    if (outcome&&cur.revision_due&&cur.revision_due<=today()) {
      interval=nextInterval(outcome, cur.revision_interval);
      due=addDays(interval);
      run(
        'INSERT INTO revision_attempts (user_id,question_id,outcome) VALUES (?,?,?)',
        uid,
        qid,
        outcome,
      );
      log(uid, 'revision', { question_id: qid, detail: outcome });
    } else if (outcome&&!cur.revision_due) {
      interval=outcome==='failed' ? 1 : cur.revision_interval||3;
      due=addDays(interval);
    }
    run(
      "UPDATE progress SET status=?, revision_due=?, revision_interval=?, updated_at=datetime('now') WHERE user_id=? AND question_id=?",
      b.status,
      due,
      interval,
      uid,
      qid,
    );
    log(uid, 'status', { question_id: qid, detail: b.status||'cleared' });
  }
  if (b.notes)
    run(
      "UPDATE progress SET notes=?, updated_at=datetime('now') WHERE user_id=? AND question_id=?",
      J(b.notes),
      uid,
      qid,
    );
  if (b.reveal) {
    run(
      "UPDATE progress SET revealed_at=COALESCE(revealed_at, datetime('now')) WHERE user_id=? AND question_id=?",
      uid,
      qid,
    );
  }
  if (b.flag!==undefined) {
    run(
      'UPDATE progress SET revision_due=? WHERE user_id=? AND question_id=?',
      b.flag ? today() : null,
      uid,
      qid,
    );
    if (b.flag) log(uid, 'flagged', { question_id: qid });
  }
  if (b.revision_due!==undefined)
    run(
      'UPDATE progress SET revision_due=? WHERE user_id=? AND question_id=?',
      b.revision_due||null,
      uid,
      qid,
    );
  if (typeof b.code==='string')
    run(
      "UPDATE progress SET code=?, code_lang=?, updated_at=datetime('now') WHERE user_id=? AND question_id=?",
      b.code.slice(0, 100000),
      String(b.code_lang||'').slice(0, 20)||null,
      uid,
      qid,
    );
  res.json(parse(get('SELECT * FROM progress WHERE user_id=? AND question_id=?', uid, qid)));
});

app.post('/api/questions/:id/revise', requireUser, (req, res) => {
  const uid=req.user.id,
    qid=+req.params.id,
    outcome=req.body?.outcome;
  if (!['clean', 'struggled', 'failed'].includes(outcome))
    return res.status(400).json({ error: 'Outcome must be clean, struggled or failed' });
  run('INSERT INTO progress (user_id,question_id) VALUES (?,?) ON CONFLICT DO NOTHING', uid, qid);
  const cur=get(
    'SELECT revision_interval i FROM progress WHERE user_id=? AND question_id=?',
    uid,
    qid,
  );
  const next=
    outcome==='clean' ? Math.min((cur.i||3)*2, 60) : outcome==='struggled' ? 2 : 1;
  run(
    'INSERT INTO revision_attempts (user_id,question_id,outcome) VALUES (?,?,?)',
    uid,
    qid,
    outcome,
  );
  run(
    'UPDATE progress SET revision_interval=?, revision_due=?, status=COALESCE(status, ?) WHERE user_id=? AND question_id=?',
    next,
    addDays(next),
    'attempted',
    uid,
    qid,
  );
  log(uid, 'revision', { question_id: qid, detail: outcome });
  res.json({ next_in_days: next });
});

const nextInterval=(outcome, cur) =>
  outcome==='clean' ? Math.min((cur||3)*2, 60) : outcome==='struggled' ? 2 : 1;
const SOLVE_SELECT=`SELECT ps.source, ps.slug, ps.title, ps.first_solved, ps.last_solved, ps.question_id, ps.reviews,
    q.difficulty, t.name topic, p.status,
    (SELECT COUNT(*) FROM variants v WHERE v.question_id=ps.question_id AND v.status='published') variants,
    CASE WHEN ps.question_id IS NULL THEN ps.review_due ELSE p.revision_due END due
  FROM platform_solves ps LEFT JOIN questions q ON q.id=ps.question_id LEFT JOIN topics t ON t.id=q.topic_id
  LEFT JOIN progress p ON p.question_id=ps.question_id AND p.user_id=ps.user_id WHERE ps.user_id=?`;
app.get('/api/me/solves', requireUser, (req, res) => {
  const f=req.query.filter,
    rows=all(`${SOLVE_SELECT} ORDER BY ps.last_solved DESC`, req.user.id);
  const items=rows.filter((r) =>
    f==='due'
      ? r.due&&r.due<=today()
      : f==='unscheduled'
        ? !r.due
        : f==='scheduled'
          ? !!r.due
          : true,
  );
  res.json({
    items,
    total: rows.length,
    due: rows.filter((r) => r.due&&r.due<=today()).length,
    unscheduled: rows.filter((r) => !r.due).length,
  });
});
const solveKey=(k) =>
  get(
    'SELECT * FROM platform_solves WHERE user_id=? AND source=? AND slug=?',
    k.uid,
    k.source,
    k.slug,
  );

app.post('/api/me/solves/schedule', requireUser, (req, res) => {
  const keys=(req.body?.keys||[]).slice(0, 500),
    days=req.body?.days;
  let n=0;
  for (const k of keys) {
    const ps=solveKey({ uid: req.user.id, ...k });
    if (!ps) continue;
    const due=days===null ? null : addDays(Math.max(0,+days||0));
    if (ps.question_id) {
      run(
        'INSERT INTO progress (user_id,question_id,imported_accepted) VALUES (?,?,1) ON CONFLICT DO NOTHING',
        req.user.id,
        ps.question_id,
      );
      run(
        'UPDATE progress SET revision_due=? WHERE user_id=? AND question_id=?',
        due,
        req.user.id,
        ps.question_id,
      );
    } else
      run(
        'UPDATE platform_solves SET review_due=? WHERE user_id=? AND source=? AND slug=?',
        due,
        req.user.id,
        ps.source,
        ps.slug,
      );
    n++;
  }
  if (n&&days!==null)
    log(req.user.id, 'flagged', {
      detail: `${n} solved problem${n>1 ? 's' : ''} added to revision`,
    });
  res.json({ updated: n });
});
app.post('/api/me/solves/review', requireUser, (req, res) => {
  const { source, slug, outcome }=req.body||{};
  if (!['clean', 'struggled', 'failed'].includes(outcome))
    return res.status(400).json({ error: 'Outcome must be clean, struggled or failed' });
  const ps=solveKey({ uid: req.user.id, source, slug });
  if (!ps) return res.status(404).json({ error: 'Not in your solved log' });
  if (ps.question_id) {
    run(
      'INSERT INTO progress (user_id,question_id) VALUES (?,?) ON CONFLICT DO NOTHING',
      req.user.id,
      ps.question_id,
    );
    const cur=get(
      'SELECT revision_interval i FROM progress WHERE user_id=? AND question_id=?',
      req.user.id,
      ps.question_id,
    );
    const next=nextInterval(outcome, cur.i);
    run(
      'INSERT INTO revision_attempts (user_id,question_id,outcome) VALUES (?,?,?)',
      req.user.id,
      ps.question_id,
      outcome,
    );
    run(
      'UPDATE progress SET revision_interval=?, revision_due=? WHERE user_id=? AND question_id=?',
      next,
      addDays(next),
      req.user.id,
      ps.question_id,
    );
    log(req.user.id, 'revision', { question_id: ps.question_id, detail: outcome });
    return res.json({ next_in_days: next });
  }
  const next=nextInterval(outcome, ps.review_interval);
  run(
    'UPDATE platform_solves SET review_interval=?, review_due=?, reviews=reviews+1 WHERE user_id=? AND source=? AND slug=?',
    next,
    addDays(next),
    req.user.id,
    source,
    slug,
  );
  run(
    'INSERT INTO revision_attempts (user_id,question_id,outcome,source,slug,title) VALUES (?,0,?,?,?,?)',
    req.user.id,
    outcome,
    source,
    slug,
    ps.title,
  );
  log(req.user.id, 'revision', { detail: `${ps.title} · ${outcome}` });
  res.json({ next_in_days: next });
});

app.get('/api/dashboard', requireUser, (req, res) => {
  const uid=req.user.id;
  const c=get(
    `SELECT
      SUM(p.status IS NOT NULL) attempted, SUM(p.status='solved_independent' OR p.status='mastered') independent,
      SUM(p.status='solved_hints') hints, SUM(p.status='mastered') mastered, SUM(p.revision_due <= ?) due, SUM(p.imported_accepted) imported
    FROM progress p JOIN questions q ON q.id=p.question_id AND q.status='published' WHERE p.user_id=?`,
    today(),
    uid,
  );
  const topics=topicStats(uid);
  res.json({
    counts: {
      ...c,
      due:
        (c.due||0)+
        get(
          'SELECT COUNT(*) c FROM platform_solves WHERE user_id=? AND question_id IS NULL AND review_due <= ?',
          uid,
          today(),
        ).c,
      history: get('SELECT COUNT(*) c FROM platform_solves WHERE user_id=?', uid).c,
      published: get("SELECT COUNT(*) c FROM questions WHERE status='published'").c,
      explored: topics.filter((t) => t.state!=='unexplored').length,
      topics: topics.length,
    },
    topics,
    links: all('SELECT * FROM topic_links'),
    continueQs: all(
      `SELECT q.id,q.title,q.difficulty,t.name topic,p.status,p.revealed_at FROM progress p JOIN questions q ON q.id=p.question_id AND q.status='published' LEFT JOIN topics t ON t.id=q.topic_id
      WHERE p.user_id=? AND p.last_visited IS NOT NULL AND (p.status IS NULL OR p.status NOT IN ${solvedSql}) ORDER BY p.last_visited DESC LIMIT 4`,
      uid,
    ),
    recentTopics: all(
      `SELECT t.slug,t.name,MAX(a.at) at FROM activity a JOIN topics t ON t.id=a.topic_id WHERE a.user_id=? AND a.kind='topic_visit' GROUP BY t.id ORDER BY at DESC LIMIT 4`,
      uid,
    ),
    due: revisionQueue(uid).slice(0, 5),
    activity: activityFeed(uid, 8),
    route: all(
      `SELECT t.slug, MIN(a.at) first FROM activity a JOIN questions q ON q.id=a.question_id JOIN topics t ON t.id=q.topic_id WHERE a.user_id=? AND a.kind IN ('status','revision') GROUP BY t.id ORDER BY first`,
      uid,
    ).map((r) => r.slug),
    collections: all(
      `SELECT c.id,c.name,(SELECT COUNT(*) FROM collection_questions WHERE collection_id=c.id) total,
      (SELECT COUNT(*) FROM collection_questions cq JOIN progress p ON p.question_id=cq.question_id AND p.user_id=c.user_id WHERE cq.collection_id=c.id AND p.status IN ${solvedSql}) solved
      FROM collections c WHERE c.user_id=? AND c.archived=0 ORDER BY c.id DESC LIMIT 4`,
      uid,
    ),
  });
});
function revisionQueue(uid, horizon=0) {
  return all(
    `SELECT q.id,q.title,q.difficulty,t.name topic,p.status,p.revision_due,p.revision_interval,
      (SELECT MAX(at) FROM revision_attempts r WHERE r.user_id=p.user_id AND r.question_id=q.id) last_rev
    FROM progress p JOIN questions q ON q.id=p.question_id AND q.status='published' LEFT JOIN topics t ON t.id=q.topic_id
    WHERE p.user_id=? AND p.revision_due IS NOT NULL AND p.revision_due <= ? ORDER BY p.revision_due`,
    uid,
    addDays(horizon),
  );
}
const activityFeed=(uid, n) =>
  all(
    `SELECT a.*, q.title, t.name topic_name, t.slug topic_slug FROM activity a LEFT JOIN questions q ON q.id=a.question_id LEFT JOIN topics t ON t.id=a.topic_id
  WHERE a.user_id=? ORDER BY a.id DESC LIMIT ?`,
    uid,
    n,
  );
app.get('/api/revision', requireUser, (req, res) => {
  const uid=req.user.id;
  res.json({
    platform: all(
      'SELECT source, slug, title, review_due due, review_interval, reviews FROM platform_solves WHERE user_id=? AND question_id IS NULL AND review_due <= ? ORDER BY review_due',
      uid,
      today(),
    ),
    due: revisionQueue(uid),
    platformUpcoming: all(
      'SELECT source, slug, title, review_due due FROM platform_solves WHERE user_id=? AND question_id IS NULL AND review_due > ? AND review_due <= ? ORDER BY review_due',
      uid,
      today(),
      addDays(14),
    ),
    upcoming: all(
      `SELECT q.id,q.title,q.difficulty,p.revision_due FROM progress p JOIN questions q ON q.id=p.question_id AND q.status='published' WHERE p.user_id=? AND p.revision_due > ? AND p.revision_due <= ? ORDER BY p.revision_due`,
      uid,
      today(),
      addDays(14),
    ),
    neglected: all(
      `SELECT q.id,q.title,q.difficulty,p.updated_at FROM progress p JOIN questions q ON q.id=p.question_id AND q.status='published' WHERE p.user_id=? AND p.status IN ${solvedSql} AND p.revision_due IS NULL ORDER BY p.updated_at LIMIT 10`,
      uid,
    ),
  });
});

app.get('/api/revision/history', requireUser, (req, res) => {
  const days={ today: 0, 7: 7, 30: 30, 90: 90 }[req.query.period];
  const where=['ra.user_id=?'],
    p=[req.user.id];
  if (days!==undefined) {
    where.push("date(ra.at) >= date('now', ?)");
    p.push(`-${days} days`);
  }
  if (['clean', 'struggled', 'failed'].includes(req.query.outcome)) {
    where.push('ra.outcome=?');
    p.push(req.query.outcome);
  }
  const q=String(req.query.q||'')
    .trim()
    .slice(0, 80);
  if (q) {
    where.push('COALESCE(qq.title, ra.title) LIKE ?');
    p.push(`%${q}%`);
  }
  const items=all(
    `SELECT ra.id, ra.outcome, ra.at, ra.question_id, ra.source, ra.slug, COALESCE(qq.title, ra.title) title, qq.difficulty, t.name topic
    FROM revision_attempts ra LEFT JOIN questions qq ON qq.id=ra.question_id LEFT JOIN topics t ON t.id=qq.topic_id
    WHERE ${where.join(' AND ')} ORDER BY ra.at DESC, ra.id DESC LIMIT 300`,
    ...p,
  );
  const counts={ clean: 0, struggled: 0, failed: 0 };
  for (const i of items) counts[i.outcome]++;
  res.json({ items, counts });
});

for (const col of [
  'lc_rating INTEGER',
  'lc_rank INTEGER',
  'lc_contests INTEGER',
  'lc_solved INTEGER',
  'lc_public INTEGER DEFAULT 0',
]) {
  try {
    db.exec(`ALTER TABLE users ADD COLUMN ${col}`);
  } catch {}
}
app.get('/api/arena/leetcode', requireUser, (req, res) => {
  const guild=req.query.scope==='guild' ? req.user.college_id : null;
  if (req.query.scope==='guild'&&!guild)
    return res.json({ rows: [], me: null, optedIn: !!req.user.lc_public });
  const rows=all(
    `SELECT u.id, u.name, c.short guild, u.lc_rating rating, u.lc_rank global_rank, u.lc_contests contests, u.lc_solved solved,
      CASE WHEN u.badge_until > datetime('now') THEN u.badge_label END badge
    FROM users u LEFT JOIN colleges c ON c.id=u.college_id WHERE u.lc_public=1 AND u.lc_rating IS NOT NULL ${guild ? 'AND u.college_id=?' : ''}
    ORDER BY u.lc_rating DESC, u.lc_solved DESC LIMIT 100`,
    ...(guild ? [guild] : []),
  );
  res.json({
    rows: rows.map(({ id, ...r }, i) => ({ place: i+1, ...r, me: id===req.user.id })),
    optedIn: !!req.user.lc_public,
    hasRating: req.user.lc_rating!=null,
  });
});
app.get('/api/activity', requireUser, (req, res) => res.json(activityFeed(req.user.id, 100)));

const ownCol=(req, res) => {
  const c=get('SELECT * FROM collections WHERE id=? AND user_id=?',+req.params.id, req.user.id);
  if (!c) res.status(404).json({ error: 'Collection not found' });
  return c;
};
app.get('/api/collections', requireUser, (req, res) =>
  res.json(
    all(
      `SELECT c.*,(SELECT COUNT(*) FROM collection_questions WHERE collection_id=c.id) total,
  (SELECT COUNT(*) FROM collection_questions cq JOIN progress p ON p.question_id=cq.question_id AND p.user_id=c.user_id WHERE cq.collection_id=c.id AND p.status IN ${solvedSql}) solved
  FROM collections c WHERE c.user_id=? ORDER BY c.archived, c.id DESC`,
      req.user.id,
    ),
  ),
);
app.post('/api/collections', requireUser, (req, res) => {
  const name=String(req.body?.name||'').trim();
  if (!name) return res.status(400).json({ error: 'Name is required' });
  const r=run(
    'INSERT INTO collections (user_id,name,description) VALUES (?,?,?)',
    req.user.id,
    name.slice(0, 80),
    String(req.body.description||'').slice(0, 300),
  );
  log(req.user.id, 'collection_created', { detail: name });
  res.json({ id: Number(r.lastInsertRowid) });
});
app.get('/api/collections/:id', requireUser, (req, res) => {
  const c=ownCol(req, res);
  if (!c) return;
  const items=all(
    `SELECT q.id,q.title,q.difficulty,t.name topic,p.status,p.revision_due,cq.position FROM collection_questions cq JOIN questions q ON q.id=cq.question_id
    LEFT JOIN topics t ON t.id=q.topic_id LEFT JOIN progress p ON p.question_id=q.id AND p.user_id=? WHERE cq.collection_id=? AND q.status='published' ORDER BY cq.position`,
    req.user.id,
    c.id,
  );
  res.json({ collection: c, items });
});
app.patch('/api/collections/:id', requireUser, (req, res) => {
  const c=ownCol(req, res);
  if (!c) return;
  const b=req.body||{};
  if (b.name!==undefined&&!String(b.name).trim())
    return res.status(400).json({ error: 'Name is required' });
  run(
    'UPDATE collections SET name=?, description=?, archived=? WHERE id=?',
    b.name!==undefined ? String(b.name).trim().slice(0, 80) : c.name,
    b.description!==undefined ? String(b.description).slice(0, 300) : c.description,
    b.archived!==undefined ? (b.archived ? 1 : 0) : c.archived,
    c.id,
  );
  if (Array.isArray(b.order))
    b.order
      .slice(0, 1000)
      .forEach((qid, i) =>
        run(
          'UPDATE collection_questions SET position=? WHERE collection_id=? AND question_id=?',
          i,
          c.id,
          +qid,
        ),
      );
  res.json({ ok: true });
});
app.delete('/api/collections/:id', requireUser, (req, res) => {
  const c=ownCol(req, res);
  if (!c) return;
  run('DELETE FROM collections WHERE id=?', c.id);
  res.json({ ok: true });
});
app.post('/api/collections/:id/questions', requireUser, (req, res) => {
  const c=ownCol(req, res);
  if (!c) return;
  const qid=+req.body?.question_id;
  const pos=get(
    'SELECT COALESCE(MAX(position),-1)+1 n FROM collection_questions WHERE collection_id=?',
    c.id,
  ).n;
  run(
    'INSERT INTO collection_questions (collection_id,question_id,position) VALUES (?,?,?) ON CONFLICT DO NOTHING',
    c.id,
    qid,
    pos,
  );
  log(req.user.id, 'collected', { question_id: qid, detail: c.name });
  res.json({ ok: true });
});
app.delete('/api/collections/:id/questions/:qid', requireUser, (req, res) => {
  const c=ownCol(req, res);
  if (!c) return;
  run(
    'DELETE FROM collection_questions WHERE collection_id=? AND question_id=?',
    c.id,
    +req.params.qid,
  );
  res.json({ ok: true });
});

app.post('/api/me/sync', requireUser, async (req, res) => {
  const u=req.user,
    out={ synced_at: new Date().toISOString(), errors: {} },
    accepted=[];
  if (u.lc_username) {
    try {
      const p=await leetcodeProfile(u.lc_username);
      const topics={};
      for (const [slug, tags] of Object.entries(LC_TOPIC_TAGS))
        topics[slug]=Math.max(0, ...tags.map((t) => p.tags[t]||0));
      out.leetcode={
        username: p.username,
        solved: p.solved,
        topics,
        recent: p.recent.length,
        contest: p.contest,
      };

      run(
        'UPDATE users SET lc_rating=?, lc_rank=?, lc_contests=?, lc_solved=? WHERE id=?',
        p.contest?.rating??null,
        p.contest?.rank??null,
        p.contest?.contests??null,
        p.solved?.all??null,
        u.id,
      );
      accepted.push(...p.recent.map((r) => ['leetcode', r]));
    } catch (e) {
      out.errors.leetcode=e.message;
    }
  }
  if (u.cf_handle) {
    try {
      const p=await codeforcesProfile(u.cf_handle);
      out.codeforces={
        handle: p.handle,
        rating: p.rating,
        rank: p.rank,
        solved: p.accepted.length,
      };
      accepted.push(...p.accepted.map((r) => ['codeforces', r]));
    } catch (e) {
      out.errors.codeforces=e.message;
    }
  }

  let matched=0,
    added=0;
  for (const [src, s] of accepted) {
    const q=get('SELECT id FROM questions WHERE source=? AND source_id=?', src, s.slug);
    const r=run(
      `INSERT INTO platform_solves (user_id,source,slug,title,first_solved,last_solved,question_id) VALUES (?,?,?,?,?,?,?)
      ON CONFLICT DO UPDATE SET title=excluded.title, first_solved=MIN(first_solved, excluded.first_solved), last_solved=MAX(last_solved, excluded.last_solved), question_id=COALESCE(excluded.question_id, question_id)`,
      u.id,
      src,
      s.slug,
      s.title,
      s.at,
      s.at,
      q?.id??null,
    );
    if (
      r.changes&&
      !get(
        "SELECT 1 FROM platform_solves WHERE user_id=? AND source=? AND slug=? AND synced_at < datetime('now','-2 seconds')",
        u.id,
        src,
        s.slug,
      )
    )
      added++;
    if (!q) continue;
    run(
      'INSERT INTO progress (user_id,question_id,imported_accepted) VALUES (?,?,1) ON CONFLICT DO UPDATE SET imported_accepted=1',
      u.id,
      q.id,
    );
    matched++;
  }
  out.matched=matched;
  out.added=added;
  out.history=get('SELECT COUNT(*) c FROM platform_solves WHERE user_id=?', u.id).c;
  run('UPDATE users SET platform_stats=? WHERE id=?', J(out), u.id);
  if (matched)
    log(u.id, 'import', { detail: `${matched} accepted problems matched from linked accounts` });
  res.json(out);
});

const blankVariant=(v) =>
  !['title', 'scenario', 'statement', 'io_desc'].some((k) => String(v[k]||'').trim());
function compose(req, res) {
  const id=req.params.id ?+req.params.id : null;
  const prev=id ? get('SELECT * FROM questions WHERE id=?', id) : {};
  if (id&&!prev) return res.status(404).json({ error: 'Question not found' });
  const qb=req.body?.question||{},
    vs=(req.body?.variants||[]).filter((v) => !blankVariant(v));
  const qErr=validateQuestion({ ...prev, ...qb });
  const vErr=vs.map((v) => validateVariant(v, qb.title||prev.title));
  if (Object.keys(qErr).length||vErr.some((e) => Object.keys(e).length))
    return res.status(400).json({
      error: 'Some fields need attention before saving.',
      errors: {
        question: qErr,
        variants: (req.body?.variants||[]).map((v) =>
          blankVariant(v) ? {} : vErr[vs.indexOf(v)],
        ),
      },
    });
  db.exec('BEGIN');
  try {
    const qid=id||Number(upsert('questions', Q_FIELDS, norm(qb, Q_FIELDS)).lastInsertRowid);
    if (id) {
      upsert('questions', Q_FIELDS, norm(qb, Q_FIELDS), id);
      noteRewrite(prev, id);
    }
    const keep=[];
    for (const v of vs) {
      const data=norm(v, V_FIELDS);
      if (v.id&&get('SELECT id FROM variants WHERE id=? AND question_id=?', v.id, qid)) {
        upsert('variants', V_FIELDS, data, v.id);
        keep.push(v.id);
      } else
        keep.push(
          Number(upsert('variants', V_FIELDS, { ...data, question_id: qid }).lastInsertRowid),
        );
    }
    run(
      `DELETE FROM variants WHERE question_id=? AND id NOT IN (${keep.map(() => '?').join(',')||'NULL'})`,
      qid,
      ...keep,
    );
    db.exec('COMMIT');
    res.json({ id: qid });
  } catch (e) {
    db.exec('ROLLBACK');
    if (/UNIQUE/.test(e.message))
      return res.status(409).json({
        error: 'Another question already uses this source + identifier.',
        errors: { question: { source_id: 'Duplicate identifier.' }, variants: [] },
      });
    throw e;
  }
}

const admin=express.Router();
admin.use(requireAdmin);
const Q_FIELDS=[
  'title',
  'source',
  'source_id',
  'source_url',
  'difficulty',
  'topic_id',
  'related_topics',
  'tags',
  'statement',
  'examples',
  'constraints',
  'io_desc',
  'hints',
  'approach',
  'time_c',
  'space_c',
  'image_url',
  'image_alt',
  'image_place',
  'status',
  'templates',
  'premium',
];
const V_FIELDS=[
  'title',
  'scenario',
  'statement',
  'io_desc',
  'examples',
  'constraints',
  'hints',
  'image_url',
  'image_alt',
  'status',
  'templates',
];
const norm=(b, fields) =>
  Object.fromEntries(
    fields
      .filter((f) => b[f]!==undefined)
      .map((f) => [
        f,
        Array.isArray(b[f])||(f==='templates'&&typeof b[f]==='object')
          ? J(b[f]??{})
          : b[f]===''&&f==='source_id'
            ? null
            : b[f],
      ]),
  );

function validateQuestion(q) {
  const e={};
  if (!q.title?.trim()) e.title='Title is required, even for drafts.';
  if (q.status==='published') {
    if (!q.topic_id) e.topic_id='Choose a primary topic before publishing.';
    if (!q.statement?.trim()) e.statement='A problem statement is required to publish.';
    if (!['Easy', 'Medium', 'Hard'].includes(q.difficulty??'Medium'))
      e.difficulty='Pick a difficulty.';
  }
  if (q.source_url&&!/^https?:\/\//.test(q.source_url))
    e.source_url='Source URL must start with http(s)://';
  return e;
}
function validateVariant(v, canonicalTitle) {
  const e={},
    ex=typeof v.examples==='string' ? JSON.parse(v.examples||'[]') : v.examples||[];
  if (!v.title?.trim()) e.title='Title is required.';
  if (v.status==='published') {
    if (
      canonicalTitle&&
      `${v.title} ${v.scenario} ${v.statement}`.toLowerCase().includes(canonicalTitle.toLowerCase())
    )
      e.title='The variant reveals the canonical problem name. Rephrase it.';
    if (!v.scenario?.trim()) e.scenario='Describe the scenario.';
    if (!v.statement?.trim()) e.statement='A self-contained statement is required.';
    if (!v.io_desc?.trim()) e.io_desc='Describe the input and output.';
    if (!ex.length||ex.some((x) => !x.input||!x.output))
      e.examples='Add at least one example with input and output.';
    if (
      /\b(asked (at|by)|real interview at|from (google|amazon|meta|microsoft|apple)'?s?)\b/i.test(
        `${v.scenario} ${v.statement}`,
      )
    )
      e.scenario='Remove claims about company provenance; they are not verified.';
  }
  return e;
}
const upsert=(table, fields, data, id) => {
  const keys=Object.keys(data);
  if (id)
    return run(
      `UPDATE ${table} SET ${keys.map((k) => `${k}=?`).join(',')}, updated_at=datetime('now') WHERE id=?`,
      ...keys.map((k) => data[k]),
      id,
    );
  return run(
    `INSERT INTO ${table} (${keys.join(',')}) VALUES (${keys.map(() => '?').join(',')})`,
    ...keys.map((k) => data[k]),
  );
};

admin.get('/questions', (req, res) =>
  res.json(listQuestions(req.user, { ...req.query, pub: req.query.pub||'any', limit: 50 })),
);
admin.get('/questions/:id', (req, res) => {
  const q=parse(get('SELECT * FROM questions WHERE id=?',+req.params.id));
  if (!q) return res.status(404).json({ error: 'Question not found' });
  res.json({
    question: q,
    variants: all('SELECT * FROM variants WHERE question_id=? ORDER BY id', q.id).map((v) =>
      parse(v),
    ),
  });
});
const saveQuestion=(req, res) => {
  const id=req.params.id ?+req.params.id : null;
  const prev=id ? get('SELECT * FROM questions WHERE id=?', id) : {};
  if (id&&!prev) return res.status(404).json({ error: 'Question not found' });
  const data=norm(req.body||{}, Q_FIELDS);
  const errors=validateQuestion({ ...prev, ...req.body });
  if (Object.keys(errors).length)
    return res.status(400).json({ error: 'Please fix the highlighted fields.', errors });
  try {
    const r=upsert('questions', Q_FIELDS, data, id);
    if (id) noteRewrite(prev, id);
    res.json({ id: id||Number(r.lastInsertRowid) });
  } catch (e) {
    if (/UNIQUE/.test(e.message))
      return res.status(409).json({
        error: 'Another question already uses this source + identifier.',
        errors: { source_id: 'Duplicate identifier.' },
      });
    throw e;
  }
};

admin.get('/requested', (req, res) =>
  res.json(
    all(`SELECT source, slug, MAX(title) title, COUNT(DISTINCT user_id) learners, MAX(last_solved) last_solved
  FROM platform_solves WHERE question_id IS NULL GROUP BY source, slug ORDER BY learners DESC, last_solved DESC LIMIT 100`),
  ),
);
admin.post('/templates/leetcode', async (req, res) => {
  try {
    res.json(await leetcodeSnippets(String(req.body?.slug||'')));
  } catch (e) {
    res.status(e.status||502).json({ error: e.message });
  }
});
admin.post('/compose', compose);
admin.put('/compose/:id', compose);
admin.post('/questions', saveQuestion);
admin.put('/questions/:id', saveQuestion);
admin.post('/questions/:id/duplicate', (req, res) => {
  const q=get('SELECT * FROM questions WHERE id=?',+req.params.id);
  if (!q) return res.status(404).json({ error: 'Question not found' });
  const data=Object.fromEntries(Q_FIELDS.map((f) => [f, q[f]]));
  Object.assign(data, { title: `${q.title} (copy)`, source_id: null, status: 'draft' });
  res.json({ id: Number(upsert('questions', Q_FIELDS, data).lastInsertRowid) });
});
admin.delete('/questions/:id', (req, res) => {
  const q=get('SELECT status FROM questions WHERE id=?',+req.params.id);
  if (!q) return res.status(404).json({ error: 'Question not found' });
  if (
    q.status!=='draft'||
    get('SELECT COUNT(*) c FROM progress WHERE question_id=?',+req.params.id).c
  )
    return res
      .status(409)
      .json({ error: 'Only unused drafts can be deleted. Archive this question instead.' });

  const id=+req.params.id;
  run('DELETE FROM collection_questions WHERE question_id=?', id);
  run('DELETE FROM revision_attempts WHERE question_id=?', id);
  run('UPDATE platform_solves SET question_id=NULL WHERE question_id=?', id);
  run('DELETE FROM questions WHERE id=?', id);
  res.json({ ok: true });
});
const saveVariant=(req, res) => {
  const id=req.params.vid ?+req.params.vid : null;
  const prev=id ? get('SELECT * FROM variants WHERE id=?', id) : {};
  if (id&&!prev) return res.status(404).json({ error: 'Variant not found' });
  const qid=id ? prev.question_id :+req.params.id;
  const q=get('SELECT title FROM questions WHERE id=?', qid);
  if (!q) return res.status(404).json({ error: 'Question not found' });
  const merged={ ...parse({ ...prev }), ...req.body };
  const errors=validateVariant(merged, q.title);
  if (Object.keys(errors).length)
    return res.status(400).json({ error: 'This variant is not ready to publish.', errors });
  const data=norm(req.body||{}, V_FIELDS);
  if (!id) data.question_id=qid;
  const r=upsert('variants', V_FIELDS, data, id);
  res.json({ id: id||Number(r.lastInsertRowid) });
};
admin.post('/questions/:id/variants', saveVariant);
admin.put('/variants/:vid', saveVariant);
admin.delete('/variants/:vid', (req, res) => {
  run('DELETE FROM variants WHERE id=?',+req.params.vid);
  res.json({ ok: true });
});

admin.post('/upload', (req, res) => {
  const m=/^data:(image\/(png|jpeg|webp|gif|svg\+xml));base64,(.+)$/.exec(
    req.body?.dataUrl||'',
  );
  if (!m) return res.status(400).json({ error: 'Upload a PNG, JPEG, WebP, GIF or SVG image.' });
  const buf=Buffer.from(m[3], 'base64');
  if (buf.length>5*1024*1024)
    return res.status(413).json({ error: 'Images must be under 5 MB.' });
  const name=`${Date.now()}-${randomBytes(4).toString('hex')}.${m[2].replace('svg+xml', 'svg').replace('jpeg', 'jpg')}`;
  writeFileSync(`${UPLOADS}/${name}`, buf);
  res.json({ url: `/uploads/${name}` });
});

admin.post('/topics', (req, res) => {
  const b=req.body||{};
  const slug=String(b.slug||b.name||'')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  if (!b.name?.trim()||!slug) return res.status(400).json({ error: 'Topic name is required.' });
  try {
    const r=run(
      'INSERT INTO topics (slug,name,description,ord,map_x,map_y,on_map) VALUES (?,?,?,?,?,?,?)',
      slug,
      b.name.trim(),
      b.description||'',
      get('SELECT COALESCE(MAX(ord),0)+1 n FROM topics').n,
      +b.map_x||50,
      +b.map_y||50,
      b.on_map===false ? 0 : 1,
    );
    res.json({ id: Number(r.lastInsertRowid) });
  } catch {
    res.status(409).json({ error: 'A topic with that slug already exists.' });
  }
});
admin.put('/topics/:id', (req, res) => {
  const t=get('SELECT * FROM topics WHERE id=?',+req.params.id);
  if (!t) return res.status(404).json({ error: 'Topic not found' });
  const b={ ...t, ...req.body };
  if (!String(b.name).trim()) return res.status(400).json({ error: 'Topic name is required.' });
  run(
    'UPDATE topics SET name=?,description=?,ord=?,map_x=?,map_y=?,on_map=?,image_url=?,archived=? WHERE id=?',
    b.name,
    b.description,
    +b.ord,
    Math.min(Math.max(+b.map_x, 2), 98),
    Math.min(Math.max(+b.map_y, 4), 96),
    b.on_map ? 1 : 0,
    b.image_url||null,
    b.archived ? 1 : 0,
    t.id,
  );
  if (Array.isArray(req.body.prereqs)) {
    const ids=req.body.prereqs.map(Number).filter((x) => x&&x!==t.id);

    const dependsOn=(from, target, seen=new Set()) =>
      from===target||
      (!seen.has(from)&&
        (seen.add(from),
        all('SELECT from_id FROM topic_links WHERE to_id=?', from).some((r) =>
          dependsOn(r.from_id, target, seen),
        )));
    run('DELETE FROM topic_links WHERE to_id=?', t.id);
    const bad=ids.filter((pid) => dependsOn(pid, t.id));
    ids
      .filter((pid) => !bad.includes(pid))
      .forEach((pid) =>
        run('INSERT OR IGNORE INTO topic_links (from_id,to_id) VALUES (?,?)', pid, t.id),
      );
    if (bad.length)
      return res
        .status(400)
        .json({ error: 'Some prerequisites were skipped because they would create a cycle.' });
  }
  res.json({ ok: true });
});
admin.get('/topics', (req, res) =>
  res.json({
    topics: all(
      'SELECT t.*, (SELECT COUNT(*) FROM questions WHERE topic_id=t.id) n FROM topics t ORDER BY t.archived, t.ord',
    ),
    links: all('SELECT * FROM topic_links'),
  }),
);

function bulkCheck(rows) {
  const topics=Object.fromEntries(all('SELECT id,slug FROM topics').map((t) => [t.slug, t.id]));
  return (Array.isArray(rows) ? rows : []).map((r, i) => {
    const row={
      ...r,
      status: r.status==='published' ? 'published' : 'draft',
      topic_id: r.topic_id||topics[r.topic]||null,
    };
    const errors=validateQuestion(row);
    if (r.topic&&!topics[r.topic]) errors.topic=`Unknown topic slug "${r.topic}".`;
    const dup=
      r.source_id&&
      get(
        'SELECT id,title FROM questions WHERE source=? AND source_id=?',
        r.source||'leetcode',
        r.source_id,
      );
    return { index: i, title: r.title||'(untitled)', row, errors, duplicate: dup||null };
  });
}
admin.post('/bulk/preview', (req, res) => res.json(bulkCheck(req.body?.rows)));
admin.post('/bulk/apply', (req, res) => {
  const checked=bulkCheck(req.body?.rows);
  let created=0;
  db.exec('BEGIN');
  try {
    for (const c of checked) {
      if (Object.keys(c.errors).length||c.duplicate) continue;
      const { variants=[], ...q }=c.row;
      const r=upsert('questions', Q_FIELDS, norm({ source: 'leetcode', ...q }, Q_FIELDS));
      for (const v of variants)
        upsert('variants', V_FIELDS, {
          ...norm({ ...v, status: 'draft' }, V_FIELDS),
          question_id: Number(r.lastInsertRowid),
        });
      created++;
    }
    db.exec('COMMIT');
  } catch (e) {
    db.exec('ROLLBACK');
    return res.status(400).json({ error: e.message });
  }
  res.json({ created, skipped: checked.length-created });
});

admin.get('/ai/status', (req, res) => res.json({ configured: false, provider: null }));
admin.post('/ai/generate', (req, res) =>
  res.status(501).json({
    error:
      'AI generation is not configured. Write content manually or add a provider in server/providers.js.',
  }),
);

const snapshotTokenOk=(req) => {
  const t=process.env.SNAPSHOT_TOKEN||'',
    m=/^Bearer (.+)$/.exec(req.get('authorization')||'');
  return (
    t.length>=24&&
    !!m&&
    timingSafeEqual(
      createHash('sha256').update(m[1]).digest(),
      createHash('sha256').update(t).digest(),
    )
  );
};
app.get(
  '/api/admin/content/snapshot',
  snapLimit,
  (req, res, next) => (snapshotTokenOk(req) ? next() : requireAdmin(req, res, next)),
  (req, res) => {
    res.set({
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': 'attachment; filename="snapshot.json"',
    });
    res.send(stringify(exportSnapshot(db, { publicOnly: !req.user||req.query.public==='1' })));
  },
);
app.use('/api/admin', admin);
app.use('/api/arena/admin', arenaAdmin);
app.use('/api/arena', feed);
app.use('/api/arena', arena);
app.use('/api/premium', premium);
app.use('/api/store', store);
app.use('/api/ai', ai);
app.use('/api/lore', lore);
const { challenges, challengesAdmin }=challengeRoutes(grantPremium);
app.use('/api/challenges', challenges);
app.use('/api/cosmetics', cosmetics);
app.use('/api/admin/cosmetics', cosmeticsAdmin);
app.use('/api', events);
app.use('/api/admin/events', eventsAdmin);
app.use('/api/admin/challenges', challengesAdmin);
app.use('/api/admin/lore', loreAdmin);

app.use(
  '/api/admin/insights',
  (req, res, next) => (req.method==='GET' ? next() : teamLimit(req, res, next)),
  insights,
);
app.use(
  '/api/admin/team',
  (req, res, next) => (req.method==='GET' ? next() : teamLimit(req, res, next)),
  team,
);
app.use('/api', practice);
app.use('/api/admin', practiceAdmin);
app.use('/api/admin/store', storeAdmin);
app.use('/api/admin/premium', premiumAdmin);

app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

app.use((err, req, res, next) => {
  const status=err.status>=400&&err.status<500 ? err.status : 500;
  if (status===500) console.error(err.message);
  res.status(status).json({
    error:
      status===413
        ? 'That request is too large.'
        : status<500
          ? 'The request could not be read.'
          : 'Something went wrong on the server.',
  });
});

if (existsSync('dist')) {
  app.use('/assets', express.static('dist/assets', { immutable: true, maxAge: '365d' }));
  app.use(
    express.static('dist', {
      setHeaders: (res, path) => {
        if (path.endsWith('.html')||path.endsWith('sw.js')||path.endsWith('.webmanifest'))
          res.set('Cache-Control', 'no-cache');
      },
    }),
  );
  app.get('/{*splat}', (req, res) => {
    res.set('Cache-Control', 'no-cache');
    res.sendFile('index.html', { root: 'dist' });
  });
}
const port=process.env.PORT||4000;
app.listen(port, () => console.log(`DSA Expedition API on :${port}`));

const awake=process.env.KEEP_AWAKE_URL||process.env.RENDER_EXTERNAL_URL;
if (awake)
  setInterval(
    () =>
      fetch(`${awake.replace(/\/$/, '')}/api/health`, { signal: AbortSignal.timeout(20000) }).catch(
        (e) => console.error('keep awake', e.message),
      ),
    10*60e3,
  ).unref();
