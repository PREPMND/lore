# Every feature, in one place

A map of everything DSA Expedition does: what it is, where to find it in the app, and where the code lives. Setup is in the [README](../README.md); contributing (themes, cosmetics) is in [CONTRIBUTING.md](../CONTRIBUTING.md).

Legend: 👤 learners · 🛡 admins · 💎 Premium.

## Practice

| Feature | In the app | Code | Notes |
|---|---|---|---|
| Question bank and scenarios | Quest log → a question | `server/index.js`, `src/pages/QuestionPage.tsx` | 2–3 OA-style scenarios hide the canonical title, source and pattern until you reveal them (timer in Settings). |
| Workspace | Question page | `src/components/CodeEditor.tsx`, `src/stubs.ts` | CodeMirror, no autocomplete. Starts from LeetCode's snippet, then the signature stub, then empty. Full screen, focus mode. |
| World map and regions | World map, Regions | `src/pages/MapPage.tsx`, `src/pages/Topics.tsx` | Topics drawn as a journey; admins edit in Question Studio → Topics & map. |
| Collections | Library → Collections | `src/pages/Collections.tsx` | Curated lists. |
| Jump to… | Rail (top), phone top bar, Ctrl/⌘+K or / | `src/components/Jump.tsx`, `DESC` in `src/App.tsx` | One search box for every page (by plain meaning, e.g. "leaderboard" finds Summit) and questions by title (scenario titles stay hidden until revealed). Rail tooltips show the same one-line descriptions; the rail shows labels by default on screens 1280px and wider. |
| Revision | Revision | `server/index.js` (revision routes), `src/pages/Revision.tsx` | Spaced review; synced solves can join the checklist. Organised as a dismissible three-step guide plus tabs: Due today (bank and solved-log items in one list, each with its action), Coming up (14-day chart and a day-by-day list, `platformUpcoming` included), History and Not scheduled. |
| Solved log | Solved log | `src/pages/Solves.tsx`, `server/providers.js` | 👤 Link LeetCode/Codeforces in Settings, sync by hand. Solves stay forever. Unknown problems feed the admin's Requested list. |
| Next for you (Quest box) | Expedition (home) | `/api/next` in `server/growth.js`, `src/components/QuestBox.tsx` | 4 to 5 picks with a one-line reason (due review, weak area, new pattern, your level). Shuffle shows the next set. The same box serves the interview picker and the contest warm-up. |
| Workspace | Any question | `src/components/Split.tsx`, `ScratchNotes.tsx`, `CodeEditor.tsx` | Drag the divider between statement and editor, and between editor and custom input & notes. Sizes saved per device. Text size and word wrap. Full-screen editor on phones. |
| Focus mode | Workspace button, Settings, `?mode=lite` | `lite` in `src/lib.tsx`, rules in `src/styles/finish.css` | Hides every decoration, effect and the intro; plain theme colours. Suggested once on reduced motion or slow connections. |
| Interview readiness | Practice → Readiness | `server/growth.js`, `src/pages/Readiness.tsx` | Score per pattern (up to 3 solved each, less when reviews are overdue), what to solve next, a share card drawn in the browser, and the invite link. |
| Pattern drills | Practice → Pattern drills | `server/drills.js`, `server/patterns.js`, `src/pages/Drills.tsx` | 💎 Four random scenarios, 60 seconds each: name the pattern in your own words. Verdicts: Spot on, Close, Partly there, Not quite, Time's up. A free matcher decides most answers (40 patterns with their names and families); an optional AI judge (`DRILL_AI_*`, any OpenAI-compatible free API) handles the rest, capped at 20 a day per person and `DRILL_AI_DAILY_LIMIT` for the site. Then the reveal: problem, topic, the pattern in plain words. Accuracy per pattern, weakest first. |
| Mock OAs | Practice → Mock OAs | `server/practice.js`, `src/pages/Practice.tsx` | Timed sets, canonical problems hidden until submit. The question scrolls on its own, the editor stays put, full screen button. 🛡 sets in Experience Studio → Mock OAs. 💎 custom mocks. |
| Revision sheets | Premium tools | `server/practice.js` | 💎 Printable notes. |
| AI scenarios | Practice → AI scenarios | `server/ai.js` (Cloudflare Workers AI) | 💎 5/day, AI Plus 10/day, potion credits. Only for problems in your solved log or the bank. |
| Potions | Appear while you practise | `server/ai.js` | Bonus AI credits, decided by the server (rate-limited, weekly cap, verified accounts). |

## You

| Feature | In the app | Code | Notes |
|---|---|---|---|
| Cosmetics gallery | You → Cosmetics | `src/pages/Cosmetics.tsx`, `server/cosmetics.js`, `src/cosmetics/art.tsx`, `src/cosmetics/crew.tsx` | The built-in avatars are the Expedition Crew: twelve portraits of expedition members, each tied to a theme. Free ones sit in bronze medallions; premium ones get gold medallions with gems and small animations. Decorations are drawn with one shared kit (`src/cosmetics/kit.tsx`, classics in `src/cosmetics/classics.tsx`). Premium and achievement pieces are layered: a back layer sits behind the avatar, so dragons, vines and branches weave behind the medallion and out again. They also glow and carry small motion (embers, orbiting planets, foxfire, flapping wings). Free pieces are still. Avatars, decorations and titles come in collections (Dragon Dynasty, Japan After Dark, India: Epics & Heritage, Cosmic & Fantasy, Developer & Competitive, Campus Legends). Try anything on, equip what you've unlocked. Decorations animate (small ones on hover). The collegiate crest takes your colours and monogram. |
| Achievements | Cosmetics page, bottom | `server/cosmetics.js` (`ACHIEVEMENTS`) | Checked on the server against real data: guild champion, verified challenge winner, contest rating, 100 solves, 10 graph/tree solves, 50 clean revisions. They unlock titles and some decorations. |
| Avatar picture | Settings → Avatar | `server/practice.js` (`/avatar/upload`) | PNG/JPEG/WebP, sniffed by content, served inert. |
| Community cosmetics | Store Studio → Cosmetics | `src/cosmetics/community/`, `scripts/check-cosmetics.js` | Artists add one file per item (format in CONTRIBUTING.md); CI checks it; 🛡 the admin decides free/premium/price and publishes. |
| Themes | Settings → Theme | `src/themes/<id>/` | Free: Sakura, Way, Frontier, Archive. 💎 Hollow Moon, Arcanum (ambient layer, reveal effects, trail). Locked themes show what they add, a price and a 90-second preview. |
| Install the app | More (phone) or Settings → App | `src/install.ts`, `public/manifest.webmanifest`, `public/sw.js` | Uses the browser's own install dialog (nothing downloaded from us, so nothing gets flagged). iPhone: Share → Add to Home Screen. The service worker caches nothing; it only shows an offline notice. |
| Full screen | Ctrl/⌘+Shift+F, Esc to leave; More on phones | `src/components/WhatsOn.tsx` (`FullscreenHelper`) | iPhone Safari doesn't allow full screen for pages; installing the app gives the same result. |
| Account and email | Sign up, Settings | `server/auth.js`, `server/mail.js` | Email verification and password reset with hashed single-use tokens; reset signs out every session. |

## Premium and store

| Feature | In the app | Code | Notes |
|---|---|---|---|
| Premium | You → Premium | `server/premium.js` | ₹200/month, ₹1,999/year (env). Razorpay orders, HMAC-verified. |
| Store | Premium page → store | `server/store.js`, `src/pages/Store.tsx` | Themes, avatars, decorations, scenario packs, bundles. Bought once, kept for life; Premium includes everything. The header follows your local time (morning, afternoon, evening, night market) and features a different item each hour. |
| Payment safety | (server) | `server/premium.js` | Amount and currency checked on every payment; webhook events de-duplicated; one payment can never settle twice; refunds take the item back; unpaid orders are reused. |
| Anti-piracy | (server) | `server/guard.js` | Invisible watermark on premium text (`/api/admin/premium/trace` finds the leaker), daily question view cap, account-sharing hints. |

## The Arena

| Feature | In the app | Code | Notes |
|---|---|---|---|
| Summit | Arena → Summit | `server/arena.js`, `src/arena/Summit.tsx` | Weekly/monthly leaderboards (name, guild, points only). Laurels and certificates per `RULES`. |
| Guilds | Arena → Guilds | `server/arena.js` | Colleges. 🛡 approve in Arena Studio → Colleges. |
| LeetCode board | Arena → LeetCode | `server/index.js` (`/api/arena/leetcode`) | Opt-in contest rankings, everyone or your guild. |
| Events | Arena → Events | `server/events.js`, `src/arena/Events.tsx` | Hackathons, inter- and intra-college competitions with banners. Posts go live after 🛡 approval (Arena Studio → Events & champions). Organisers post results. |
| Guild champions | Champions' room (champions only) | `server/events.js` | Each month the top 4 of every guild get a crown, a banner on the Summit and a private chat. 🛡 Admins can open any guild's room to moderate. |
| Challenges | Arena → Challenges | `server/challenges.js`, `src/arena/Challenges.tsx` | Winners upload proof (kept private), 🛡 review it, and winners get Premium days, items, a badge and an institution change. |
| Exhibition and feed | Arena → Exhibition, Feed | `src/arena/Exhibition.tsx`, `server/feed.js` | Projects with Sparks; feed ranking and the 30-minute daily free limit are documented in ADMIN.md. |

## Admin studios 🛡

| Studio | Tabs |
|---|---|
| Insights | Learners, daily/weekly/monthly active, sign-ups, solves, practice totals, top questions, guilds, themes, what needs you. Counts only, no names. Money (revenue, refunds, best sellers) needs the owner key. Code: `server/insights.js`, `src/pages/Insights.tsx`. |
| Question Studio | Questions, Compose, Requested, Topics & map, Bulk JSON |
| Store Studio | Store (prices, bundles, grants), Cosmetics (publish, unlock rules, showcase, community art), Premium |
| Arena Studio | Colleges, Events & champions (approve events, champions' rooms) |
| Experience Studio | Challenges, Mock OAs, Lore intro, Admins (add/remove admins with the owner key) |

## Platform

| Piece | Code | Notes |
|---|---|---|
| Data | `server/db.js`, `server/indexes.js` | `content.db` (question bank, no personal data) attached to `users.db`. Cached statements, hot-query indexes. |
| Security | `server/index.js` | Helmet CSP, rate limits, no-store on the API, inert uploads, lazy-loaded routes. |
| Lore intro | `server/lore.js`, `src/components/LoreIntro.tsx` | Plays for signed-out visitors; 🛡 edit in Experience Studio → Lore. |
| Navigation | `src/App.tsx` | Desktop rail in sections (Journey, Library, Practice, Arena, You, Admin). Phones: a bottom bar plus a More sheet with the same sections, with your account and sign out kept apart. New pages open at the top; Back returns to where you were. |
| Backups | `scripts/backup.js` | `npm run backup`. |
| Question bank in git | `server/snapshot.js`, `scripts/content.js`, `.github/workflows/content-sync.yml` | `content/snapshot.json` is the bank as readable JSON (no user data, no Premium questions). A daily GitHub job copies the live bank into it; a fresh server loads it on first start; `npm run content:export` / `content:import`. Studio → Questions → Download snapshot. |
| Auto-deploy | `.github/workflows/deploy.yml` | Every push to main updates the server (git pull, install, restart). Databases are never touched. |
| Checks | `.github/workflows/ci.yml` | Typecheck, tests, `check:cosmetics`, build. |
| Deploy kit | `Dockerfile`, `render.yaml`, `vercel.json` | Env and hosting are up to you; see `.env.example`. |

## Getting people in, and paid plans

| Feature | Where | Code | Notes |
|---|---|---|---|
| Landing page and free drill | `/` when signed out | `src/pages/Landing.tsx`, `server/public.js` | Three scenarios, no account, free matcher only. |
| Public scenario pages | `/practice`, `/sitemap.xml`, `/robots.txt` | `server/public.js` | Plain HTML for search engines. The first `PUBLIC_SCENARIOS` (40) non-Premium scenarios only. |
| Terms, Privacy, Refunds, Contact | Footer links | `src/pages/Legal.tsx` | Owner details come from `LEGAL_NAME` and `CONTACT_*`. |
| Invites | Readiness page | `server/growth.js` | Both get 7 Premium days once the friend confirms their email. Up to 8 rewarded friends. |
| Codes | 🛡 Store Studio → Premium | `server/coupons.js` | Percent off a plan, or free days. One use per person. |
| Placement Pass | Premium page | `server/premium.js` | 90 days for `PLACEMENT_PAISE` (₹299), once per account. |
| Keep awake | (server) | end of `server/index.js` | Pings its own public address every 10 minutes. |
| LeetCode wording | (server) | `hideImported` in `server/index.js` | Imported statements are never sent to learners, mocks or the AI. Rewriting the text in Studio makes the question ours. |
| Contests | Practice → Contests | `server/contests.js`, `src/pages/Contests.tsx` | Upcoming Codeforces, CodeChef, AtCoder and LeetCode contests (sites marked stale when unreachable); My contests with history and upsolve; Progress (ratings, solves per week, tag and topic coverage); Next for you with a warm-up before a contest. Home shows a one-line strip. |
| Contest reminders | Contests → Reminders | `server/contests.js` | Private `.ics` link with a 30-minute alert, revocable; optional morning email for verified accounts. |
| Study rooms | Practice → Rooms | `server/rooms.js`, `src/pages/Rooms.tsx`, `src/pages/Room.tsx`, `src/rooms/call.ts` | Voice rooms for 2–6 people with one shared editor (Yjs over WebRTC) and an optional problem. Confirmed accounts only. Free, nothing recorded. |
| Mock interviews | Rooms → Mock interviews | `server/rooms.js` | Post a time or book one (only one person can get a slot); a private interviewer kit, 5/30/5-minute phases, a swap, then feedback. Standby pool for no-shows, and a reliability score. |
| Delete account | Settings → Delete account | `server/auth.js` (`POST /api/auth/delete`), `src/pages/Settings.tsx` | Asks for the password, then removes the account and every row tied to it in one transaction. Payment records stay for tax law. The last admin can't delete their account. |
| Run and Check (C++) | Question workspace → Console under the editor | `server/run.js`, `src/run/cpp.ts`, `src/run/Console.tsx` | **Check** runs the question's examples against your `class Solution` method and compares each answer; **Run** runs your own cases from the Input box (one per line, `name = value, …`), or stdin if your code has its own `main()`. C++ only for now; numbers, strings, bools, chars and vectors of them. Compiles on the free Compiler Explorer, backup Wandbox, 12 runs a minute and 300 a day per account. Visible examples only, no hidden tests. |
