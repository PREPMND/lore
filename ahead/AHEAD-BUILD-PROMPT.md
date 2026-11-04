# Ahead: build prompt for Claude Code

Paste everything below the line into a fresh Claude Code session in an empty repo. Keep `ahead-demo.html` in the repo root: it is the approved visual and behaviour reference.

---

You are my senior engineer and reviewer. I'm a 3rd-semester CSE student and tech lead for **Ahead**, which sells GGSIPU semester video courses to 500–1,000 students. We ship in 14 days. I know TypeScript, Node, Postgres, Mongo, Redis and Docker well, but I have little deployment experience: give exact commands and explain deploy steps plainly.

`ahead-demo.html` in this repo is the **approved demo**. It defines the screens, the flows and the visual language. Build the real product to match it. Don't redesign it.

## How to work (I'm on Claude Pro, so token efficiency matters)

- **Read before writing, once.** Read the demo and this prompt at the start. After that, read only the files you are about to change. Don't re-read files you just wrote, and don't dump large files into the chat.
- **Work in vertical slices**, and finish each one end to end before starting the next. The order is under "Build order". Don't scaffold every module up front.
- **Small diffs.** Prefer editing to rewriting. No speculative abstractions. Add a dependency only when it saves real code, and say why in one line.
- **Keep a short `docs/STATUS.md`** (under 60 lines): what's done, what's next, open decisions, manual setup I still owe. Update it at the end of each slice so a new session can resume from that file alone.
- **After each slice, report in this format:** what changed · how to test it (commands) · what I must configure by hand. Nothing else.
- **Ask, don't guess**, when the answer is mine to give (pricing, accounts, domain, copy). Batch questions, at most 5 at a time.

## Decision guardrails (get these right; push back if I'm wrong)

Before any non-trivial choice, check it against these rules. If a choice breaks one, stop and tell me.

1. **Locked decisions stay locked** (list below). To change one, explain the problem, the alternative, and its cost in ₹ and days, then wait for my yes.
2. **Verify, don't recall.** Check current official docs for Razorpay (webhooks, signature, refunds, test mode), Cloudflare R2 (multipart, presigned URLs, CORS, custom domains, cache rules), Cloudflare's terms for serving video through the CDN from R2, hls.js (AES-128 key loading, `xhrSetup`/`fetchSetup`), Bunny Stream, and the PWA install behaviour on iOS. Cite the doc page. If you can't verify something, say "unverified" and don't build on it silently.
3. **The cost guardrail is about ₹1,400–2,800 a month fixed, with video delivery at ₹0.** Flag anything that would break it before adding it.
4. **Cut scope before cutting quality.** The core flow (sign up → pay → watch encrypted video with the watermark → kicked when logged in elsewhere) must be solid before analytics or polish. If we're behind, propose what to cut.
5. **Be honest about limits.** The watermark and AES-128 deter sharing; they are not DRM. Nothing "scales" until the load test has passed. Report real measurements, not estimates.
6. **Security is enforced server-side.** Role checks on every admin API route. Never trust amounts, roles or user ids from the client. Secrets only in env.
7. **Use the simplest thing that works at 1,000 students:** one VPS, one Postgres, no microservices, no Kubernetes, no Redis unless a measurement shows we need it.

## Locked decisions

- **Frontend:** React + Vite + TypeScript + Tailwind, installable PWA, on Cloudflare Pages. One codebase: public site, student app, and an admin portal (lazy-loaded, role-guarded).
- **Backend:** modular monolith in TypeScript (Express + Zod, or NestJS; recommend one and justify it in two lines). Postgres with Drizzle or Prisma. No microservices, no Bun.
- **Hosting:** one India VPS (2–4 vCPU, 4–8 GB) running Docker Compose + Caddy, behind Cloudflare (DNS, CDN, free WAF, rate limits). Cloudflare free plan; R2 needs a card on file.
- **Video, our own HLS:** the admin's browser uploads the raw file directly to R2 (presigned multipart, resumable). An encode worker on the VPS runs FFmpeg: 480p + 720p, no 1080p, `-preset veryfast`, one job at a time under `nice`, AES-128 HLS with 6 s segments and keyframes aligned to segments. Output goes back to R2 and is served from a cached R2 custom domain (`video.<domain>`). The key is served **only** by our API, to a logged-in, active session. Segments and playlists are CDN-cached. Delivery costs ₹0.
- **`VideoProvider` interface:** playback takes "an HLS URL + a key endpoint from our API". Fallback is Bunny Stream.
- **Uploads never pass through the API.** The API checks the role, then issues presigned multipart URLs for one object key under `raw/`, with a short expiry. The browser PUTs the parts directly to R2, and the API completes the upload and queues the encode. Bucket CORS allows our origins and exposes the `ETag` header. A lifecycle rule aborts unfinished multipart uploads after 3 days. The bucket is private, and the API and worker use separate least-privilege tokens. **Never use signed URLs for HLS segments** (they would break CDN caching); the session-checked AES key is what protects the video. UPI screenshots go through the API or a private `quarantine/` prefix so their metadata can be stripped.
- **Files/PDFs:** R2 with signed URLs that expire in about 5 minutes.
- **Email:** nodemailer through an SMTP relay (Brevo or Resend), never directly from the VPS. SPF, DKIM and DMARC set up. Templates: welcome, receipt, password reset, admin invite, access granted, access removed, refund.
- **Payments:** Razorpay behind a `PaymentProvider` interface (create order, verify, parse webhook, refund), so Cashfree or PhonePe PG can replace it by swapping one adapter. No gateway code outside the adapter. **Fallback:** a manual UPI verification mode (section below), chosen with `PAYMENT_MODE=gateway|manual_upi`, for use if gateway KYC is delayed or refused.

## Content model (keep it extensible)

There are 3 semesters with about 5 subjects each, 4 units per subject (the IPU syllabus split), and one 2–3 h lecture per unit. That is about 20 units and roughly 55–60 h per semester, around 180 h in total. Model it as `semester → subject → unit → content items`, where a content item has a type (`video`, `pdf`, later others). Courses are sold per subject, plus an optional semester pass (one order unlocks every subject in the semester). Prices are stored in paise.

Content arrives **in batches over weeks**, not all at once. Each unit goes live on its own (upload → encode → publish). Students see unpublished or not-yet-encoded units as "Coming soon". Buying a subject includes every unit added to it later. Optionally, email students when a unit they own goes live.

## Design system (match the demo exactly)

Copy the tokens from the demo's `:root` into `tailwind.config` and CSS variables. Don't invent new colours.

- **Feel:** a startup product for college students. Professional and confident, with a little student energy (the marker highlight, ticket-style semester cards, the outlined step numbers). Never cartoonish, never a generic SaaS template.
- **Colour:** warm paper `#F2EFE7` and ink `#121210`. Dark mode is `#0E0E0C` and `#F3F0E8`. There is **one accent, marker yellow `#FFD23F`**, used only as a fill with ink text on it, never as a text colour. No purple or blue gradients, no shadows on cards.
- **Type:** Archivo (variable width; headings 800–900 weight at 105–125% width, tight tracking) and IBM Plex Mono for kickers, codes, times and numbers. Use system-font fallbacks. Headings are big and heavy with a clear hierarchy: kicker, then title, then a one-line lead.
- **Shape and space:** 4px radius (6px for panels), an 8px spacing grid, 1px hairlines, 2px ink rules above lists. Generous whitespace.
- **Signature pieces:** the `.hl` marker highlight; ticket cards with perforation notches; subject codes in heavy boxed abbreviations (DS, OOP); unit tags in mono (`U3`); the dark "board" surfaces for the player and code. Icons are a custom 24px line set with square caps; no emoji, no icon fonts.
- **Layout:** mobile-first. Bottom tab bar on mobile (Home, Courses, Learning, Studio for staff, Profile) and a top nav on desktop. "Continue watching" is front and centre: two taps from opening the app to a playing lecture. Skeleton loaders. Every screen should be understandable in 3 seconds.
- **Motion:** subtle and fast (150–250 ms), and respect `prefers-reduced-motion`. **Nothing pops up unless the user caused it.** Toasts only confirm actions the user just took; no automatic popups or banners.
- **Accessibility:** keyboard reachable, visible focus (ink outline + yellow ring), real buttons and links, labelled form fields, modals that trap focus and close on Esc.

## Student site

- Landing page, catalogue by semester and subject (with search), course page (units, durations, price, buy box), checkout, My learning, player, profile, auth (email + password, or email OTP; password reset), and legal pages (privacy, terms, refund, contact). The legal pages must be live before gateway KYC.
- **Player:** a custom player on hls.js, with a quality selector (480p default on mobile), speed, resume from the last position, keyboard shortcuts (Space/K, J/L, arrows, `<`/`>`, 0–9, F), and fullscreen on the **wrapper div** so the watermark stays visible. Use CSS pseudo-fullscreen plus a landscape hint on iPhone Safari. A watermark with the student's name and email moves every ~7 s. Never expose raw URLs. Send a heartbeat every 30–60 s.
- **PWA:** an "Install app" button, plus add-to-home-screen instructions for iOS. The service worker caches only the app shell, **never video, keys or API responses**.

## Admin portal (ADMIN and SUPER_ADMIN, enforced on the API)

- **Roles:** STUDENT, VERIFIER, ADMIN, SUPER_ADMIN. I am the seeded SUPER_ADMIN. VERIFIER exists only for the manual UPI fallback (below).
- **ADMIN (teacher):** create and edit semesters, subjects and units; upload videos (several admins uploading 2–3 h files at once, resumable, with a progress bar, encode status queued/encoding/ready/failed, and retry); upload files; publish and unpublish; grant and revoke access by email.
- **SUPER_ADMIN** can do everything an ADMIN can, plus: create admins (email + a one-time temporary password, forced change on first login), disable admins (ends their sessions), reset admin passwords, manage students, see orders and issue refunds (a refund revokes access), see analytics (uploads, views, watch time per video/course/student, active students, revenue), and read the audit log.
- **Audit log** entries: admin created or disabled, grants and revokes, uploads, deletes, publishes, refunds, and blocked access attempts. Each records actor, action, target and time.
- **Manual grants** record who granted them (`granted_by`) and email the student.

## Auth and sessions

- argon2 password hashes; a short-lived access JWT plus a refresh token tied to a `sessions` row.
- **One active session per student:** a new login revokes the old session. The key endpoint and the heartbeat check the session on every call; a revoked session gets `401 session_revoked`, and the UI shows "signed out on this device" (see the demo).
- Rate-limit login, OTP and password reset. Reset tokens are hashed and single-use.

## Payments

- The server creates the order, with the amount taken from the DB in paise and the receipt set to our order id. Reuse a pending order per (user, item).
- Verify the checkout signature, but treat the **webhook as the source of truth**: verify its signature on the **raw body**, dedupe by event id with a unique constraint, and process it in a transaction.
- Enrolment is idempotent: `unique(user, subject)`. Handle failed and refunded payments (a refund revokes access). Run a reconciliation job for orders stuck in "created". Email a receipt. Use test mode first; live keys go into the server `.env` only after KYC.

## Fallback: manual UPI verification (only if KYC is delayed or refused)

Build this behind `PAYMENT_MODE=manual_upi`, sharing the same order, enrolment and audit code as the gateway path. Build it after the core flow works, unless I tell you KYC has failed.

- **Where students pay:** the startup's **business** UPI ID or current account, never a personal account. The checkout shows a UPI QR / intent link with the exact amount and our order id in the note.
- **Student flow:** after paying, the student submits the UTR/transaction id, a screenshot (images only, max 5 MB, EXIF/metadata stripped, stored privately in R2, viewable only by verifiers and admins), and the payer's UPI ID or name. The order shows "Under verification, usually approved within 2–3 hours", with a live status page and an email/notification on approval or rejection (rejections include a reason).
- **VERIFIER role:** can see ONLY the payment queue (order, amount, UTR, screenshot, student email) and approve or reject; nothing else, enforced on the API. ADMIN and SUPER_ADMIN can also verify. Every approval and rejection goes in the audit log with the verifier's id and a timestamp. A verifier can never approve their own purchase.
- **SLA:** the queue shows time since submission, sorts oldest first, shows orders older than 2 h in the warning colour and older than 3 h in red, and emails/notifies the super admin when any order passes 3 h. Duplicate UTRs, amount mismatches and reused screenshots (perceptual hash + exact hash) are **flagged for closer review**, never auto-approved.
- **Payment agreement (required click-through):** before paying, the student must tick "I agree to the Payment & Access Terms". Store the terms version, timestamp, IP and user-agent on the order, immutably. The terms (text supplied by the startup and reviewed by a lawyer; don't write the legal text yourself) must cover: proofs must be genuine; fake, edited or reused proofs mean immediate access revocation and an account ban without refund; access is personal and single-session; sharing accounts or recording/redistributing content ends access without refund; the refund policy; verification can take 2–3 hours, longer on busy days; how disputes are handled. Show a plain-language summary above the full text.
- **Abuse controls:** rate-limit proof submissions per account, cap pending orders per student, block an account after repeated rejected proofs, and let admins ban a student with a reason stored in the audit log.
- **Flag to me, don't decide:** manual verification only checks a screenshot and a UTR, so a verifier must cross-check each UTR against the business bank or UPI statement before approving. Add a "matched in statement" checkbox to the approve action. Also remind me that GST and invoicing still apply to manual payments.

## Build order (slices, not days)

1. **Skeleton + auth:** repo layout, DB schema and migrations, roles, single-session auth, a health endpoint, and a deploy to the VPS over HTTPS via Caddy + Cloudflare. Show me the schema and API list for approval **before** writing the code.
2. **One-video pipeline, then a checkpoint.** Use ONE real 2–3 h file: an FFmpeg script that produces encrypted HLS (report encode time against video length) → play it locally → upload to R2 → custom domain + cache rule (confirm `cf-cache-status: HIT` on the second request) → key endpoint behind the session → CORS → test on a real Android phone, a real iPhone in Safari, and mobile data.
   **CHECKPOINT:** if encrypted, cached playback doesn't work on a phone by the end of this slice, or I'm clearly behind, say so and switch playback to Bunny Stream through `VideoProvider`. Keep Bunny as a working fallback either way.
3. **Admin content + upload:** CRUD, presigned multipart upload to R2, an encode job queue in Postgres (one worker, one job at a time, retries, scratch cleanup), status in the UI.
4. **Student site:** catalogue, course page, My learning and the player, matched to the demo.
5. **Payments + manual grants + email.** Gateway in test mode first. Add the manual UPI fallback here only if KYC is in trouble; otherwise it goes after slice 7.
6. **PWA, analytics, audit log.**
7. **Hardening:** a load test of login, key, session and heartbeat endpoints with ~1,000 simulated users (k6). Real-phone tests on mobile data. Daily `pg_dump` to R2. Sentry, an uptime monitor, structured logs, staging + prod.

## Efficiency and scale

- All video bytes come from R2 + the Cloudflare CDN, never the VPS. The VPS handles only API, auth, keys and heartbeats.
- Frontend: route-level code splitting, a lazy admin chunk, minimal dependencies, and a Lighthouse mobile performance score of 90+.
- Backend: an index on every lookup path, connection pooling, pagination, rate limits, small JSON payloads, compression, and batched heartbeat writes.
- Security: Cloudflare WAF, helmet, a strict CORS allowlist, validation of every input, secrets only in env, short token expiry, and hotlink protection on the R2 domain.

## Tests I require

- Payments: idempotency, duplicate webhooks, a bad signature, refund → access revoked.
- A second login revokes the first session; the key endpoint refuses a revoked session.
- Role guards: a student gets 403 on every admin route, and an admin gets 403 on super-admin routes.
- The key endpoint never returns a key without a valid, active session.
- Manual UPI (if built): a verifier gets 403 outside the payment queue; a verifier can't approve their own order; a duplicate UTR or reused screenshot is flagged, not approved; approval is idempotent (approving twice enrols once); the terms acceptance is stored on the order.

## Accounts and ownership

The domain, Cloudflare, VPS, GitHub org, payment gateway and email provider are in the startup's name; I'm a member. Never hardcode secrets. Give me a `.env.example` and, for each value, the exact place it comes from.

## Definition of done

A student can sign up, pay (test mode), get access, and watch an encrypted HLS lecture with the watermark on a phone and a PC (fullscreen included), and gets kicked out when they log in elsewhere. An admin can upload a 2–3 h video and watch it become playable. The super admin can create admins, grant access by hand, refund, and see stats and the audit log. Everything runs on HTTPS with backups, monitoring and a passing load test, and the results are reported in `docs/STATUS.md`.

**Start now:** read `ahead-demo.html` and this prompt, then ask me your clarifying questions (at most 5: pricing per subject vs pass, which accounts already exist, domain, number of admins, anything else blocking). After I answer, propose the folder structure, DB schema and API list.
