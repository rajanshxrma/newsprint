# Newsprint

[Read the interactive story](https://rajanshxrma.github.io/newsprint/) about
the rise in reported incidents in Atlanta in 2025.

In October 2024, Atlanta police recorded **26** incidents under “All Other
Offenses.” In November they recorded **718**, then **840** in December.
That jump predates the annual increase in the headline. The
[monthly series](data/processed/monthly_all_other_offenses.json) shows when
the shift occurred. Explaining it would require evidence about reporting
practices, enforcement and the underlying events.

## One code, two percentages

Compare 2025 with the annual average for 2021 through 2024. The catch-all
code belongs to the Society category in this breakdown.

| Reported incidents | 2021–2024 average | 2025 | Change in count |
| --- | ---: | ---: | ---: |
| All categories | 51,370.75 | 64,940 | +13,569.25 |
| Society | 6,650.75 | 18,904 | +12,253.25 |
| All Other Offenses within Society | 1,175 | 9,824 | +8,649 |

The extra 8,649 records account for **63.7% of the overall increase**
and **70.6% of the increase in Society offenses**. The overall count rose
26.4%, while the Property count fell 10.2%.

Check the [yearly totals](data/processed/yearly_by_category.json), the
[baseline offense counts](data/processed/society_offenses_2021_2024.json)
and the [2025 breakdown](data/processed/society_offenses_2025.json).
The [pipeline](scripts/lib/pipeline.mjs) uses unrounded averages to compute
both shares before writing the [summary](data/processed/report.json).

## Run the story

Use Node.js 22.12+ and npm from a checkout. The SvelteKit site builds
from the committed aggregates and draws its charts with D3.

```bash
npm ci
npm run dev
```

The [story](src/routes/+page.svelte) pairs each scroll step with a chart.
The neighborhood map samples records with coordinates. Use the tables for
counts. To check the data pipeline and the static HTML served under
`/newsprint`, run the same checks as [GitHub Pages](.github/workflows/deploy.yml).

```bash
npm test
BASE_PATH=/newsprint npm run build
npm run test:sanity
```

## What the snapshot covers

The September 3, 2026 pull came from the [Atlanta Police Department open
data portal](https://opendata.atlantapd.org) and its
[crime incident layer](https://services3.arcgis.com/Et5Qfajgiyosiw4d/ArcGIS/rest/services/OpenDataWebsite_Crime_view/FeatureServer/0).
Of 304,200 rows, 41 dated beyond the cutoff were excluded. The retained
304,159 records start in January 2021. The 2026 series covers part of the year.

The audit found 37,257 rows without a category and 24,449 without a named
neighborhood. The [transform](scripts/lib/transform.mjs) keeps missing
labels separate. Differences in coding, reporting and geographic coverage
limit comparisons across neighborhoods and years. The counts measure
published incident records.

### Refreshing the data

The [fixture](data/fixtures/crime_sample.ndjson) contains the first 2,000
rows of the original pull. The integration tests use it without connecting
to the live service. The full raw export stays outside Git.

In a separate checkout, `npm run fetch-data` writes the current export to
`data/raw/crime_raw.ndjson` and replaces the fixture. Then
`npm run process-data` regenerates the aggregates. The cutoff in
[transform.mjs](scripts/lib/transform.mjs) and the pull date in
[process-data.mjs](scripts/process-data.mjs) are fixed to this snapshot.
For a new edition, update both dates and recheck the story, figures and
tests against that export. The live feed can change retrospectively.

If this helped you, starring the repo is the easiest way to help others find it.

[MIT license](LICENSE) · Rajan Sharma
