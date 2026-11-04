# Ahead: session-by-session prompts

`docs/STATUS.md` and `docs/API.md` don't exist yet. Claude creates them in session 1, inside the new Ahead repo.

Use a **fresh session for every numbered step**. Switch models in the model picker. Begin every session after the first with the prompt below, then the step's own prompt.

```
Read docs/STATUS.md and AHEAD-BUILD-PROMPT.md (only the sections this task needs). Read only the files you will change. Do ONLY this task. When done: run the tests, update docs/STATUS.md, then tell me what changed, how to test it, and what I must configure by hand.
```

O = Opus, S = Sonnet. If a bug survives two Sonnet attempts, switch to Opus and paste what Sonnet tried.

---

## Setup

**1. Plan (O).** Paste the whole of `AHEAD-BUILD-PROMPT.md`. Answer its questions, then:
```
Now write: docs/STATUS.md (checklist of every step below, all unticked), docs/API.md (every endpoint: method, path, role, request, response, errors), docs/SCHEMA.md, and the folder structure. Don't write app code yet.
```
You're building this solo, so if you fall behind, cut in this order: 21 analytics charts (show plain numbers instead), 20 PWA (add it after launch), 19 manual UPI (only if KYC fails), staging (use local only). Never cut 4, 6–8, 14, 16 or 23.

**2. Repo skeleton (S).**
```
Create the monorepo from docs/STATUS.md: Vite+React+TS+Tailwind web app with the design tokens copied from ahead-demo.html, Node+TS API, Docker Compose (api, postgres, worker, caddy), .env.example with where each value comes from, lint, a test runner, a health endpoint. Nothing else.
```

## Auth and deploy

**3. Database + migrations (O).**
```
Implement docs/SCHEMA.md as migrations: users, roles (STUDENT, VERIFIER, ADMIN, SUPER_ADMIN), sessions, semesters, subjects, units, content_items, enrollments unique(user,subject), orders, payment_events unique(event_id), grants, audit_log, uploads, encode_jobs, watch_progress. Indexes on every lookup path. Seed script with me as SUPER_ADMIN.
```

**4. Auth + single session (O).**
```
Signup, login, logout, refresh with rotation and reuse detection, argon2, one active session per student (new login revokes the old), email verification, password reset with hashed single-use tokens, rate limits. Role-guard middleware. Tests: second login revokes the first; a student gets 403 on admin routes; an admin gets 403 on super routes.
```

**5. Deploy to the VPS (S).**
```
Give me exact step-by-step commands to deploy to my Ubuntu VPS: users, SSH keys only, firewall allowing 80/443 from Cloudflare IPs only, Docker, Compose, Caddy, Cloudflare DNS proxied, HTTPS working, Postgres not public, automatic security updates. Then a staging stack on the same VPS.
```

## Video (the riskiest part; do it early)

**6. Encode script (O).** Use your real 2–3 h file.
```
Write the FFmpeg script: 480p + 720p, libx264 veryfast, aac 128k, 6 s segments, keyframes aligned, AES-128 with a key + key info file, master.m3u8. Run it on my file, fix errors, and report encode time vs video length.
```

**7. R2 + CDN + key endpoint (O).**
```
Upload the HLS output to R2, custom domain video.<domain>, cache rule for .ts/.m3u8, verify cf-cache-status HIT on the second request. Bucket CORS for our origins. Key endpoint that returns the key only to the active session. A test page with hls.js that sends the auth token on key requests. Verify every R2/Cloudflare/hls.js detail against current docs and cite them.
```
**Checkpoint:** test it yourself on an Android phone, an iPhone in Safari, and mobile data. If it fails, say "switch to Bunny via VideoProvider" in the next session.

**8. Upload pipeline (O).**
```
Presigned multipart upload straight to R2 under raw/ (create, sign part batches, complete, abort), lifecycle rule for unfinished uploads, encode_jobs queue in Postgres, one worker running one job at a time under nice, statuses queued/encoding/ready/failed, retry, scratch cleanup, delete raw after encode (setting). Tests for the job state machine.
```

## Admin

**9. Content API (S).**
```
CRUD endpoints for semesters, subjects, units, content items, publish/unpublish, following docs/API.md and the existing auth and validation patterns. Pagination. Audit-log entries. Tests for role guards.
```

**10. Admin frontend (S).**
```
Build the lazy-loaded admin portal matching the demo's Studio screens: dashboard, content tree with publish switches, access grants. Use docs/API.md and the existing design tokens. Role-guarded routes.
```

**11. Upload UI (S).**
```
Admin upload screen like the demo: unit picker, file picker, multipart upload with progress, pause/resume, auto-resume after a network drop, encode status polling, PDF upload with signed URLs.
```

**12. Super admin (S).**
```
Create/disable admins (temporary password, forced change on first login), reset admin password, manual grant/revoke by email with granted_by, students list, audit log page. Tests: disabling an admin ends their sessions.
```

## Student site

**13. Public pages (S).**
```
Landing, catalogue with search, course page, legal pages (privacy, terms, refund, contact), matched to ahead-demo.html exactly. Route-level code splitting, skeleton loaders, mobile tab bar + desktop top nav, light/dark.
```

**14. Player (O).**
```
Production player on hls.js via the VideoProvider interface: quality (480p default on mobile), speed, resume, keyboard shortcuts, fullscreen on the wrapper with iOS pseudo-fullscreen, moving name+email watermark, heartbeat every 30 s with batched writes, 401 → "signed out on this device" screen. No raw URLs in the DOM.
```

**15. My learning + profile (S).**
```
My learning with Continue watching (2 taps to play), owned subjects with progress, pending payments; profile with session info. Match the demo.
```

## Payments and email

**16. Gateway payments (O).**
```
PaymentProvider interface + Razorpay adapter in test mode: create order (amount from DB, paise, reuse a pending order), verify checkout signature, webhook with raw-body signature + event-id dedupe in a transaction, idempotent enrolment, refunds revoke access, reconciliation job for stuck orders. Semester pass = one order, many enrolments. Tests: duplicate webhook, bad signature, double payment, refund. Verify against current Razorpay docs.
```

**17. Checkout UI (S).**
```
Checkout sheet like the demo, wired to the order and verify endpoints, success state, receipt.
```

**18. Email (S).**
```
nodemailer via the SMTP relay. Templates: welcome, verify email, reset, receipt, admin invite, access granted, access removed, refund, unit live. Give me the SPF/DKIM/DMARC DNS records to add.
```

**19. Manual UPI fallback (O), only if KYC is in trouble.**
```
Build the "Fallback: manual UPI verification" section of AHEAD-BUILD-PROMPT.md behind PAYMENT_MODE=manual_upi, reusing the order/enrolment/audit code. Include the tests listed there.
```
Then (S): `Build the verifier queue UI and the student proof form like the demo.`

## Finish

**20. PWA (S).**
```
Manifest, icons, a service worker that caches only the app shell (never video, keys or /api), Install button + iOS instructions.
```

**21. Analytics (S).**
```
Super-admin analytics from heartbeats and orders: active students, watch time per video/subject/student, revenue, uploads. Inline SVG charts like the demo. Paginated and indexed queries.
```

**22. Ops (S).**
```
Daily pg_dump to R2 (encrypted) with a documented restore test, Sentry on web + API, uptime monitor on /health, structured logs, log rotation.
```

**23. Security review (O).**
```
Review the whole app against the decision guardrails and the security section: role guards, input validation, CORS, headers, rate limits, secrets, R2 permissions, the key endpoint, the webhook. List concrete issues with file:line, then fix the critical ones.
```

**24. Load test (S writes, O reviews the results).**
```
k6 scripts for login, refresh, key and heartbeat endpoints at ~1,000 virtual users. Tell me how to run them against staging.
```
Then (O): `Here are the k6 results: [paste]. What breaks first and what's the fix?`

**25. Real-device pass (you), plus S for the fixes.** Test 5–10 real phones on mobile data. Give S one bug per message.

**26. Launch checklist (S).**
```
Write docs/LAUNCH.md: env values for prod, switching Razorpay to live keys after KYC, DNS, backups verified, monitoring alerts, how to add a semester, how teachers upload.
```
