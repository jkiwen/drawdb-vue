# i18n Maintenance Guide (SDK)

> Rules distilled from the 2026-12 i18n audit and the `i18n-fix` team run
> (11 tasks: hardcoded strings, locale aliases, RTL, tl/zh-CN audits, menu
> labels, final verification). Follow these whenever you add, change, or
> review user-facing text.

## 1. Where things live

| What | Path |
|---|---|
| Translation instance, aliases, direction | `packages/sdk/src/i18n/index.ts` |
| Language names for the picker | `packages/sdk/src/i18n/languages.ts` |
| The 51 locale files (source of truth) | `packages/sdk/src/i18n/locales/*.json` |
| Shared `t()` for host apps | `packages/sdk/src/i18n/index.ts` → `t()` / `setLocale()` / `getLocale()` |
| Area validation messages (shared) | `packages/sdk/src/i18n/area-errors.ts` |
| Language picker UI | `packages/app/src/components/PreferencesDialog.vue` |
| Document `lang`/`dir` sync | `packages/app/src/services/appearance.ts` |
| i18n tests | `packages/sdk/src/i18n/index.test.ts`, `Header/Header.test.ts`, `e2e/i18n.spec.ts` |

Baseline (2026-12-22): **51 locales, 739 keys, 0 keyset drift, 0 placeholder
mismatch.**

## 2. The hard rules

1. **Every new user-facing string goes into ALL 51 locale files with a real
   translation.** Not a copy of English, not a placeholder, not an empty
   string. This is the rule AGENTS.md already states; the audit found the
   violations it causes (zh-CN had 17 untranslated English sentences, tl had
   38).
2. **Reuse before you add.** Grep `en.json` first — most generic words
   (`back`, `columns`, `diagram`, `export_image`, `base_table`, `cancel`,
   `confirm`) already exist. The 2026-12 run reused 30+ existing keys and
   added only the genuinely new ones.
3. **Never hardcode English in a template.** Any of these is a bug:
   - `title="..."`, `aria-label="..."`, `placeholder="..."` with a literal
   - `<h1>Text</h1>`, `<span>Text</span>`, `<button>Text</button>`
   - ternary literals `:title="locked ? 'Lock' : 'Unlock'"`
   Computed values are fine **only if** the computed itself calls `t()`.
4. **Placeholders are sacred.** `{{count}}`, `{{max}}`, `{{table}}` must
   survive translation byte-for-byte. vue-i18n 11 uses single braces for new
   keys; legacy keys keep their historic `{{...}}` / double braces — do not
   "fix" old syntax while touching a key.
5. **Keep JSON formatting untouched**: 2-space indent, LF line endings, final
   newline, key order matching `en.json`. locale files are pure LF in HEAD —
   byte-level edits must respect that (lesson from `progress.md`).

## 3. Batch-editing locale files (the safe procedure)

Editing 51 JSON files by hand breaks things. The proven procedure:

1. Write a throwaway script under `scripts/` (or `node -e` for tiny checks;
   complex regexes belong in a script file, not inline).
2. **Before writing, per file**: `JSON.parse` the current content, assert the
   target key exists, assert its current value, assert the placeholder set
   matches `en.json`.
3. **After writing, per file**: `JSON.parse` again + assert the keyset equals
   `en.json` exactly (same count, no extras, no missing).
4. Round-trip assertion: formatting/key order unchanged (diff should be
   exactly the lines you meant to change — a clean diff is `+N/-0` per file).
5. **Delete the script when done** (`progress.md` records scripts used once
   and removed).
6. Never run two tasks that touch `locales/*.json` concurrently — serialize
   them with a dependency. Concurrent writers silently overwrite each other.

One-shot scripts seen in the wild: `migrate-i18n.ts`, `generate-i18n-index.mjs`,
`add-layout-confirm-i18n.mjs` (all followed this procedure).

## 4. Locale codes and aliases

The locale files use historic drawDB codes that are NOT standard BCP-47:
`cz` (cs), `jp` (ja), `tm` (ta), `od` (or), `tl` (fil), `no` (nb/nn),
`in`→`id`, `iw`→`he`. Browsers send the standard codes, so `ALIASES` in
`i18n/index.ts` must map them, or `resolveLocale()` silently falls back to
English — the audit caught `cs/ta/or/nb/nn/fil` doing exactly that.

**When you add a locale or discover a new browser code:** add the alias in
`ALIASES`, and add a `resolveLocale()` test case in `i18n/index.test.ts`.
`resolveLocale` also handles region splitting (`ar-EG` → `ar`) and
case-insensitive exact matches.

Other direction/locale APIs in `i18n/index.ts`:
- `isRTLLocale()` / `resolveDirection()` / `getDirection()` — RTL set is
  `ar, fa, he, ur, ug` (plus region forms and `iw`).
- `pluralRules` — custom rules for `ru`, `uk`, `pl`, `cz`; a locale with a
  3-form plural needs an entry here or counts read wrong.

## 5. RTL (right-to-left) rules

Switching to an RTL locale flips the whole editor; keep it working:

- The editor root (`DrawDBEditor.vue`) carries `:dir="resolveDirection(getLocale())"`.
  The app mirrors it to `documentElement`/`body` in `appearance.ts` along with
  `documentElement.lang = documentLanguage(locale)` (maps `cz→cs`, `tm→ta`,
  `od→or`, `jp→ja`, `tl→fil`; unknown → `en`).
- **Use CSS logical properties**: `margin-inline-*`, `padding-inline-*`,
  `inset-inline-*`, `border-inline-*`, `border-start/end-radius`,
  `text-align: start/end` instead of `left/right/top/bottom` where the value
  is directional.
- **Deliberately physical (never mirror)**: `canvas.css` (the canvas is a
  pixel coordinate system), centered `left:50% + translateX(-50%)`, bottom
  panel full-width resizer `left:0/right:0`, pointer/print coordinates,
  Y-only `box-shadow`. The canvas sets `direction: ltr` for this reason.
- `ResizablePanel` mirrors drag direction and the collapse arrow via a
  computed `visualSide`; its `data-side` attribute stays a **DOM edge** — e2e
  and unit tests key off it.
- New RTL-sensitive UI: verify with both a `setLocale("ar")` unit test and a
  real browser check (the run used a Playwright probe comparing ar vs en
  geometry).

## 6. Verification (run before claiming done)

```bash
cd sdk-workspace
node --experimental-strip-types scripts/run-tests.mjs i18n   # targeted, node:test
node --experimental-strip-types scripts/run-tests.mjs         # full suite
pnpm typecheck
pnpm build        # needs NODE_OPTIONS=--max-old-space-size=8192 and
                  # TMP/TEMP pointed into the workspace (.tmp-build) on this
                  # machine — otherwise app build OOMs (exit 134) and esbuild
                  # temp files hit "Access is denied"
pnpm e2e          # 60 baseline; i18n.spec.ts covers language switching
```

⚠️ The i18n tests are **`node:test`, not vitest** — running
`vitest run src/i18n/index.test.ts` fails with "No test suite found". Always
use `scripts/run-tests.mjs`.

Self-checks that must stay true:
- 51 locale files, keyset identical to `en.json`, 0 placeholder mismatch, 0
  empty values.
- No English-identical values except justified ones (brand names, DB/SQL
  terms, type names like `type_family.json`, established borrowings).
  `tl.json` and `zh-CN.json` were audited 2026-12; re-audit after any bulk
  add.
- grep for literal English in `*.vue` attributes/text nodes returns nothing
  you didn't just justify.

## 7. Where the remaining known English is (allowed)

- Brand/product names: `drawDB`, `erwin`, `DBML`, `SQL`, `PNG`, `DDL`.
- Single-character size placeholders `placeholder="W"` / `"H"` in the print
  layout.
- Type/format names identical by convention across languages
  (`type_family.json`, `wizard_format_dbml`, `where` as SQL keyword).
