import { Router } from 'express';
import { prep } from './db.js';
import { requireAdmin } from './auth.js';
import { ownerKeyOk } from './team.js';

const get=(sql, ...p) => prep(sql).get(...p);
const all=(sql, ...p) => prep(sql).all(...p);
const since=(days) => new Date(Date.now()-days*864e5).toISOString().slice(0, 10);
const range=(q) => ([7, 30, 90].includes(+q) ?+q : 30);

export const insights=Router();
insights.use((req, res, next) => requireAdmin(req, res, next));

insights.get('/', (req, res) => {
  const days=range(req.query.days),
    from=since(days-1),
    today=since(0);
  const active=(n) =>
    get('SELECT COUNT(DISTINCT user_id) n FROM daily_active WHERE day >= ?', since(n-1)).n;

  const fill=(rows) => {
    const m=new Map(rows.map((r) => [r.day, r.n]));
    return Array.from({ length: days }, (_, i) => {
      const d=since(days-1-i);
      return { day: d, n: m.get(d)||0 };
    });
  };
  res.json({
    days,
    people: {
      total: get("SELECT COUNT(*) n FROM users WHERE role <> 'admin'").n,
      new: get("SELECT COUNT(*) n FROM users WHERE role <> 'admin' AND date(created_at) >= ?", from)
        .n,
      verified: get("SELECT COUNT(*) n FROM users WHERE role <> 'admin' AND email_verified=1").n,
      premium: get(
        "SELECT COUNT(*) n FROM users WHERE role <> 'admin' AND premium_until > datetime('now')",
      ).n,
      linked: get(
        'SELECT COUNT(*) n FROM users WHERE lc_username IS NOT NULL OR cf_handle IS NOT NULL',
      ).n,
      in_guild: get('SELECT COUNT(*) n FROM users WHERE college_id IS NOT NULL').n,
      today: get('SELECT COUNT(*) n FROM daily_active WHERE day=?', today).n,
      week: active(7),
      month: active(30),
    },
    series: {
      active: fill(
        all('SELECT day, COUNT(*) n FROM daily_active WHERE day >= ? GROUP BY day', from),
      ),
      signups: fill(
        all(
          "SELECT date(created_at) day, COUNT(*) n FROM users WHERE role <> 'admin' AND date(created_at) >= ? GROUP BY 1",
          from,
        ),
      ),
      solves: fill(
        all(
          "SELECT date(updated_at) day, COUNT(*) n FROM progress WHERE status IN ('solved_independent','solved_hints','mastered') AND date(updated_at) >= ? GROUP BY 1",
          from,
        ),
      ),
    },
    practice: {
      questions_opened: get('SELECT COUNT(*) n FROM question_views WHERE day >= ?', from).n,
      solved: get(
        "SELECT COUNT(*) n FROM progress WHERE status IN ('solved_independent','solved_hints','mastered') AND date(updated_at) >= ?",
        from,
      ).n,
      revisions: get('SELECT COUNT(*) n FROM revision_attempts WHERE date(at) >= ?', from).n,
      mocks_started: get('SELECT COUNT(*) n FROM mock_attempts WHERE date(started_at) >= ?', from)
        .n,
      mocks_finished: get(
        'SELECT COUNT(*) n FROM mock_attempts WHERE submitted_at IS NOT NULL AND date(started_at) >= ?',
        from,
      ).n,
      ai_scenarios: get('SELECT COUNT(*) n FROM ai_scenarios WHERE date(created_at) >= ?', from).n,
      synced_solves: get('SELECT COUNT(*) n FROM platform_solves WHERE date(synced_at) >= ?', from)
        .n,
    },
    top_questions: all(
      `SELECT q.id, q.title, COUNT(*) n FROM question_views v JOIN content.questions q ON q.id=v.question_id
      WHERE v.day >= ? GROUP BY q.id ORDER BY n DESC LIMIT 8`,
      from,
    ),
    themes: all(
      "SELECT theme, COUNT(*) n FROM users WHERE role <> 'admin' GROUP BY theme ORDER BY n DESC",
    ),
    guilds:
      all(`SELECT c.short, c.name, COUNT(u.id) n FROM colleges c JOIN users u ON u.college_id=c.id WHERE c.status='approved'
      GROUP BY c.id ORDER BY n DESC LIMIT 6`),
    todo: {
      events: get("SELECT COUNT(*) n FROM events WHERE status='pending'").n,
      proofs: get("SELECT COUNT(*) n FROM challenge_winners WHERE status='in_review'").n,
      colleges: get("SELECT COUNT(*) n FROM colleges WHERE status='pending'").n,
      requested: get(
        'SELECT COUNT(DISTINCT source || slug) n FROM platform_solves WHERE question_id IS NULL',
      ).n,
      drafts: get('SELECT COUNT(*) n FROM content.cosmetics WHERE published=0').n,
    },
  });
});

insights.post('/money', (req, res) => {
  if (!ownerKeyOk(req.body?.key)) return res.status(403).json({ error: 'Wrong owner key.' });
  const from=since(range(req.body?.days)-1);
  res.json({
    revenue: get(
      "SELECT COALESCE(SUM(amount),0) n FROM payments WHERE status='paid' AND date(paid_at) >= ?",
      from,
    ).n,
    refunds: get(
      "SELECT COALESCE(SUM(amount),0) n FROM payments WHERE status='refunded' AND date(refunded_at) >= ?",
      from,
    ).n,
    payments: get(
      "SELECT COUNT(*) n FROM payments WHERE status='paid' AND date(paid_at) >= ?",
      from,
    ).n,
    all_time: get("SELECT COALESCE(SUM(amount),0) n FROM payments WHERE status='paid'").n,
    by_plan: all(
      "SELECT plan, COUNT(*) n, SUM(amount) amount FROM payments WHERE status='paid' AND date(paid_at) >= ? GROUP BY plan ORDER BY amount DESC",
      from,
    ),
    top_items: all(
      `SELECT i.item_id id, s.name, COUNT(*) n FROM user_items i LEFT JOIN store_items s ON s.id=i.item_id
      WHERE i.source='purchase' AND date(i.at) >= ? GROUP BY i.item_id ORDER BY n DESC LIMIT 8`,
      from,
    ),
  });
});
