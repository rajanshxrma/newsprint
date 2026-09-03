# Newsprint

**Live piece:** https://rajanshxrma.github.io/newsprint/
**Repo:** https://github.com/rajanshxrma/newsprint

A scrollytelling data-journalism piece built on real, public Atlanta Police
Department crime data: *"The 2025 Crime Spike in Atlanta's Own Data Doesn't
Mean What It Looks Like."* The department's public incident feed shows total
reported crime up 26.4% in 2025 — and 70.6% of that increase traces to one
catch-all NIBRS offense code that barely existed in the data before November
2024, not to a rise in any specific tracked crime.

## Why This Exists

This project exists to demonstrate, end to end, the specific skill an
Interactive News / newsroom software engineering role screens for: take a
real public dataset, find a defensible finding in it through actual analysis
(not just chart the topline number), and ship a fast, accessible, honestly
captioned interactive that a reader — and an editor — can trust.

Everything here is real: a real public data source queried directly against
its live API, a real analysis with a finding that survived being checked
multiple ways before being written up, a real deployed interactive built with
the stack (SvelteKit + D3) a newsroom graphics desk actually uses, and a
written methodology and limitations section held to the same bar as the
chart. There is no synthetic data, no placeholder numbers, and no claim in the
narrative that doesn't trace to a committed data file.

## Data

**Source:** [Atlanta Police Department Open Data](https://opendata.atlantapd.org)
(an ArcGIS Hub site), specifically the `OpenDataWebsite_Crime_view` /
`AxonCrimeData_XYTable` feature layer that backs the department's own
["Crime Data Download"](https://experience.arcgis.com/experience/17e7eb7783944ca6918fc97bb1190bec/)
tool:

```
https://services3.arcgis.com/Et5Qfajgiyosiw4d/ArcGIS/rest/services/OpenDataWebsite_Crime_view/FeatureServer/0
```

This is a public, read-only REST endpoint — no account, API key, or payment
required. It returns one row per reported incident with a NIBRS offense code,
`Crime_Against` category (Person / Property / Society), date, police zone,
beat, NPU, named neighborhood, watch (shift), and approximate lat/lon.

- **Rows fetched:** 304,200 (every row available at the time of the pull)
- **Pulled:** September 3, 2026
- **Date range:** incidents from January 1, 2021 through the pull date
- **Usable rows after data-quality filtering:** 304,159 (see [Limitations](#limitations--roadmap))

**Reproducibility:**

- `scripts/fetch-data.mjs` re-pulls the full dataset from the live endpoint,
  paginating 2,000 rows at a time, and writes it to `data/raw/crime_raw.ndjson`
  (gitignored — ~108 MB, regenerate it yourself; it isn't required for the
  site to build).
- The **first page of that same pull (2,000 real rows) is committed** at
  [`data/fixtures/crime_sample.ndjson`](data/fixtures/crime_sample.ndjson),
  so the pipeline is testable and buildable without depending on the live
  endpoint staying up.
- `scripts/process-data.mjs` runs the transform pipeline and writes the small,
  aggregated JSON files the site actually imports, committed at
  [`data/processed/`](data/processed/) — including
  [`report.json`](data/processed/report.json), which every number in the
  narrative and in this README traces back to.

## Quickstart

```bash
git clone https://github.com/rajanshxrma/newsprint.git
cd newsprint
npm install
npm run dev          # http://localhost:5173
```

To view the finished piece without running anything locally, just open the
live URL above.

To re-run the full data pipeline against fresh live data:

```bash
npm run fetch-data     # pulls all ~300k rows from the live ArcGIS endpoint
npm run process-data   # re-aggregates data/processed/*.json from the pull
```

## Results

The department's own public data shows a real, checkable pattern (all figures
from [`data/processed/report.json`](data/processed/report.json)):

| Metric | 2021–2024 average | 2025 | Change |
|---|---:|---:|---:|
| Total reported incidents | 51,371/yr | 64,940 | **+26.4%** |
| "Society" category (drug, weapons, public order) | 6,651/yr | 18,904 | **+184.2%** |
| "All Other Offenses" (a single catch-all NIBRS code) | 1,175/yr | 9,824 | **+736%** |
| Property crime | 30,589/yr | 27,484 | **−10.2%** |

Two findings sit inside that table:

1. **The 2025 "crime is up" headline is almost entirely one offense code.**
   "All Other Offenses" incidents alone account for 70.6% of the entire
   increase in the Society category, and most of the total citywide increase.
   Plotted month by month, it isn't a gradual rise — it's a step change: near
   zero every month through most of 2024, then a jump to roughly 700–900
   incidents a month starting **November 2024**, holding at that new level
   through all of 2025 and into 2026. That pattern is far more consistent
   with a change in how incidents get filed or coded than with an organic
   rise in whatever "All Other Offenses" is meant to capture — though the
   public data doesn't say which (see Limitations).
2. **Property crime — what most people mean by "crime" — fell.** Down 10.2%
   from its 2021–2024 average in the same year the topline number rose 26.4%.
   A reader who only sees "+26.4% crime" would draw the opposite conclusion
   from what the department's own Part I data shows.

Geographically, 2025 "All Other Offenses" incidents cluster heavily in
Downtown (1,112) and Midtown (705) — Atlanta's densest, most heavily policed
core — ahead of a long tail of neighborhoods with far fewer (see
[`data/processed/neighborhood_all_other_top.json`](data/processed/neighborhood_all_other_top.json)).

## How It Works

```
scripts/fetch-data.mjs         live ArcGIS REST API → data/raw/*.ndjson (+ committed fixture)
        │
scripts/lib/transform.mjs      pure functions: normalize, quality-audit, filter, aggregate
        │
scripts/lib/pipeline.mjs       orchestrates transform.mjs into the site's data shapes
        │
scripts/process-data.mjs       CLI: ndjson → data/processed/*.json (committed)
        │
src/lib/data.js                static imports of data/processed/*.json
        │
src/routes/+page.svelte        the article: prose + charts, built at compile time
        │
src/lib/components/charts/*    D3-scaled, Svelte-rendered SVG (LineChart, StackedBarChart,
                                HBarChart, PointMap) — no D3 DOM manipulation, so every
                                chart prerenders to real static HTML
        │
src/lib/components/Scrolly.svelte   IntersectionObserver-driven sticky-graphic scrollytelling
        │
@sveltejs/adapter-static       SvelteKit prerenders the whole site to static HTML/CSS/JS
        │
.github/workflows/deploy.yml   tests → build → sanity check → actions/deploy-pages
```

**Stack:** SvelteKit 2 (Svelte 5, runes mode) + D3 7, static-adapter build, no
runtime backend and no client-side data fetching — the deployed page has zero
network dependency on the ArcGIS endpoint or any other third-party service.
Deployed via GitHub Pages, built and published by GitHub Actions on every
push to `main`.

**Data pipeline layers**, each independently testable:

- **Unit** ([`tests/unit/transform.test.js`](tests/unit/transform.test.js)) —
  every function in `scripts/lib/transform.mjs` (row normalization, the
  data-quality audit, year/month aggregation, offense/neighborhood breakdowns,
  the annualization math) tested in isolation against small synthetic rows.
- **Integration** ([`tests/integration/pipeline.test.js`](tests/integration/pipeline.test.js)) —
  the full pipeline (`buildProcessedData`) run end to end against the
  committed 2,000-row real-data fixture, asserting internal consistency
  (monthly sums equal yearly totals equal the usable row count, no NaNs, the
  future-dated row gets excluded, etc.) without touching the network.
- **Sanity** ([`tests/sanity/smoke-test.mjs`](tests/sanity/smoke-test.mjs)) —
  runs against the actual built `build/index.html` output and checks it
  contains the real headline, the real chart SVGs, and the real headline
  statistic — catching a build that "succeeds" but ships a blank or broken
  page.

## Limitations & Roadmap

- **This is reported, not verified, crime.** Every row is an incident APD
  chose to code and publish. It says nothing about crime that went
  unreported, and NIBRS coding decisions are made by officers and records
  staff, not an outside auditor.
- **12.2% of incidents (37,257 rows) have no `Crime_Against` category** on
  file. They're kept and labeled "Not classified" in every chart rather than
  dropped or guessed at.
- **8.0% of incidents (24,449 rows) have no named neighborhood.** The
  neighborhood and map breakdowns undercount areas with less complete address
  data on file, not necessarily lower actual crime.
- **41 incidents had a corrupted, future-dated timestamp** — one is logged in
  the year 2124. These are flagged by `auditDataQuality()` and excluded from
  every time-based chart by `usableRows()`, rather than silently kept or
  silently reassigned to a plausible date.
- **The cause of the "All Other Offenses" step change is inferred, not
  confirmed.** The public data shows a clean, dateable before/after pattern;
  it does not contain a change log explaining *why*. Confirming the actual
  cause (a new charge code, a records-system change, a shift in what gets
  logged as loitering/quality-of-life stops, something else) would require a
  records request or a call to APD — a real next reporting step this project
  doesn't take.
- **2026 figures are a partial year** (through September 3, 2026, the pull
  date) and are shown as such; any "annualized" estimate in
  `data/processed/report.json` extrapolates from a partial year and should be
  read as an estimate.
- **Roadmap, if this were carried further as a real ongoing piece:** a public
  records request to APD's records unit asking specifically what changed in
  November 2024; a second geographic cut controlling for population/density
  per neighborhood rather than raw counts; and an automated monthly re-pull
  (GitHub Actions cron + a diff view) so the piece could track whether the
  "All Other Offenses" plateau ever breaks.

## Development

```bash
npm install
npm run dev             # dev server with HMR
npm run build           # production static build → build/
npm run preview         # serve the production build locally
npm run test            # unit + integration tests (vitest)
npm run test:unit       # unit tests only
npm run test:integration
npm run test:sanity     # run AFTER npm run build — checks the built HTML
npm run fetch-data      # re-pull the full live dataset (writes data/raw/, gitignored)
npm run process-data    # re-run the aggregation pipeline → data/processed/*.json
```

Project layout:

```
scripts/            data fetch + transform pipeline (Node, no framework)
data/fixtures/       committed real-data sample (2,000 rows) used by tests
data/processed/       committed aggregated JSON the site imports
data/raw/             gitignored full pull (regenerate with npm run fetch-data)
src/routes/           the SvelteKit page (the article itself)
src/lib/components/   Scrolly.svelte + D3 chart components
tests/                unit, integration, and sanity tests
.github/workflows/     CI (test + build + sanity) and GitHub Pages deploy
```

## License

[MIT](LICENSE) © 2026 Rajan Sharma
