# DSA Expedition

**Scenario-based DSA practice, shaped like a journey.** Every problem is a landmark, every topic a region. Practise with original OA-style scenarios that hide the LeetCode problem underneath, write your solution in a calm editor, reveal it when you're ready, submit on the source, and watch the map fill in.

![Expedition home in the Sakura theme](docs/images/home-sakura.jpg)

| | |
|---|---|
| ![Quest log: one search, a list and a readable preview](docs/images/quest-log.jpg) | ![Question workspace: scenario on the left, editor on the right](docs/images/workspace.jpg) |
| ![3D world map of topics](docs/images/world-map.jpg) | ![Contest companion: Codeforces, CodeChef, AtCoder and LeetCode](docs/images/contests.jpg) |
| ![Home in Beyond the Frontier](docs/images/home-frontier.jpg) | ![Workspace in The Way of the Algorithm](docs/images/workspace-way.jpg) |
| ![Premium pass in Arcanum](docs/images/premium-arcanum.jpg) | ![Six themes, four free and two Premium](docs/images/themes.jpg) |

## Highlights

- **Scenario-first practice:** 2–5 original OA-style scenarios per problem hide the canonical title, source and pattern until you reveal them.
- **LeetCode-style workspace:** a description pane and an editor side by side, with draggable dividers, Wide, Focus and full screen. The editor starts from LeetCode's official starter code (the function is renamed while the problem is hidden), folds comment headers, and has font size and wrap controls. There's no autocomplete and no execution, on purpose.
- **A 3D world map:** regions, prerequisite roads, clouds over unexplored regions, your real route, and decluttered labels.
- **Quest log and Next for you:** one search box and a list with a readable preview, plus a short list of picks with the reason for each.
- **Contests:** upcoming Codeforces, CodeChef, AtCoder and LeetCode contests, your history and upsolve list, rating and topic progress, a warm-up before each contest, and a private calendar link with reminders.
- **Rooms:** free voice study rooms with one shared editor, and booked 1-on-1 mock interviews with a private interviewer kit, a phased timer, a role swap and feedback. Audio goes directly between people, so the server stays tiny.
- **Solved log and revision:** link LeetCode/Codeforces, press **Sync now**, keep your history, and turn it into a revision checklist. Solving schedules a review, and clean reviews double the gap.
- **The Arena:** college guilds, an inter-college project exhibition with Sparks, weekly and monthly summit leaderboards, laurels and printable certificates.
- **Six themes:** Sakura, The Way of the Algorithm, Beyond the Frontier and The Archive are free. Hollow Moon and Arcanum are Premium. Each one changes the icons, frames, 3D world, editor colours and wording.
- **Premium (₹200/month, ₹1,999/year):** exclusive OA scenarios, AI scenarios, pattern drills, premium themes and the store, paid through Razorpay.
- **Question Studio for admins:** compose questions and scenarios together, fetch LeetCode templates, work through what learners solved, manage topics, and bulk-import JSON.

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

The first account registered becomes **admin**, so to try it locally just sign up on http://localhost:5173. To add another admin, use `npm run admin` below. Every Studio tool and service is listed in **[docs/FEATURES.md](docs/FEATURES.md)**.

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
| **Route-level code splitting** | Pages, the editor and Three.js load on demand: the first visit downloads 127 KB gzipped. |
| **Built for phones** | No live blur on phones (it re-renders on every scroll frame), the 3D map loads only when it scrolls near and stops rendering off screen at a lower resolution, animated avatars pause off screen, every animation pauses in a hidden tab, theme fonts load only for the theme in use, and the avatar art loads after first paint (first download 127 KB gzipped). |
| **Cookie JWT with scrypt hashes** | httpOnly + SameSite + Secure cookies keep tokens away from JavaScript; scrypt and constant-time comparison resist cracking and timing attacks. |
| **Defense in depth** | A strict Content Security Policy (hashed inline scripts only), rate limits on auth, sync, uploads and payments, body-size limits, inert uploads (sandbox CSP + nosniff), and server-side Premium gating (HTTP 402). |
| **Razorpay with HMAC verification + an idempotent webhook** | The browser never touches card or UPI data; signatures prove each payment, and settlement can't be applied twice. |
| **Transparent feed ranking** | A weighted score (tech affinity, guild, momentum with time decay, freshness, a little exploration) plus a diversity pass, documented in `server/feed.js`. |
| **Manual sync, no polling** | Respects the LeetCode/Codeforces APIs and keeps the server idle when nobody's using it. |

## Tests


`npm test` runs 62 tests in about 6 seconds. The API tests start the real server in production mode on throwaway databases and cover auth, sessions, access control, Premium gating, payment signatures and idempotency, the feed limit, uploads, SQL injection, body limits and rate limiting. There are also unit tests for starter-code generation.

## Rules the app uses

- **Topic state:** unexplored → in progress → practiced (≥ 50% solved) → strong (≥ 80%, at least 3 questions, nothing due). *Needs revision* wins when anything is due.
- **Mastered:** needs two clean revisions.
- **Synced data:** marked *synced* and never counted as solving it yourself.
