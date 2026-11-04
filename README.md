# DSA Expedition

**Scenario-based DSA practice, shaped like a journey.** Every problem is a landmark, every topic a region. Practise with original OA-style scenarios that hide the LeetCode problem underneath, write your solution in a calm editor, reveal it when you're ready, submit on the source, and watch the map fill in.

<!-- Add screenshots to docs/images/ with these names (PNG or WebP, ~1600px wide) -->
![Expedition dashboard](docs/images/dashboard.png)

| | |
|---|---|
| ![World map](docs/images/world-map.png) | ![Quest log](docs/images/quest-log.png) |
| ![Question workspace](docs/images/workspace.png) | ![Focus mode](docs/images/focus-mode.png) |
| ![Solved log](docs/images/solved-log.png) | ![Question Studio](docs/images/studio-compose.png) |
| ![Arena summit](docs/images/arena-summit.png) | ![Exhibition](docs/images/exhibition.png) |
| ![Guilds](docs/images/guilds.png) | ![Certificate](docs/images/certificate.png) |
| ![Feed](docs/images/feed.png) | ![Premium](docs/images/premium.png) |

**Themes:** ![Way](docs/images/theme-way.png) ![Sakura](docs/images/theme-sakura.png) ![Frontier](docs/images/theme-frontier.png) ![Hollow Moon](docs/images/theme-hollow.png)

## Highlights

- **Scenario-first practice:** 2–5 original OA-style scenarios per problem hide the canonical title, source and pattern until you reveal them.
- **LeetCode-style workspace:** tabs on the left and an editor on the right, plus focus mode and true full screen. The editor starts from LeetCode's official starter code (the function is renamed while the problem is hidden), folds comment headers, and has calm colour presets. There's no autocomplete and no execution, on purpose.
- **A 3D world map:** regions, prerequisite roads, clouds over unexplored regions, your real route, and decluttered labels.
- **Quest Log:** one search box, simple tabs, a list plus readable preview.
- **Solved log:** link LeetCode/Codeforces, press **Sync now**, keep your history forever, and turn it into a revision checklist.
- **Spaced revision:** solving schedules a review; clean reviews double the gap.
- **Premium (₹200/month):** an exclusive pack of detailed OA scenarios and an unlimited project feed, paid through Razorpay. Free test mode is supported: put Razorpay test keys in `.env` (see `.env.example`).
- **The Arena:** college guilds (request, then admin approval), an inter-college project exhibition with Sparks, weekly/monthly summit leaderboards, laurels and printable certificates.
- **Four themes:** Sakura (vivid spring Japan), Way (ink and lacquer), Frontier, Hollow Moon (happy Halloween). Each one changes the icons, frames, 3D world, editor palette and wording.
- **Question Studio for admins:** compose questions and scenarios together, fetch LeetCode templates, work through a Requested list of what learners solved, manage topics on the map, and bulk-import JSON.

## Run it

```bash
npm install
npm run dev        # API on :4000 (Express + node:sqlite), web on :5173 (Vite)
```

Requires Node 22.13+ (built-in `node:sqlite`). Production: `npm run build && npm start`.

### Configuration and data

Copy `.env.example` to `.env`; the npm scripts load it automatically. Data lives in two SQLite files, so there's no database server to run:

| File (env var) | Holds | Treat as |
|---|---|---|
| `data/content.db` (`CONTENT_DB_PATH`) | Topics, questions, scenarios, starter code | No personal data: safe to back up, version or share |
| `data/users.db` (`USER_DB_PATH`) | Accounts (scrypt-hashed passwords), progress, solved log, collections, the Arena | Private: restrict access and back it up securely |

The server opens `users.db` and attaches `content.db`, so queries can join both. A database created before the split (`data/expedition.db`) is migrated automatically on first start and kept as `expedition.db.pre-split.bak`. In production the server refuses to start without `JWT_SECRET`.

The first account registered becomes **admin**. Every Studio tool and service is listed in **[docs/FEATURES.md](docs/FEATURES.md)**.

```bash
npm run admin -- you@example.com [password]   # promote or create an admin
npm run import:leetcode                       # load ~110 classic problems (with LeetCode starter code)
npm run templates                             # fill missing LeetCode starter code
npm run seed:premium                          # add the exclusive OA scenario pack (Premium)
```

## Docs

- **[Every feature](docs/FEATURES.md):** each feature and service, where it is in the app and where the code lives.
- **[Contributing](CONTRIBUTING.md):** setup, conventions, adding a theme, the design bar, and where help is wanted.
- **[Starter issues](docs/ISSUES.md):** good first issues and where help is wanted.

## Stack and structure

React 19 + TypeScript + Tailwind v4 (Vite) · React Three Fiber (3D map) · CodeMirror 6 (editor) · Express + `node:sqlite` · cookie-JWT auth.

| Path | What |
|---|---|
| `server/index.js` | API routes; Studio routes under `/api/admin` (admin-only on the server) |
| `server/db.js`, `server/seed.js` | Schema, migrations, starter topics and questions |
| `server/providers.js` | LeetCode/Codeforces lookups (profiles, solves, starter code) |
| `server/arena.js` | The Arena API: college guilds and requests, exhibition and Sparks, summit leaderboards, awards, certificates |
| `src/arena/` | Arena pages: Summit, Feed, Guilds, Exhibition, Laurels, Certificate; generated guild crests |
| `server/premium.js`, `server/feed.js` | Premium plans, Razorpay orders/verification/webhook, admin grants; feed ranking and daily time limit |
| `src/themes/` | **One folder per theme** (tokens and skin, hero scene, cast, perches, peeks, workspace strip, icon style, 3D world look) plus the registry `index.ts`. See [CONTRIBUTING.md](CONTRIBUTING.md#adding-a-theme) |
| `src/components/ThemeArt.tsx`, `Scenery.tsx` | Theme-agnostic frames that place each theme's art (vignettes, perches, peeks, ground strip, hero scenery) |
| `src/world/` | 3D world (`World3D.tsx`), the `WorldTheme` shape, framed explorer |
| `src/pages/` | Dashboard, map, Quest Log, question workspace, revision, Solved log, Studio |
| `src/components/` | Pixel icons, code editor, scratchpad, trail, decorations, UI primitives |
| `src/index.css`, `src/styles/` | Default tokens, surfaces and shared game-UI/Arena styles (no theme-specific rules) |
| `src/stubs.ts` | Signature parsing, starter stubs, function renaming |

## Engineering decisions

| Decision | Why |
|---|---|
| **SQLite (`node:sqlite`), split into `content.db` + `users.db`** | Zero-ops and fast (p50 8–17 ms per API call). The question bank has no personal data, so it can be shared, versioned or rebuilt on its own, while user data stays private. One connection ATTACHes both so queries can still join them. |
| **No foreign keys from user tables to questions** | Lets the content database be swapped or re-imported without touching user data; clean-up happens in app code. |
| **Scenarios hide the source until reveal** | Trains pattern recognition the way real online assessments test it, instead of recall of problem titles. |
| **No judge or code execution** | Keeps the focus on reasoning, removes the riskiest infrastructure (running untrusted code), and keeps hosting cheap. |
| **Theme registry (`src/themes/<id>/`)** | Each theme is one self-contained folder (tokens, scenes, cast, 3D world); shared components never branch on a theme's name. Adding a theme is one folder plus one line. |
| **Route-level code splitting** | Pages, the editor and Three.js load on demand: the first visit downloads 140 KB gzipped instead of 621 KB. |
| **Cookie JWT with scrypt hashes** | httpOnly + SameSite + Secure cookies keep tokens away from JavaScript; scrypt and constant-time comparison resist cracking and timing attacks. |
| **Defense in depth** | A strict Content Security Policy (hashed inline scripts only), rate limits on auth, sync, uploads and payments, body-size limits, inert uploads (sandbox CSP + nosniff), and server-side Premium gating (HTTP 402). |
| **Razorpay with HMAC verification + an idempotent webhook** | The browser never touches card or UPI data; signatures prove each payment, and settlement can't be applied twice. |
| **Transparent feed ranking** | A weighted score (tech affinity, guild, momentum with time decay, freshness, a little exploration) plus a diversity pass, documented in `server/feed.js`. |
| **Manual sync, no polling** | Respects the LeetCode/Codeforces APIs and keeps the server idle when nobody's using it. |

## Tests


`npm test` runs 39 tests in about 3 seconds. The API tests start the real server in production mode on throwaway databases and cover auth, sessions, access control, Premium gating, payment signatures and idempotency, the feed limit, uploads, SQL injection, body limits and rate limiting. There are also unit tests for starter-code generation.

## Rules the app uses

- **Topic state:** unexplored → in progress → practiced (≥ 50% solved) → strong (≥ 80%, at least 3 questions, nothing due). *Needs revision* wins when anything is due.
- **Mastered:** needs two clean revisions.
- **Synced data:** marked *synced* and never counted as solving it yourself.
