import { readdirSync, readFileSync } from 'node:fs';
import { db } from '../server/db.js';

const DIR='content/new';
const J=JSON.stringify;
const topics=Object.fromEntries(
  db
    .prepare('SELECT slug, id FROM topics')
    .all()
    .map((t) => [t.slug, t.id]),
);
const find=db.prepare("SELECT id, title FROM questions WHERE source='leetcode' AND source_id=?");
const addQ=
  db.prepare(`INSERT INTO questions (title, source, source_id, source_url, difficulty, topic_id, tags, statement, examples, constraints, io_desc, hints, approach, time_c, space_c, status)
  VALUES (?, 'leetcode', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'published')`);
const addV=db.prepare(
  `INSERT INTO variants (question_id, title, scenario, statement, io_desc, examples, constraints, hints, status) VALUES (?,?,?,?,?,?,?,?,'published')`,
);
const hasV=db.prepare('SELECT COUNT(*) n FROM variants WHERE question_id=?');

let made=0,
  scen=0,
  skipped=0;
const problems=[];
for (const f of readdirSync(DIR)
  .filter((x) => x.endsWith('.json'))
  .sort()) {
  for (const e of JSON.parse(readFileSync(`${DIR}/${f}`, 'utf8'))) {
    let q=find.get(e.slug),
      qid=q?.id,
      title=q?.title||e.title;
    if (!q) {
      if (!e.title) {
        problems.push(`${f}: ${e.slug} is not in the bank and has no title`);
        continue;
      }
      if (!topics[e.topic]) {
        problems.push(`${f}: ${e.slug} has unknown topic ${e.topic}`);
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
      made++;
    } else if (e.title&&hasV.get(qid).n) {
      skipped++;
      continue;
    }
    if (hasV.get(qid).n&&!e.title) {
      skipped++;
      continue;
    }
    for (const v of e.variants||[]) {
      const text=`${v.title} ${v.scenario} ${v.statement}`.toLowerCase();
      if (text.includes(title.toLowerCase())) {
        problems.push(`${f}: a scenario for ${e.slug} names the canonical problem`);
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
      scen++;
    }
  }
}
console.log(
  `Added ${made} questions and ${scen} scenarios (${skipped} skipped: already had scenarios).`,
);
if (problems.length) {
  console.log(problems.join('\n'));
  process.exitCode=1;
}
