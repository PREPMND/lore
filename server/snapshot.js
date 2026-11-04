import { existsSync, readFileSync, mkdirSync } from 'node:fs';

export const SNAPSHOT_FILE=process.env.CONTENT_SNAPSHOT||'content/snapshot.json';

const contentTables=(db) =>
  db
    .prepare(
      "SELECT name FROM content.sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'",
    )
    .all()
    .map((t) => t.name)
    .sort((a, b) =>
      a==='topics'
        ?-1
        : b==='topics'
          ? 1
          : a==='questions'
            ?-1
            : b==='questions'
              ? 1
              : a.localeCompare(b),
    );

export function exportSnapshot(db, { publicOnly=false }={}) {
  const tables={};
  for (const t of contentTables(db))
    tables[t]=db
      .prepare(`SELECT * FROM content."${t}" ORDER BY rowid`)
      .all()
      .map((r) => ({ ...r }));
  if (publicOnly&&tables.questions) {
    const hidden=new Set(tables.questions.filter((q) => q.premium).map((q) => q.id));
    tables.questions=tables.questions.filter((q) => !hidden.has(q.id));
    if (tables.variants)
      tables.variants=tables.variants.filter((v) => !hidden.has(v.question_id));

    tables.questions=tables.questions.map((q) =>
      q.origin==='imported'
        ? {
            ...q,
            statement: '',
            examples: '[]',
            constraints: '',
            io_desc: '',
            hints: '[]',
            text_removed: 1,
          }
        : q,
    );
  }
  return {
    format: 'dsa-expedition-content',
    version: 1,
    exported_at: new Date().toISOString(),
    public: publicOnly,
    tables,
  };
}

export const stringify=(snap) =>
  `{"format":${JSON.stringify(snap.format)},"version":${snap.version},"exported_at":${JSON.stringify(snap.exported_at)},"public":${!!snap.public},"tables":{\n${Object.entries(
    snap.tables,
  )
    .map(
      ([t, rows]) => `${JSON.stringify(t)}:[\n${rows.map((r) => JSON.stringify(r)).join(',\n')}\n]`,
    )
    .join(',\n')}\n}}\n`;

export function importSnapshot(db, snap) {
  if (snap?.format!=='dsa-expedition-content'||typeof snap.tables!=='object')
    throw new Error('Not a DSA Expedition content snapshot.');
  const have=new Set(contentTables(db));
  db.exec('PRAGMA foreign_keys = OFF');
  db.exec('BEGIN');
  try {
    const keptText=new Map(
      have.has('questions')
        ? db
            .prepare(
              'SELECT id, statement, examples, constraints, io_desc, hints FROM content.questions',
            )
            .all()
            .map((r) => [r.id, { ...r }])
        : [],
    );

    const keepPremium=
      snap.public&&
      have.has('questions')&&
      db
        .prepare('PRAGMA content.table_info(questions)')
        .all()
        .some((c) => c.name==='premium');
    for (const t of [...have].reverse()) {
      if (!snap.tables[t]) continue;
      if (keepPremium&&t==='questions')
        db.exec('DELETE FROM content.questions WHERE COALESCE(premium,0)=0');
      else if (keepPremium&&t==='variants')
        db.exec(
          'DELETE FROM content.variants WHERE question_id NOT IN (SELECT id FROM content.questions WHERE premium=1)',
        );
      else db.exec(`DELETE FROM content."${t}"`);
    }
    let rows=0;
    for (const t of contentTables(db)) {
      const list=snap.tables[t];
      if (!Array.isArray(list)||!list.length) continue;
      const cols=new Set(
        db
          .prepare(`PRAGMA content.table_info("${t}")`)
          .all()
          .map((c) => c.name),
      );
      for (let r of list) {
        if (t==='questions'&&r.text_removed&&keptText.has(r.id))
          r={ ...r, ...keptText.get(r.id) };
        const keys=Object.keys(r).filter((k) => cols.has(k));
        db.prepare(
          `INSERT INTO content."${t}" (${keys.map((k) => `"${k}"`).join(',')}) VALUES (${keys.map(() => '?').join(',')})`,
        ).run(...keys.map((k) => r[k]));
        rows++;
      }
    }
    db.exec('COMMIT');
    return rows;
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  } finally {
    db.exec('PRAGMA foreign_keys = ON');
  }
}

export function importIfFresh(db) {
  if (!existsSync(SNAPSHOT_FILE)) return false;
  importSnapshot(db, JSON.parse(readFileSync(SNAPSHOT_FILE, 'utf8')));
  return true;
}
export const ensureDir=(f) =>
  mkdirSync(f.replace(/[\\/][^\\/]*$/, '')||'.', { recursive: true });
