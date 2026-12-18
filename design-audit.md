# Design & content audit

Report-only. No project file was changed to produce this; every finding below was verified against the actual source, the production build output (`dist/`), or both. Scope: the live site (`src/pages`, `src/components`, `src/layouts`, `src/styles/global.css`) in full, plus a structural pass over the AI Lab's shared harness and all 22 demo folders (`src/ai-labs/`) rather than a line-by-line review of each demo individually — called out explicitly wherever a finding is AI-Lab-specific.

Severity: **High** = visible/broken for a real visitor. **Medium** = inconsistency a careful eye or a future edit will trip on. **Low** = cosmetic or very low traffic surface.

---

## Top findings

### 1. Broken link on the live site — High
`src/pages/work/design-ops.astro:396` renders a Live/New switch pointing at `draftHref="/work/design-ops-draft"`. That page does not exist anywhere in `src/pages` and does not exist in the production build (`dist/work/design-ops-draft` is absent). Anyone who clicks "New" on the published Design Ops case study gets a 404. (Context from this session: `design-ops-draft.astro` was deliberately left unmerged on a feature branch — the switch that points to it was not removed to match.)

**Fix:** either merge the draft page, or remove the `<LiveDraftSwitch>` from `design-ops.astro` until there's something on the other end of it.

### 2. Draft homepage is fully indexable — Medium/High (SEO)
`src/pages/index-v2.astro` is an alternate homepage draft (title literally ends in "(draft)"). Compare it to the site's other two draft/stub pages:

| Page | `noindex` meta | `robots.txt` disallow | meta description |
|---|---|---|---|
| `/work/chatbot-to-agentic` | ✅ | ✅ | — (see #4) |
| `/work/agent-control-plane-draft` | ✅ | — | ✅ |
| `/index-v2` | ❌ | ❌ | ❌ |

`index-v2` has neither protection. It's unlinked from navigation, but it's a real, crawlable, indexable route on the production domain with a page that says "(draft)" in its own `<title>`.

**Fix:** add `noindex={true}` to its `<Base>` call (one line), and/or add `Disallow: /index-v2` to `public/robots.txt` for belt-and-braces.

### 3. Résumé page carries a stale, pre-refresh colour palette — Medium
`global.css`'s header comment documents a December 2026 palette change: the ink/border tokens moved from `#0d0d0c` / `#e8e8e2` (cool, pure-contrast) to the current warm set (`#242424` ink, `#deddd7` border, etc.) used everywhere else on the site. `resume.astro`'s `.sheet` block never picked up the change — it still locally redefines:

```css
.sheet {
  --color-ink: #0d0d0c;
  --color-ink-2: #60605a;
  --color-ink-3: #72726c;
  --color-border: #e8e8e2;
}
```

That's a legitimate, intentional choice on its own (the résumé is meant to read as a fixed white "paper" regardless of site theme), but on top of it the component then **hardcodes the same hex values again** in ~15 more declarations instead of referencing the custom properties it just defined one block above (`grep -c "#0d0d0c" resume.astro` → 11 hits vs. 2 uses of `var(--color-ink)`). Net effect: the résumé's ink is a visibly cooler/flatter tone than the rest of the site's warm palette, and a future palette tweak would only update half of it.

**Fix:** update the three hex values in the `.sheet` override to match the current tokens, then replace the ~15 hardcoded repeats with `var(--color-ink)` / `var(--color-ink-2)` / `var(--color-border)` so there's one source of truth.

### 4. Two pages missing a meta description
- `src/pages/index-v2.astro` — no `description` prop passed to `<Base>` (falls back to the generic homepage description, which doesn't describe a draft page).
- `src/pages/work/chatbot-to-agentic.astro` — none either. Lower priority since this page is already `noindex`'d and robots-disallowed, so it's not hurting search results, but it's still inconsistent with every other page in the project.

### 5. Inconsistent `<title>` separator
Every page title follows `"Page Name | Kishore Sudhamalla"` — except `resume.astro`, which uses `"Résumé. Kishore Sudhamalla"` (a period, no pipe, no "|"). One-line fix for consistency: `"Résumé | Kishore Sudhamalla"`.

### 6. Pill/button radius built two different ways — Medium (Components)
`border-radius: 999px` appears 30 times and `border-radius: 100px` 15 times across the codebase for what is visually the same "full pill" shape. These aren't split by era or by file — `index.astro` and `FlagshipCard.astro` each use *both* values internally. There's no single token for "fully round," so a pill button, a tab, and a tag chip can end up with a technically-different-but-visually-identical radius depending on which part of the file someone copied from.

**Fix:** pick one (999px is more common and reads as more explicit than a hardcoded "100px just needs to be bigger than the box"), add `--radius-pill: 999px` to `@theme` in `global.css`, and sweep the 15 outliers.

### 7. No shared responsive breakpoint scale — Medium (Responsive)
Across all `<style>` blocks site-wide, `min-width` media queries land on 21 distinct values clustered in a narrow band:

```
560 640 700 720 760 800 840 860 880 900 960 1000 1024 1100 1240px
```

Nothing coordinates these — each component picked its own "switch to two columns" cutoff independently, often only 20–40px apart from a sibling's. Practical effect: at a viewport like 740px, one card grid may have already gone two-column while a case-study's lead/rail layout two sections down is still single-column, for no content reason — just because one author wrote 720px and another wrote 760px.

**Fix:** not urgent to rewrite everything, but any *new* component should reuse one of the two breakpoints Tailwind's own config already uses in `global.css` (`640px`, `1024px`) rather than picking a fresh number.

### 8. Gallery arrow buttons are under the minimum touch target — Low/Medium (Accessibility, Mobile)
`.gal-arrow` in `global.css` (used by `ScreenGallery.astro`'s prev/next controls) is `2.25rem × 2.25rem` = 36×36px. WCAG 2.5.5 and Apple's HIG both recommend a 44×44px minimum hit area. On a touch device this is a small, easy-to-miss target for a control a visitor is likely to tap repeatedly while flipping through screenshots.

### 9. Nav links have no visible "current page" state, and a thin tap target — Low/Medium
`src/components/Nav.astro` renders its three links as plain `<a>`s with no vertical padding and no check against the current route:

```astro
{items.map((it) => <a href={it.href}>{it.label}</a>)}
```

Two consequences: (1) there's never a visual cue for which section you're already on, unlike the care taken elsewhere on the site (focus rings, hover states, `aria-current` is the standard pattern for exactly this); (2) with no padding, the actual clickable area is only as tall as the 13px label text, not the full nav-bar height, which is a smaller-than-ideal tap target on mobile.

### 10. One AI Lab demo has an uncovered infinite animation — Low
I checked all 22 demo folders plus the shared harness for `animation: ... infinite` without a matching `@media (prefers-reduced-motion: reduce)` override in the same file. The site is otherwise careful about this (global.css, Base.astro's ambient-video gating, ShotPlaceholder all handle it), and 6 of the demos plus the shared tokens file do too — but `20-message-branching/styles.css` has one real gap:

```css
.labs .mb-caret { ...; animation: lab-blink 0.9s step-end infinite; }
```

with zero `prefers-reduced-motion` rules anywhere in that file. It's a small blinking-cursor caret, but it's the one demo where reduced-motion isn't respected.

### 11. Six components are dead code
Imported nowhere (checked against every `.astro` file in `src/pages`, `src/components`, and `src/layouts`):
`DecisionBlock.astro`, `SignalChain.astro`, `FlowsMorph.astro`, `IntelligenceModel.astro`, `ContentNeeded.astro`, `PasswordGate.astro`. (`CountUp.astro` is fine — it's wired up globally from `Base.astro`.) Each of these also carries its own one-off font sizes and colors (noted under #12), so removing them would shrink the surface area of the inconsistencies below too.

### 12. Scattered one-off type sizes outside the rem grid — Low
Site-wide, font sizes mostly land on an eighth-step rem scale (0.5625 / 0.625 / 0.6875 / 0.75 / 0.8125 / 0.875 / 0.9375 / 1 / 1.0625 / 1.125rem…). A handful of places break that grid with values like `0.74rem`, `0.78rem`, `0.8438rem`, or raw pixels (`FlowsMorph.astro`, `IntelligenceModel.astro`, `time-management.astro`'s inline SVG diagram labels use `10px`/`11px`/`12px`/`13px`/`14px`/`15px` directly instead of rem). These are small diagram/label text, so the visual impact is minor, but raw px means they won't scale if a reader's browser font-size preference changes, unlike the rest of the site's type.

*(Note: `resume.astro`'s `@media print` block also uses a parallel, much finer type scale — `0.55rem` through `0.86rem` in odd increments. I checked this one specifically and it's **not a bug**: it's a deliberately commented, print-only scale-down to fit a two-page budget, with a clear rationale in the code. Flagging it here only so it isn't mistaken for the same issue as the SVG labels above.)*

### 13. One leftover em dash
`index-v2.astro`'s draft banner reads `"Draft — asymmetric work-section layout"`. Every other visible string sitewide is clean (I grepped the full production build for the em dash character and this is the only hit). Low priority since the page is itself a draft, but worth fixing together with #2/#4.

---

## Confidentiality check (requested explicitly)

Real Darwinbox product screenshots, recordings, and the company name itself appear throughout `agent-control-plane.astro`, `design-ops.astro`, `flows-journeys-playbooks.astro`, and `time-management.astro` — this is not anonymized, and that already looks deliberate (every one of those pages pairs the real material with a `<ConfidentialityNotice>` stating what's shown, linking to a public product-demo video, and explicitly scoping what is/isn't shown). I'm not flagging this as something to fix — it's a conscious choice already made for this project — but calling it out per your instruction #9. The one thing worth a periodic re-check by eye (not something I can verify from source): that every screenshot's *visible on-screen data* (names, emails, real request IDs) still matches what the linked public video actually shows, since that's the stated boundary.

---

## What's already solid (so the above isn't mistaken for the whole picture)

- **Color tokens**: one real palette (`@theme` in `global.css`), documented WCAG ratios for every ink step against every surface, a sensible separate semantic palette for AI Lab diagrams that doesn't leak into the main site.
- **Motion tokens**: a genuine shared scale (`--dur-*`, `--ease-*`) used consistently, `prefers-reduced-motion` handled at the architecture level (scroll-reveal, hero entrance, ambient video autoplay) — the AI Lab gap above is a single narrow exception, not a pattern.
- **Heading order**: every page has exactly one `<h1>` and no level-skipping, verified against the built HTML, not just the source (CaseHero's `<h1>` lives inside the component, which a naive per-file grep would have missed and incorrectly flagged — checked the actual `dist/` output instead).
- **Alt text**: no `<img>` found without an `alt` attribute across pages or components.
- **Redirects & sitemap**: `astro.config.mjs`'s redirect map and `public/sitemap.xml` are accurate and in sync with what's actually live; no stale or dead URLs in the sitemap.
- **Capitalization**: section-label copy is consistently sentence case throughout; no Title Case / sentence case mixing found.
- **Date format**: every tenure/date string site-wide ("Sep 2017", "Apr 2024", …) uses the same `Mon YYYY` format.
