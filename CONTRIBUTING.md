# Contributing to DSA Expedition

Thanks for helping. DSA Expedition is a free, scenario-based DSA practice platform shaped like a journey: every problem is a landmark, and every topic is a region. This guide covers setup, the rules the project lives by, how to add a theme, and where help is most wanted.

## Contents

- [Getting started](#getting-started)
- [How the project is laid out](#how-the-project-is-laid-out)
- [The rules](#the-rules)
- [Adding a theme](#adding-a-theme)
- [Adding questions and scenarios](#adding-questions-and-scenarios)
- [Where help is wanted](#where-help-is-wanted)
- [Pull requests](#pull-requests)

## Getting started

You need Node.js 24 or later (the server uses the built-in `node:sqlite`).

```bash
npm install
cp .env.example .env
npm run dev
```

- **Where it runs:** `npm run dev` starts the API (with `--watch`) and Vite together; open the URL Vite prints.
- **Your first admin:** sign up in the app, then run `npm run admin -- you@example.com`.
- **Questions:** run `npm run import:leetcode` and `npm run templates` to fill the bank and its starter code. Run `npm run seed:premium` to add the exclusive scenario pack.
- **Payments:** they stay off until you add Razorpay test keys; see `.env.example`. Never commit real keys.

## How the project is laid out

| Path | What |
|---|---|
| `server/` | Express API, SQLite schema and migrations, Arena, Premium, feed ranking, LeetCode/Codeforces lookups |
| `src/pages/`, `src/arena/` | Pages |
| `src/components/` | Shared UI: pixel icons, editor, scratchpad, `Select`, `ThemeArt` (decoration frames), `Scenery` |
| `src/themes/` | Every theme, one folder each, plus the registry `index.ts` |
| `src/world/` | The 3D world (`World3D.tsx`) and the `WorldTheme` shape |
| `src/styles/`, `src/index.css` | Default tokens and shared styles. They hold no theme-specific rules. |
| `docs/` | Product doc, admin guide, roadmap, issues, launch kit |

There are two databases. `content.db` holds the question bank and no personal data. It's attached to `users.db`, which holds accounts, progress and the Arena. Create content tables only as `content.<table>`, and never add foreign keys from user tables to questions.

## The rules

These keep the product feeling like itself. Reviews check them.

- **Free first.** The core (map, Quest Log, scenarios, editor, revision, Arena) stays free. Premium adds things on top; it never takes something away.
- **Scenarios hide the source.** A scenario hides the canonical title, source and pattern until the learner reveals them. Every problem still points to its LeetCode or Codeforces source once revealed.
- **No judge, no autocomplete.** The editor indents, pairs brackets and colours syntax, and that's all. Starter code comes from the question's templates, then a generated stub, then an empty editor. Never ship fake `solve()` stubs.
- **No gamification pressure.** No XP or streak guilt. Competition lives in the Arena and stays opt-in.
- **Readable above all.**
  - Text stays crisp and on top.
  - Decorations never sit over text or icons.
  - Map labels never overlap.
  - Cards stay uniform and rounded.
- **Decorations are additive.** Vignettes, perches, peeks and the ground strip never move existing layout. Don't change the sidebar metrics (`h-11` rows, `px-[10px]`, 34px medallions) to fit something in.
- **Themed, not generic.** Use the pixel icons in `src/components/Icons.tsx`, the medallions, and the theme tokens (`bg-surface`, `text-muted`, `text-accent` and so on). Never hard-code a theme's colours in a shared component.
- **No native `<select>`.** Use `src/components/Select.tsx`.
- **Privacy.** Leaderboards expose only name, guild and points. Certificates are public only after they've been claimed.

Before you open a PR, run:

```bash
npx tsc -p .
npx vite build
```

Then delete `dist/`, and check your change in the browser in **every theme**.

## Adding a theme

A theme is one folder plus one line in the registry. Shared components never branch on the theme's name, so you never touch them.

```
src/themes/<id>/
  index.tsx    the definition: name, words, vignette, perch, peek, ground strip, icon style, 3D world
  theme.css    tokens and skin, every selector prefixed with html[data-theme="<id>"]
  Scene.tsx    the wide hero scenery (1200x400 SVG)
  cast.tsx     characters and set pieces used by the rest
```

1. **Copy a theme.** Copy the folder of the theme closest to yours (e.g. `src/themes/frontier/`) to `src/themes/<id>/`. The id is lowercase letters, digits and dashes.
2. **Write the definition** in `index.tsx`. `defineTheme` is typed by `ThemeDefinition` in `src/themes/types.ts`, so the editor tells you what's missing. Fill these in:
   - `name`, `tagline` and `words`: the theme's voice for headings, e.g. "Shrines visited" instead of "Solved".
   - `Scene`: the hero scenery behind page heroes and empty states.
   - `vignette({ icon, r, special })`: the page-header scene in a 260x140 viewBox. `r.char` and `r.bg` (0..2) pick the character and backdrop, so neighbouring pages differ. `special` is the Premium page.
   - `perch(kind)`: three poses that sit on panel top borders (60x48 viewBox).
   - `peek(kind)`, **optional**: pieces half-hidden behind panels and the window edge (80x80 viewBox). Put the face near the top so the visible half reads well. Leave it out for a calmer theme.
   - `ground()`: the left and right pieces of the strip under the question workspace.
   - `icons`: `cell(x, y, i)` to draw one pixel cell your way, and `crisp: true` for hard pixels.
   - `world`: the 3D palette, lighting, particles, `landmark` (a built-in shape, or `{ Model, beaconY }` for your own), and optional `Extras` set dressing and `road`/`route` colours.
3. **Skin it** in `theme.css`. Override the tokens (`--bg`, `--surface`, `--text`, `--muted`, `--accent`, `--gold` and the rest; copy the full list from another theme), then reskin the shared pieces you want: `.medallion`, `.rail`, `.card`, `.btn-primary`, `.plaque`, `.world-frame` and the editor colours `--cm-*`. Include `.medallion.is-active` in your active-medallion rule so highlighted tiles match the sidebar.
4. **Register it.** Import it in `src/themes/index.ts` and add it to `THEME_LIST`. The pickers, the saved preference and the server all accept it from there.
5. **Fonts.** If the theme needs new web fonts, add them to the Google Fonts link in `index.html`.
6. **Check it.** Go through Home, Topics, Quest Log, a question, Revision, Premium, Collections (empty state), the map and the Arena. Check contrast, and make sure nothing covers text.

To remove a theme, delete its folder and its registry line. Users who had it fall back to the default theme.

## Adding an avatar or decoration (community cosmetics)

Artists add cosmetics as **one file each**, in a fixed format. The app picks the file up by itself, a checker runs on every pull request, and an admin decides **free or premium** before anyone sees it.

**The flow**

1. Open an issue with the **New avatar or decoration** template, so nobody else draws the same one.
2. Copy `src/cosmetics/community/_example.tsx` to `src/cosmetics/community/<your-id>.tsx` (lowercase with dashes, e.g. `snow-leopard.tsx`).
3. Fill in the fields and draw your art (rules below).
4. Run `npm run check:cosmetics`. It must say `ok`. CI runs the same check on your PR.
5. Open the PR with screenshots (light and dark, phone and desktop).
6. After merging, an admin opens **Store Studio → Cosmetics**. Your item shows under **New community art**. The admin adds it as a draft, picks free / premium (with a price) / earned through an achievement, checks the showcase, and publishes.

**The format** (`src/cosmetics/format.ts`)

```tsx
import type { CommunityCosmetic } from '../format';

export default {
  id: 'snow-leopard',          // same as the file name
  type: 'decoration',          // or 'avatar'
  name: 'Snow Leopard',        // up to 30 characters
  author: 'your-github-handle',// shown as credit
  license: 'CC-BY-4.0',        // MIT, CC-BY-4.0 or CC0-1.0, and it must be your own art
  rarity: 'epic',              // a suggestion; the admin decides
  art: <g>…</g>,
} satisfies CommunityCosmetic;
```

**Drawing rules**

- Units are SVG units around `(0,0)`. The avatar circle has radius 38.
  - An **avatar** is drawn inside the circle (it's clipped to radius 38).
  - A **decoration** is drawn around it, between radius 36 and 58. Never cover the face (radius under 30).
- Use plain SVG: shapes, paths, text and gradients. Gradient and filter ids must start with your id (`snow-leopard-fur`), so they never clash.
- Movement makes a decoration feel alive, the way Discord's do. Use the shared classes:
  - `deco-float`: bob up and down;
  - `deco-spin` / `deco-spin-slow`: turn around the avatar;
  - `deco-twinkle` / `deco-ember`: fade in and out;
  - `deco-pulse`: glow and breathe;
  - `deco-drift`: sway sideways;
  - `deco-fall`: fall like a petal;
  - `deco-dash`: run along a line (with a `strokeDasharray`);
  - `deco-wing`, `deco-swing`, `deco-flutter`: flap, swing or flutter;
  - `deco-glint`: a quick sparkle.

  Small avatars stay still and play on hover; big previews always play; reduced motion stops everything.
- Not allowed (the checker blocks these): `<image>`, links or `href`, `<script>`, `<foreignObject>`, event handlers, URLs, browser APIs, React hooks, imports other than `../format`, or files over 12 KB.
- Original art only. Nothing traced or copied from games, films, anime, brands or real college logos.

**Why this format?** One file per item means PRs never conflict. The text-only checker means a cosmetic can't load anything from outside or run code. Keeping prices and publishing in the admin's hands means a merge never sells something by accident.

## Proposing a whole theme

Use the **New theme** issue template, then follow [Adding a theme](#adding-a-theme). A premium theme also needs:
- an `Ambient` layer (empty zones only);
- a `RevealFx`;
- a sidebar `trail`;
- a `features` list for the store card;
- a `theme:<id>` store item.

See `src/themes/arcane/` as the reference.

## Adding questions and scenarios

Most content goes through **Question Studio** in the app (admins only); see [docs/FEATURES.md](docs/FEATURES.md). When writing scenarios, follow the house style:

- long context with realistic noise;
- the exact function signature;
- strict input/output;
- constraints that force the intended complexity.

Scenarios must be original. Don't copy any company's real OA questions.

## Where help is wanted

[docs/ISSUES.md](docs/ISSUES.md) lists issues ready to pick up. These features are already announced on the Premium page as "Coming soon" and are the most wanted:

- **AI scenarios for your solved problems.** Turn problems from a learner's Solved log into fresh OA-style scenarios so they can practise the pattern again. The boundary already exists: synced problems that aren't in the bank feed the admin **Requested** list.
- **Timed mock OA sets.** A curated set of scenarios on a clock, with the canonical problems revealed only at the end.
- **Printable revision sheets.** A learner's journal notes, patterns and mistakes per region, as a clean PDF to read before an interview.

Other good places to start:

- **New themes.** See [Adding a theme](#adding-a-theme).
- **More original scenarios** for the existing bank.
- **Accessibility.** Keyboard paths, screen-reader labels for the map, reduced-motion coverage.
- **Mobile polish** for the workspace and the Arena.
- **Tests:** server routes (auth, gating, payments, feed limit) and `src/stubs.ts`.

## Pull requests

- **Keep it small.** One change per PR, with a short description of what changed and why.
- **Screenshots:** UI changes need one per theme (light and dark where they differ), plus a phone-width shot.
- **Keep docs current.** Update the docs your change touches: README, docs/FEATURES.md, or this file.
- **Don't commit** `.env`, databases, `dist/`, or real payment keys.
- **Be kind** in reviews and issues. This is a learning tool, built for learners.
