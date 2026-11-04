import { db } from './db.js';

const INDEXES=[
  'CREATE INDEX IF NOT EXISTS content.questions_topic_status ON questions(topic_id, status)',
  'CREATE INDEX IF NOT EXISTS content.questions_status ON questions(status, premium)',
  'CREATE INDEX IF NOT EXISTS content.variants_question_status ON variants(question_id, status)',

  'CREATE INDEX IF NOT EXISTS progress_user_due ON progress(user_id, revision_due)',
  'CREATE INDEX IF NOT EXISTS progress_user_status ON progress(user_id, status)',
  'CREATE INDEX IF NOT EXISTS activity_user ON activity(user_id, id)',
  'CREATE INDEX IF NOT EXISTS activity_user_kind ON activity(user_id, kind, at)',
  'CREATE INDEX IF NOT EXISTS revision_attempts_user_question ON revision_attempts(user_id, question_id, at)',
  'CREATE INDEX IF NOT EXISTS revision_attempts_user_at ON revision_attempts(user_id, at)',
  'CREATE INDEX IF NOT EXISTS platform_solves_user_due ON platform_solves(user_id, review_due)',
  'CREATE INDEX IF NOT EXISTS sparks_project ON sparks(project_id, at)',
  'CREATE INDEX IF NOT EXISTS sparks_user ON sparks(user_id)',
  'CREATE INDEX IF NOT EXISTS projects_user ON projects(user_id)',
  'CREATE INDEX IF NOT EXISTS projects_college ON projects(college_id, hidden)',
  'CREATE INDEX IF NOT EXISTS users_college ON users(college_id)',
  'CREATE INDEX IF NOT EXISTS payments_user ON payments(user_id)',
  'CREATE INDEX IF NOT EXISTS mock_attempts_user_set ON mock_attempts(user_id, set_id)',
  'CREATE INDEX IF NOT EXISTS collection_questions_question ON collection_questions(question_id)',
];
for (const sql of INDEXES) {
  try {
    db.exec(sql);
  } catch (e) {
    console.warn('index skipped:', sql.split(' ON ')[0].split(' ').pop(), e.message);
  }
}

try {
  db.exec('PRAGMA optimize');
} catch {}
