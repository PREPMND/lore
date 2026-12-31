import { existsSync, readdirSync, readFileSync } from 'node:fs';

const DIR=process.env.CONTENT_NEW_DIR||'content/new';
const KEY='content_new_applied';
const J=JSON.stringify;

export function addNewQuestions(db, { all=false }={}) {
  const out={
    made: 0,
    scen: 0,
    skipped: 0,
    problems: [],
  };
  if (!existsSync(DIR)) return out;
  db.exec(
    'CREATE TABLE IF NOT EXISTS content.settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)',
  );
  const row=db.prepare('SELECT value FROM content.settings WHERE key=?').get(KEY);
  const applied=new Set(all ? [] : JSON.parse(row?.value||'[]'));
  const topics=Object.fromEntries(
    db
      .prepare('SELECT slug, id FROM content.topics')
      .all()
      .map((t) => [t.slug, t.id]),
  );
  const find=db.prepare(
    "SELECT id, title FROM content.questions WHERE source='leetcode' AND source_id=?",
  );
  const addQ=db.prepare(
    `INSERT INTO content.questions (title, source, source_id, source_url, difficulty, topic_id, tags, statement, examples, constraints, io_desc, hints, approach, time_c, space_c, status)
    VALUES (?, 'leetcode', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'published')`,
  );
  const addV=db.prepare(
    "INSERT INTO content.variants (question_id, title, scenario, statement, io_desc, examples, constraints, hints, status) VALUES (?,?,?,?,?,?,?,?,'published')",
  );
  const hasV=db.prepare('SELECT COUNT(*) n FROM content.variants WHERE question_id=?');
  const files=readdirSync(DIR)
    .filter((x) => x.endsWith('.json'))
    .sort();
  db.exec('BEGIN IMMEDIATE');
  try {
    for (const f of files) {
      let list;
      try {
        list=JSON.parse(readFileSync(`${DIR}/${f}`, 'utf8'));
      } catch (e) {
        out.problems.push(`${f}: ${e.message}`);
        continue;
      }
      for (const e of list) {
        if (applied.has(e.slug)) continue;
        const q=find.get(e.slug);
        let qid=q?.id;
        const title=q?.title||e.title;
        if (!q) {
          if (!e.title) {
            out.problems.push(`${f}: ${e.slug} is not in the bank and has no title`);
            continue;
          }
          if (!topics[e.topic]) {
            out.problems.push(`${f}: ${e.slug} has unknown topic ${e.topic}`);
            continue;
          }
          qid=Number(
            addQ.run(
              e.title,
              e.slug,
              `https://leetcode.com/problems/${e.slug}/`,
              e.difficulty,
              topics[e.topic],
              J(e.tags||[]),
              e.statement,
              J(e.examples||[]),
              e.constraints||'',
              e.io||'',
              J(e.hints||[]),
              e.approach||'',
              e.time||'',
              e.space||'',
            ).lastInsertRowid,
          );
          out.made++;
        } else if (hasV.get(qid).n) {
          out.skipped++;
          applied.add(e.slug);
          continue;
        }
        for (const v of e.variants||[]) {
          const text=`${v.title} ${v.scenario} ${v.statement}`.toLowerCase();
          if (text.includes(title.toLowerCase())) {
            out.problems.push(`${f}: a scenario for ${e.slug} names the canonical problem`);
            continue;
          }
          addV.run(
            qid,
            v.title,
            v.scenario,
            v.statement,
            v.io,
            J(v.examples||[]),
            v.constraints||'',
            J(v.hints||[]),
          );
          out.scen++;
        }
        applied.add(e.slug);
      }
    }
    db.prepare(
      'INSERT INTO content.settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value',
    ).run(KEY, J([...applied].sort()));
    db.exec('COMMIT');
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
  return out;
}
