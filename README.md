<div align="center">

<img src="public/favicon.svg" alt="" width="72" height="72" />

# Caixa de ferramentas de estatística

**Paste your numbers, get the chart and the stats.**
A statistics toolbox (Portuguese UI) built on the TanStack ecosystem.

[![CI](https://github.com/darklight9811/statistics-toolbox/actions/workflows/ci.yml/badge.svg)](https://github.com/darklight9811/statistics-toolbox/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-indigo.svg)](LICENSE)
[![Live](https://img.shields.io/badge/live-vercel-black.svg)](https://statistics-yamiassu.vercel.app/)
[![PRs welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](CONTRIBUTING.md)

[**Open the app →**](https://statistics-yamiassu.vercel.app/)

</div>

---

## ✨ Tools

Organised by the units of an applied statistics course (menu, home page and documentation follow the same order). Unit 1 (introduction and descriptive statistics) is covered by the documentation pages and the stats shown in the tools.

| Unit | Tool | What you get |
| --- | --- | --- |
| 2. Frequency distribution | 📊 **Histograma** | Class table (relative and cumulative), frequency polygon, ogive, mode, mean deviation, CV, skewness and kurtosis |
| 3. Normal distribution | 🔔 **Distribuição de probabilidade** | Density vs. fitted normal, P(a < X < b) calculator, 68-95-99.7 coverage |
| 3. Normal distribution | 📉 **Gráfico probabilístico normal** | Blom plotting positions, 95% limit lines, Anderson-Darling A² and p-value |
| 3. Normal distribution | 📦 **Box-plot** | Compare several entries side by side, quartiles, IQR, outliers |
| 3. Normal distribution | 🏭 **Capacidade do processo** | Cp, Cpk, Pp, Ppk, sigma level, expected PPM, with LIE/LSE limits you can tweak live |
| 4. Inference | 🎲 **Tamanho da amostra** | For a proportion or a mean, infinite or finite population |
| 4. Inference | ↔️ **Intervalo de confiança** | Mean interval with z or Student's t, from data or summary values |
| 4. Inference | ⚖️ **Teste de hipóteses** | z and t tests: one sample, two independent, paired |
| 5. ANOVA and chi-square | 🧮 **ANOVA** | One-way ANOVA table, F test and Tukey pairwise comparisons across ticked entries |
| 5. ANOVA and chi-square | 🔲 **Teste qui-quadrado** | Association test on a contingency table, with expected counts; counts typed in or tallied from two spreadsheet columns |

The chart tools export the chart **with its stats** as PNG or PDF.

Each entry is a spreadsheet: type, paste from Excel, or open a CSV or .xlsx file (first sheet), with named columns. Single-dataset tools analyse the column you choose; box-plot, ANOVA and two-sample tests compare columns.

Entries are saved in your browser (IndexedDB), organised in nested folders with a source note and search, and shared across all tools, so you can switch graphs without losing your data.

## 🚀 Running locally

Requires Node 20+ and [pnpm](https://pnpm.io).

```bash
pnpm install
pnpm dev        # http://localhost:3000
pnpm typecheck  # tsc --noEmit
pnpm test       # unit tests for the math
pnpm build
```

Every push to `main` runs CI and deploys to Vercel.

## 🧱 Stack

TanStack **Start** · **Router** · **Query** · **Form** · **DB** · **Charts** · **Redact** · Tailwind v4 · zod 4 · Vite · Nitro · Vitest

## 🗺️ Architecture

> This section is written for humans **and AI agents**. Read it before changing code.

### Principles

- **Screaming architecture + vertical slices.** One folder per tool under `src/features/*`. A tool owns its math and its UI.
- **`src/routes/*` is wiring only.** Each route file is a `createFileRoute` that sets `validateSearch` and renders a feature page. No logic.
- **`domain.ts` is pure.** No React, no DOM; takes numbers, returns plain objects, throws `Error` with a Portuguese message on bad input. This is what the tests cover.
- **`page.tsx` is UI.** Calls the domain through `useQuery`, builds a chart with `@tanstack/charts`, and renders inside `ToolLayout`.
- **The URL never holds data.** Datasets can be huge. Search params carry only ids.
- **UI text is Portuguese (pt-BR); code, comments and docs are English.**

### Layout

```text
src/
├── routes/                       thin TanStack Router file routes (+ __root.tsx: <head>, OG tags)
│   ├── index.tsx                 → features/home
│   ├── histogram.tsx             → features/histogram
│   ├── normal-probability.tsx    → features/normal-probability
│   ├── box-plot.tsx              → features/box-plot
│   ├── probability-distribution.tsx → features/probability-distribution
│   ├── process-capability.tsx    → features/process-capability (search adds `lie`, `lse`)
│   ├── sample-size.tsx / confidence-interval.tsx / hypothesis-test.tsx → features/<same name>
│   ├── anova.tsx / chi-square.tsx → features/<same name>
│   └── glossary.index.tsx / glossary.$stat.tsx → features/stats-card/stat-page (docs section: index + one page per statistic, search: run)
├── features/
│   ├── dataset-input/            SHARED slice used by every tool
│   │   ├── tool-layout.tsx       ToolLayout: header, ☰ drawer (tool switcher), data form, entries list
│   │   ├── runs.ts               runsCollection (TanStack DB + IndexedDB) and useEntryValue(run)
│   │   ├── search.ts             zod searchSchema: { run?, sel[] }
│   │   ├── parse.ts              parseNumbers (separators: space, ; newline; comma = decimal)
│   │   └── exportable-chart.tsx  PNG/PDF export (SVG → canvas → PNG; hand-built single-page PDF)
│   ├── stats-card/               SHARED: catalog.ts (label, what, use, how-to for every stat), StatsCard + StatHint (tooltip, links to the stat page), docs-layout.tsx + stat-page.tsx (documentation section) + examples.ts (worked example from the open entry)
│   ├── histogram/                domain.ts + page.tsx
│   ├── normal-probability/       domain.ts + page.tsx
│   ├── box-plot/                 domain.ts + page.tsx
│   ├── probability-distribution/ domain.ts + page.tsx
│   ├── process-capability/       domain.ts + page.tsx (LIE/LSE limits typed live, kept in the URL as `lie`/`lse`)
│   ├── sample-size/ confidence-interval/ hypothesis-test/   page.tsx (math in shared/inference.ts)
│   ├── anova/ chi-square/        page.tsx (math in shared/anova.ts)
│   └── home/                     landing page: course units with their tools and stats
├── shared/                       normal.ts (normCdf), t.ts (Student's t), inference.ts, anova.ts, describe.ts (Sturges, mode, spread)
├── integrations/tanstack-query/  QueryClient provider and devtools
└── router.tsx                    router factory
```

### Data flow

```text
 form (TanStack Form) ──Generate──▶ runsCollection (IndexedDB "statistics-toolbox")
                                          │  insert, or update if an entry is open
                                          ▼
                       navigate({ search: { run, sel } })      ← only ids in the URL
                                          │
                  useEntryValue(run) ─────┘  reads { data, bins, name } from the entry
                                          ▼
              useQuery(['tool', data, bins]) ─▶ domain.compute*(parseNumbers(data))   // data = the chosen column
                                          ▼
              defineChart({ marks, scales }) ─▶ <ExportableChart> + stats cards
```

- **Entries** are `{ id: number, name?: string, data: string, columns?: string[], col?: number, bins: number, folder?: string, source?: string }`, id = `Date.now()`. With `columns`, `data` holds tab-separated rows; without it, a plain list of numbers (`dataset-input/sheet.ts`; the grid is `sheet-grid.tsx`). `folder` is a `/`-separated path (`dataset-input/folders.ts`); `foldersCollection` (localStorage) lets folders exist while empty. The sidebar has two tabs: the directory tree (`entry-list.tsx`) and the create/edit form. Entries from the old `localStorage` key `histogram-runs` are copied to IndexedDB once; the old copy is kept.
- **Large sets:** don't spread data into function arguments, and pass chart points through `shared/thin.ts`.
- **Search params** (`searchSchema`): `run` = id of the open entry; `sel` = ids ticked for multi-entry tools (box-plot).
- **Generate** updates the open entry (`run`) if there is one, otherwise inserts a new one. Clicking an entry opens it; **Novo** closes it; × removes one; **Limpar** removes all (with a confirm).
- Switching tools through the drawer keeps `run` and `sel`, so the loaded entry follows you.
- Unsaved form text is local to the form and is **not** carried across tools.

### How to add a tool

1. `src/features/<tool>/domain.ts`: pure `compute…(values: number[], …)`, with a test in `src/shared/stats.test.ts`.
2. `src/features/<tool>/page.tsx`: read `run`/`sel` from `getRouteApi('/<tool>').useSearch()`, get data via `useEntryValue(run)`, compute with `useQuery`, wrap in `ToolLayout`, and render `ExportableChart` (pass `stats` so they appear in exports).
3. `src/routes/<tool>.tsx`: `createFileRoute('/<tool>')({ validateSearch: searchSchema, component })`.
4. Register it in `TOOLS` (with its course `unit`) in `dataset-input/tools.ts`; the drawer and home page pick it up. Tools without a dataset omit `value` on `ToolLayout`.
5. `pnpm typecheck && pnpm test && pnpm build`.

### Statistical conventions

| Topic | Choice |
| --- | --- |
| Histogram classes | Sturges: 1 + 3.3·log₁₀ n, rounded, unless the user sets them |
| Quantiles | Type 7 (linear interpolation) |
| Standard deviation | Sample (n − 1) |
| Skewness / excess kurtosis | Using the sample standard deviation |
| Normal probability plot | Blom positions `(i − 0.375)/(n + 0.25)`, inverse CDF by Acklam |
| 95% limits | `x_p ± 1.96 · sd · √(1 + z²/2) / √n` |
| Normality test | Anderson-Darling A², p-value by D'Agostino & Stephens |
| Normal CDF | Numerical Recipes `erfc` approximation |
| Box-plot whiskers | 1.5 × IQR (Tukey fences) |
| Tukey's test | DMS = q·√(S²d/n), Tukey-Kramer for unequal sizes; q computed numerically from the studentized range |
| Capability verdict | Cpk < 1 incapable, 1 to 1.33 acceptable, ≥ 1.33 capable; sigma level = 3·Cpk |
| Critical z | Two-sided 90/95/99% use the table values 1.65 / 1.96 / 2.58 |
| Confidence interval and tests | z when the population σ is known, otherwise Student's t; two independent samples assume equal variances |
| Finite population | Sample size: n₀/(1 + (n₀−1)/N); interval: √((N−n)/(N−1)) when n/N ≥ 5% |

### Statistics glossary

Add a statistic once in `stats-card/catalog.ts` (label, `what`, `use`, `help`) and, if it can be exemplified, a `case` in `stats-card/examples.ts`. It then gets a tooltip wherever `StatsCard`/`StatHint` shows it, its group in `GROUPS` (docs sidebar and index), and its own page `/glossary/<key>?run=<entry id>`.

### Gotchas

- `@tanstack/redact/vite` swaps the React runtime, so `vite.config.ts` needs `ssr: { noExternal: true }`. Keep the plugin order.
- `@tanstack/charts` mark channels: `rect` takes `y1`/`y2` from fields (use a `base: 0` field), and `curve` options are objects, not strings.
- `routeTree.gen.ts` is generated by the router plugin. Do not edit it by hand.
- Vitest uses its own `vitest.config.ts` so the Start/Nitro plugins are not loaded in tests; the `#/` alias is declared there too.
- Import alias: `#/*` → `src/*` (`package.json` `imports`, `tsconfig.json`).

## 🤝 Contributing

Issues and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) and the [Code of Conduct](CODE_OF_CONDUCT.md). New tool ideas, statistical corrections and translation fixes are especially useful. Security reports: see [SECURITY.md](SECURITY.md).

## 📄 License

[MIT](LICENSE) © 2026 darklight9811
