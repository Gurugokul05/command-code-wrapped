# Command Code Wrapped

A Spotify-Wrapped-style, swipeable story recap of your year with the
[Command Code](https://commandcode.ai) coding agent. One command reads your
local session logs and builds a private, shareable year in review — animated
stats, an archetype reveal, and PNG exports included.

**Everything runs locally. No network calls, no telemetry.**

> GitHub: [github.com/Gurugokul05/command-code-wrapped](https://github.com/Gurugokul05/command-code-wrapped)

---

## One-line install & run

```bash
npx command-code-wrapped
```

That reads your default Command Code data directory (`~/.commandcode`),
aggregates the current year, and opens a local preview in your browser at
`http://127.0.0.1:4173`.

---

## Flags

| Flag | Default | Description |
| --- | --- | --- |
| `--dir <path>` | `~/.commandcode` | Command Code data directory. Also read from `COMMAND_CODE_DIR`. |
| `--year <yyyy>` | `2026` | Calendar year to summarize. |
| `--out <file>` | — | Write `wrapped.json` and exit (no UI, no server). |
| `--port <n>` | `4173` | Port for the local preview server (falls forward if busy). |
| `--no-open` | off | Don't open a browser; just print the URL. |
| `--anonymize` | off | Replace project names with `Project #N`. |
| `-h, --help` | — | Show help. |
| `-v, --version` | — | Print the version. |

Examples:

```bash
# Summarize a specific year and data dir
npx command-code-wrapped --year 2025 --dir ~/.commandcode

# Just write the JSON (great for scripting / CI)
npx command-code-wrapped --out wrapped.json

# Share-safe: anonymize project names
npx command-code-wrapped --anonymize
```

The CLI prints a short summary when it finishes:

```
  ✓ 214 sessions · 1874 prompts · 412.5 active hours · The Full-Stack
```

---

## Privacy

- **No network, no telemetry.** The CLI never makes outbound requests. The
  preview server binds to `127.0.0.1` (loopback) only.
- **Nothing is uploaded.** Your session logs are read in-process; the generated
  `wrapped.json` is written to a temp directory and served locally.
- **The drop-zone is client-side.** If you open the static UI on its own, a
  dropped `wrapped.json` is parsed entirely in your browser.
- **Anonymize before sharing.** Use `--anonymize` (CLI) or the in-app toggle to
  replace project names with `Project #N` across slides, PNG exports, and the
  copied share text.

---

## What data it reads

Command Code stores session transcripts under
`<dir>/projects/<project>/<session>.jsonl`. Each line is a JSON record; the
aggregator looks for:

```jsonc
{ "type": "session", "timestamp": "...", "cwd": "..." }
{ "type": "message", "timestamp": "...",
  "message": { "role": "user" | "assistant",
    "content": [ { "type": "text" | "tool_use" | "tool_result", ... } ] } }
```

From that it derives: sessions, prompts, active hours (gaps capped at 30 min),
busiest day, longest streak, peak hour + weekday distribution, top projects,
top languages (by touched-file extension), lines added/removed (from
`write_file` / `edit_file` diffs), files touched, and taste entries read from
`<project>/.commandcode/taste/taste.md`.

### If the format changes

The aggregator is deliberately **defensive**:

- Unknown record types and shapes are skipped.
- Missing fields become `null` — and any slide whose data is `null` is
  auto-hidden, so the UI never renders empty cards.
- Malformed JSONL lines are ignored; unreadable files are counted as failures
  and skipped, never fatal.
- SQLite files are detected and reported but not yet parsed.

So a format change degrades gracefully rather than crashing. If you notice a
new shape, run with a custom `--dir` pointed at a sample to inspect what's
recognized, and open an issue.

---

## Output & serving

- `--out wrapped.json` writes a single JSON file (the same schema the UI
  consumes).
- Without `--out`, the CLI copies the prebuilt static UI into a temp directory,
  drops `wrapped.json` beside it, and serves it on localhost.

The JSON schema (`lib/types.ts`) is stable and versioned by the `meta.year`
field. Every optional metric is `null` when unavailable.

---

## The slides

| # | Slide | Shown when |
| --- | --- | --- |
| 1 | Intro — "Your 2026 with Command Code" | always |
| 2 | Sessions, prompts, active hours | any of those present |
| 3 | Lines added/removed + files touched | lines **or** files touched present |
| 4 | Top languages (animated bars) | `topLanguages` present |
| 5 | Busiest day, streak, peak hour + weekday | any rhythm stat present |
| 6 | Top 3 projects | `topProjects` present |
| 7 | Taste highlights | `taste` present |
| 8 | Archetype reveal | `archetype` present |
| 9 | Summary + share controls | always |
| 10 | "Run your own" promo | always |

**Navigation:** tap right/left, swipe, or use arrow keys / Space / Home / End.
Deep-link to any slide with `#slide-3` (1-based). An **Anonymize** toggle in the
top-right applies to slides and exports.

### Archetype rules

Evaluated in order, first match wins:

1. **The Night Owl** — ≥30% of activity between 10pm–5am
2. **The Early Bird** — ≥30% between 5am–8am
3. **The Marathoner** — average session ≥ 1.5 active hours
4. **The Refactorer** — ≥60% of moves are surgical edits (≥25 edits)
5. **The Shipper** — ≥40 file writes or ≥60 files touched
6. **The Explorer** — ≥6 distinct projects
7. **The Balanced Builder** — everything else

---

## Sharing

On the summary slide:

- **9:16 PNG** — downloads `…-story-1080x1920.png`
- **1:1 PNG** — downloads `…-square-1080x1080.png`
- **Copy share text** — copies a plain-text recap to the clipboard

Exports use [`html-to-image`](https://github.com/bubkoo/html-to-image) against
an offscreen `ExportCard` rendered at exact pixel dimensions, so the output is
always 1080×1920 / 1080×1080 regardless of viewport.

---

## Accessibility

- `prefers-reduced-motion` disables all count-ups, slide transitions, and bar
  animations.
- Full keyboard navigation; the carousel exposes `role="progressbar"` and each
  card is a labelled `role="group"` / `aria-roledescription="slide"`.
- Every visual has an `aria-label`; decorative layers are `aria-hidden`.
- Gradients are near-black at the header/footer and vivid only behind content,
  keeping white text above WCAG AA (4.5:1).

---

## Development

```bash
npm install

npm run dev        # Next dev server (http://localhost:3000)
npm run build      # static UI export → out/, then bundle CLI → dist/
npm run test       # aggregation + normalization tests (Node test runner)
npm run lint       # eslint
npm run typecheck  # tsc --noEmit
npm run pack:check # npm pack --dry-run (verify shipped files)
```

> If `NODE_ENV=production` is set globally, `next dev` returns a 500. Start it
> with `NODE_ENV=development npm run dev`, or unset `NODE_ENV`.

### Project layout

```
app/                 Next.js App Router (static export)
components/          Story carousel, slides, drop zone, share controls
lib/
  aggregate.ts       Log scanner + aggregator (library)
  data.ts            Normalize arbitrary JSON → Wrapped
  slides.ts          Slide derivation (auto-skips null)
  anonymize.ts       Project-name anonymization
  useWrappedData.ts  Runtime /wrapped.json loader (client)
src/
  cli.ts             CLI entry (bundled with tsup)
  server.ts          Loopback static server + /wrapped.json
  open.ts            Cross-platform browser launch
scripts/
  aggregate.ts       Manual aggregator (npm run aggregate)
  copy-ui.ts         Copy out/ → dist/ui (strips personal data)
tests/               Node test-runner suites + fixtures
```

### Adding a slide

1. Add a field to `Wrapped` in `lib/types.ts` (or reuse one).
2. Compute it in `lib/aggregate.ts` (emit `null` when unavailable).
3. Add it to `SlideId` and push it from `deriveSlides()` in `lib/slides.ts`
   **only when its data is non-null**.
4. Add a label in `SLIDE_TITLES` and a `case` in `renderSlide()` in
   `components/Story.tsx`.
5. Add an entry to `PALETTES` in `lib/palettes.ts`.
6. Build `components/slides/YourSlide.tsx` using `SlideShell` + `Reveal`
   (and `CountUp` for numbers).
7. If you added a JSON field, extend `normalizeWrapped()` in `lib/data.ts`.

### How it's packaged

- `next build` (`output: "export"`) emits static files to `out/`.
- `tsup` bundles `src/cli.ts` → `dist/cli.cjs` (Node 18+ CommonJS).
- `scripts/copy-ui.ts` copies `out/` → `dist/ui/`, stripping any real
  `wrapped.json` so personal data is never published.
- The package ships `dist/cli.cjs`, `dist/ui/`, `README.md`, `LICENSE`
  (~310 KB packed).

### Releasing

`prepublishOnly` builds and tests before every `npm publish`. Bump the version,
then publish. CI runs the suite on Linux, macOS, and Windows for Node 18 and 20.

---

## Supported Node versions

Node **18+** (declared via `engines`).

## License

MIT
