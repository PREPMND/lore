# Starter issues for GitHub

Copy each block into a new GitHub issue: the heading is the title, and the labels line lists the labels. They're ordered so the early ones unblock the later ones. Before filing, create these labels:

| Label | Use |
|---|---|
| `good first issue` | small and self-contained |
| `help wanted` | needs an owner |
| `premium` | Premium features |
| `theme` | themes and decoration |
| `server` | Express and SQLite |
| `frontend` | React UI |
| `a11y` | accessibility |
| `infra` | hosting and builds |
| `growth` | sharing and acquisition |
| `content` | questions and scenarios |
| `docs` | documentation |

If you have the GitHub CLI and a repository, you can file one from the terminal, for example:

```bash
gh issue create --title "Server tests for auth, gating and payments" --label server --label "help wanted" --body-file issue-1.md
```

---

### 1. Server tests for auth, gating and payments
**Labels:** `server`, `help wanted`

Add a test suite using `node --test` and a throwaway database (`USER_DB_PATH` and `CONTENT_DB_PATH` pointing at temp files).

- [ ] Sign up, log in, `/auth/me` and theme PATCH (an invalid slug is rejected)
- [ ] A premium question returns 402 for a free user and 200 for a member
- [ ] `/premium/verify` rejects a bad HMAC; the webhook settlement is idempotent
- [ ] The feed tick is capped at 35 s and stops at 30 minutes per UTC day for free users
- [ ] An `npm test` script

### 2. Unit tests for `src/stubs.ts`
**Labels:** `frontend`, `good first issue`

Cover signature parsing, stub generation per language, and `renameFunction`. Include the case where a `TreeNode` comment contains a constructor call, and the case where the function is inside `class Solution`.

### 3. Production deployment with backups
**Labels:** `infra`, `help wanted`

Document and script a single-node deployment (Fly.io, Render or a VPS):

- [ ] Persistent disk for `content.db` and `users.db`
- [ ] Nightly backups using `VACUUM INTO`, with 14 days kept off-box
- [ ] `JWT_SECRET` and the Razorpay keys set as secrets; HTTPS; `NODE_ENV=production`
- [ ] A health-check route
- [ ] A section in the README

### 4. Public landing page
**Labels:** `frontend`, `growth`

The logged-out `/` should explain the product in one screen:

- [ ] The hero and the four theme previews
- [ ] One live sample scenario: read-only, with reveal
- [ ] "Free forever" core features and a Premium teaser
- [ ] Sign-up CTA, fast on mobile, with OG tags

### 5. Shareable Open Graph cards
**Labels:** `growth`, `server`

Generate PNG cards, rendered server-side and cached, for:

- [ ] claimed certificates: name, award, guild and serial;
- [ ] exhibits: title, author and Sparks;
- [ ] weekly challenge results (later).

Each card uses the theme the owner picked. It must not leak private fields.

### 6. Accessibility pass
**Labels:** `a11y`, `help wanted`

- [ ] Full keyboard path: Quest Log → question → reveal → editor → result buttons
- [ ] Screen-reader text for map regions and labels (a list alternative to the 3D map)
- [ ] Contrast check of text tokens in all four themes, fixing anything below WCAG AA
- [ ] `prefers-reduced-motion` coverage for vignettes, perches and peeks

### 7. Mobile polish for the workspace and the Arena
**Labels:** `frontend`, `good first issue`

Check the question workspace (tabs, editor height, result buttons) and the Arena pages at 360–414px width. No horizontal scroll, and tap targets of at least 44px.

### 8. Premium: AI scenarios for your solved problems
**Labels:** `premium`, `server`, `help wanted`

Turn problems from a learner's Solved log into fresh OA-style scenarios so they can practise the pattern again.

- [ ] A "Make a scenario" action on Solved log rows (Premium only)
- [ ] A server route that drafts a scenario in the house style: long context with noise, exact signature, strict I/O, constraints that force the intended complexity. It hides the source until reveal.
- [ ] An "AI-drafted" label; the learner can report a bad one
- [ ] Per-user daily limit, a global cost cap and an API key from env (placeholder only in `.env.example`)
- [ ] An opt-in "suggest for the bank" flow that lands in Studio → Requested for admin review

### 9. Premium: timed mock OA sets
**Labels:** `premium`, `frontend`, `server`

A curated set of scenarios on a clock, with the canonical problems revealed only at the end.

- [ ] Admins compose sets in Studio: 2–4 scenarios, a duration and a difficulty mix
- [ ] Learner flow: start → timer (pausable only before starting) → submit → reveal all
- [ ] A self-review rubric (approach, complexity, edge cases), saved to the journal
- [ ] Weak areas are added to revision automatically

### 10. Premium: printable revision sheets
**Labels:** `premium`, `frontend`

The learner's journal notes, patterns and mistakes per region, as a clean PDF before an interview.

- [ ] Choose regions → a print-optimised page in the current theme's fonts with a light background
- [ ] Download as PDF from the browser's print dialog first; server-side rendering later if needed

### 11. Weekly Expedition challenge
**Labels:** `growth`, `server`, `frontend`

One free scenario a week for everyone, revealed on Sunday, with a guild leaderboard for participation and quality votes. Results get a shareable card (#5).

### 12. College seasons and ambassadors
**Labels:** `growth`, `server`

- [ ] Semester-long summits between guilds, with season awards that use the existing `RULES`
- [ ] An ambassador role per guild for approving members and posting announcements

### 13. Community-submitted scenarios
**Labels:** `content`, `frontend`, `server`

Learners submit scenarios, which go into a review queue in Studio. Once approved, a scenario credits its author. Include a short "how to write a good scenario" guide in the form.

### 14. Pattern tracks (14 and 30 days)
**Labels:** `frontend`, `content`

Curated paths across regions (e.g. "Graphs for OAs") with a daily scenario and built-in revision. Progress shows on the map as a route.

### 15. New community theme
**Labels:** `theme`, `good first issue`

Add a fifth theme by following [CONTRIBUTING.md → Adding a theme](../CONTRIBUTING.md#adding-a-theme). Ideas: desert caravan, deep sea, retro arcade city, monsoon Kerala backwaters. Include screenshots of every page in the checklist.

### 16. Optional sample-test runner (behind a flag)
**Labels:** `server`, `help wanted`

A sandboxed runner (e.g. self-hosted Judge0) for sample tests only, off by default. It must never block the reasoning-first flow, and resource limits are required.

### 17. Installable PWA with offline reading
**Labels:** `frontend`

A manifest and a service worker. Scenarios already opened and journal notes are readable offline.

### 18. Placement-cell dashboard
**Labels:** `server`, `frontend`, `help wanted`

An opt-in, aggregated view for a college: active learners, regions covered and revision health. Never individual code or notes without consent. This is the paid tier for institutions.

### 19. Postgres adapter
**Labels:** `server`, `infra`

Abstract the SQLite calls behind a small data layer so Postgres can be used at scale, with `content` and `users` as two schemas.

### 20. Interface translations
**Labels:** `frontend`, `help wanted`

Extract UI strings and add Hindi first. Scenario text stays in English.

### 21. Docs: screenshots for the README
**Labels:** `docs`, `good first issue`

Capture the images listed in `docs/images/README.txt` in each theme, around 1600px wide.

### 22. Community avatars and decorations
**Labels:** `theme`, `good first issue`

Design and add a new profile avatar or decoration (e.g. snow leopard, cyber halo, lotus, comet). Follow CONTRIBUTING.md → "Adding an avatar or decoration". Original art only, and screenshots at desktop and phone width in the PR.

### 23. A community premium theme
**Labels:** `theme`, `help wanted`

Build a whole premium theme (e.g. deep sea, desert caravan, cyberpunk night market) with an ambient layer, a reveal animation, a sidebar trail and a "What changes" list for the store card. Use `src/themes/arcane/` as the reference.
