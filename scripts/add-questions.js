import { db } from '../server/db.js';
import { addNewQuestions } from '../server/newContent.js';

const r=addNewQuestions(db, { all: true });
console.log(
  `Added ${r.made} questions and ${r.scen} scenarios (${r.skipped} skipped: already had scenarios).`,
);
if (r.problems.length) {
  console.log(r.problems.join('\n'));
  process.exitCode=1;
}
