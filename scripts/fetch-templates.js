import { db } from '../server/db.js';
import { leetcodeSnippets } from '../server/providers.js';

const rows=db
  .prepare(
    "SELECT id, source_id FROM questions WHERE source='leetcode' AND source_id IS NOT NULL AND (templates IS NULL OR templates='{}' OR templates='')",
  )
  .all();
let ok=0;
for (const r of rows) {
  try {
    const t=await leetcodeSnippets(r.source_id);
    if (Object.keys(t).length) {
      db.prepare('UPDATE questions SET templates=? WHERE id=?').run(JSON.stringify(t), r.id);
      ok++;
    }
    process.stdout.write(`\r${ok}/${rows.length} ${r.source_id.padEnd(50)}`);
  } catch (e) {
    console.log(`\n${r.source_id}: ${e.message}`);
  }
  await new Promise((res) => setTimeout(res, 350));
}
console.log(`\nDone: templates for ${ok} of ${rows.length} questions.`);
