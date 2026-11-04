import { db } from '../server/db.js';
import { hash } from '../server/auth.js';

const [email, password]=process.argv.slice(2);
if (!email) {
  console.log('Usage: npm run admin -- you@example.com [password]');
  process.exit(1);
}
const e=email.trim().toLowerCase();
const user=db.prepare('SELECT id FROM users WHERE email=?').get(e);
if (user) {
  db.prepare("UPDATE users SET role='admin' WHERE id=?").run(user.id);
  if (password)
    db.prepare('UPDATE users SET password_hash=? WHERE id=?').run(hash(password), user.id);
  console.log(`${e} is now an admin.`);
} else if (password&&password.length>=8) {
  db.prepare(
    "INSERT INTO users (email,name,password_hash,role,onboarded) VALUES (?,?,?,'admin',0)",
  ).run(e, e.split('@')[0], hash(password));
  console.log(`Created admin ${e}.`);
} else {
  console.log(`No account for ${e}. Pass a password (8+ characters) to create one.`);
  process.exit(1);
}
