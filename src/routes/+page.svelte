<script>
	import { format } from 'd3';
	import Scrolly from '$lib/components/Scrolly.svelte';
	import LineChart from '$lib/components/charts/LineChart.svelte';
	import StackedBarChart from '$lib/components/charts/StackedBarChart.svelte';
	import HBarChart from '$lib/components/charts/HBarChart.svelte';
	import PointMap from '$lib/components/charts/PointMap.svelte';
	import {
		yearlyByCategory,
		monthlyByCategory,
		monthlyAllOtherOffenses,
		societyOffenses2021_2024,
		societyOffenses2025,
		neighborhoodAllOtherTop,
		mapPoints,
		report
	} from '$lib/data.js';

	const comma = format(',');
	const pct = (n) => `${n > 0 ? '+' : ''}${n}%`;
	const monthLabel = (ym) => {
		const [y, m] = ym.split('-').map(Number);
		return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('en-US', {
			month: 'short',
			year: '2-digit',
			timeZone: 'UTC'
		});
	};

	const h = report.headline;

	// --- composition chart data ---
	const compositionSeries = [
		{ key: 'Property', label: 'Property', color: 'var(--series-property)' },
		{ key: 'Person', label: 'Person', color: 'var(--series-person)' },
		{ key: 'Society', label: 'Society', color: 'var(--series-society)' },
		{ key: 'Unspecified', label: 'Not classified', color: 'var(--series-context)' }
	];
	const compositionData = yearlyByCategory.map((y) => ({
		x: String(y.year),
		partial: y.year === 2026,
		values: {
			Property: y.categories.Property ?? 0,
			Person: y.categories.Person ?? 0,
			Society: y.categories.Society ?? 0,
			Unspecified: y.categories.Unspecified ?? 0
		}
	}));

	// --- category trend line chart ---
	const trendSeries = [
		{ key: 'Property', label: 'Property', color: 'var(--series-property)', points: monthlyByCategory.Property.map((d) => ({ x: d.yearMonth, y: d.count })) },
		{ key: 'Person', label: 'Person', color: 'var(--series-person)', points: monthlyByCategory.Person.map((d) => ({ x: d.yearMonth, y: d.count })) },
		{ key: 'Society', label: 'Society', color: 'var(--series-society)', points: monthlyByCategory.Society.map((d) => ({ x: d.yearMonth, y: d.count })) }
	];

	// --- step-change chart ---
	const stepChangeSeries = [
		{
			key: 'all-other',
			label: '"All Other Offenses" incidents per month',
			color: 'var(--series-society)',
			points: monthlyAllOtherOffenses.map((d) => ({ x: d.yearMonth, y: d.count }))
		}
	];

	// --- offense composition comparison ---
	const baselineMap = new Map(societyOffenses2021_2024.map((o) => [o.offense, o.count / 4]));
	const offenseRows = societyOffenses2025.slice(0, 6).map((o) => ({
		label: o.offense,
		value: o.count,
		compare: Math.round(baselineMap.get(o.offense) ?? 0)
	}));

	// --- neighborhood bars ---
	const neighborhoodRows = neighborhoodAllOtherTop
		.filter((n) => n.neighborhood !== 'Unspecified')
		.slice(0, 8)
		.map((n) => ({ label: n.neighborhood, value: n.count }));

	const compositionSteps = [
		{
			text: `From 2021 through 2024, the Atlanta Police Department logged a fairly steady ${comma(h.totalBaselineAvg2021_2024)} incidents a year. Property crime made up the bulk of it.`
		},
		{
			text: `In 2025 that total jumped to ${comma(h.total2025)} — ${pct(h.totalPctChangeVsBaseline)} versus the 2021–2024 average. Something changed.`
		},
		{
			text: `Almost none of the jump came from Property or Person crime. It came from "Society" offenses — the NIBRS category for drug, weapons, and public-order violations — which nearly tripled.`
		}
	];

	const stepChangeSteps = [
		{
			text: `To see why, we broke "Society" crimes down by their specific NIBRS offense code. From 2021–2024, that category was dominated by real, specific offenses — mostly Drug/Narcotic Violations, averaging about ${comma(h.allOtherOffensesBaselineAvgPerYear2021_2024)} incidents a year in the catch-all "All Other Offenses" bucket.`
		},
		{
			text: `In 2025, "All Other Offenses" alone accounted for ${comma(h.allOtherOffenses2025)} incidents — more than every other Society offense combined, and ${h.allOtherOffensesShareOfSocietyIncrease}% of the entire category's increase.`
		},
		{
			text: `Plotted month by month, the pattern isn't a gradual rise. It's a step change: near-zero every month through most of 2024, then a jump to 700–900 incidents a month starting that November — and it has stayed there ever since, through 2025 and into 2026.`
		}
	];

	let compositionStep = $state(0);
	let stepChangeStep = $state(0);
</script>

<svelte:head>
	<title>The 2025 Crime Spike That Wasn't — Newsprint</title>
	<meta
		name="description"
		content="Atlanta Police Department data shows crime incidents up 26% in 2025. A neighborhood-by-neighborhood, offense-by-offense look shows most of that increase traces to one catch-all filing code, not a rise in any specific tracked crime."
	/>
</svelte:head>

<article class="story">
	<header class="masthead">
		<div class="wordmark">NEWSPRINT</div>
		<h1>The 2025 Crime Spike in Atlanta's Own Data Doesn't Mean What It Looks Like</h1>
		<p class="dek">
			The Atlanta Police Department's public incident data shows total reported crime up
			{pct(h.totalPctChangeVsBaseline)} in 2025. Almost all of that increase — {h.allOtherOffensesShareOfSocietyIncrease}%
			— traces to a single catch-all offense code that barely existed in the data before
			November 2024, not to a rise in any specific tracked crime.
		</p>
		<p class="byline">
			By Rajan Sharma &middot; Atlanta Police Department open crime data, incidents reported
			January 2021 – September 2026
		</p>
	</header>

	<section class="prose">
		<p>
			Every year, the Atlanta Police Department publishes a live feed of reported crime
			incidents — location, time, offense type, and the FBI's National Incident-Based
			Reporting System (NIBRS) category each one falls under — through its public ArcGIS open
			data portal. No login, no key: anyone can query it. We pulled all {comma(report.usableRowCount)}
			usable incident records the department has on file from January 2021 through
			{' '}{new Date(report.source.pulledAt).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' })}
			and looked for what actually changed.
		</p>
		<p>
			The topline number is alarming on its face. But the department's own data — read
			carefully, broken down by the specific offense codes that make it up — tells a more
			interesting and more honest story than "crime is up."
		</p>
	</section>

	<section class="chart-section">
		<h2>The topline number</h2>
		<Scrolly steps={compositionSteps} onstep={(i) => (compositionStep = i)}>
			{#snippet graphic(activeIndex)}
				<StackedBarChart data={compositionData} seriesDefs={compositionSeries} height={360} />
				<p class="chart-caption">
					Reported incidents by year and NIBRS category. 2026 is partial (through September 3).
					{#if activeIndex >= 2}
						<strong> Watch the orange "Society" segment from 2024 to 2025.</strong>
					{/if}
				</p>
			{/snippet}
			{#snippet children(step)}
				<p>{step.text}</p>
			{/snippet}
		</Scrolly>
	</section>

	<section class="chart-section">
		<h2>Which crimes actually rose</h2>
		<p class="section-intro">
			Plotting all three major categories month by month makes the divergence clear: Property
			and Person crime stay in roughly the same band the whole time. Society crime breaks away.
		</p>
		<div class="chart-card">
			<LineChart series={trendSeries} height={340} yLabel="Monthly incidents by category" formatX={monthLabel} />
			<p class="chart-caption">Monthly incident counts by NIBRS category, January 2021 – September 2026.</p>
		</div>
	</section>

	<section class="chart-section">
		<h2>Inside "crimes against society"</h2>
		<Scrolly steps={stepChangeSteps} onstep={(i) => (stepChangeStep = i)}>
			{#snippet graphic(activeIndex)}
				{#if activeIndex < 2}
					<HBarChart
						rows={offenseRows}
						color="var(--series-society)"
						compareLabel="2021–2024 yearly average"
						valueFormat={comma}
					/>
					<p class="chart-caption">
						Society-category offenses, 2025 incident count (bar) vs. 2021–2024 average per year
						(tick mark).
					</p>
				{:else}
					<LineChart
						series={stepChangeSeries}
						height={340}
						formatX={monthLabel}
						annotation={{ x: '2024-11', label: 'Nov 2024', sublabel: 'incidents jump ~30x' }}
					/>
					<p class="chart-caption">
						Monthly count of incidents coded "All Other Offenses," January 2021 – September 2026.
					</p>
				{/if}
			{/snippet}
			{#snippet children(step)}
				<p>{step.text}</p>
			{/snippet}
		</Scrolly>
	</section>

	<section class="chart-section">
		<h2>Where it's concentrated</h2>
		<p class="section-intro">
			"All Other Offenses" incidents in 2025 aren't spread evenly across the city. They cluster
			hard in Downtown and Midtown — Atlanta's densest, most heavily policed core — alongside a
			long tail of neighborhoods with far fewer.
		</p>
		<div class="map-grid">
			<div class="chart-card">
				<PointMap
					contextPoints={mapPoints.context}
					highlightPoints={mapPoints.allOtherOffenses}
					highlightLabel={`"All Other Offenses" (${comma(mapPoints.allOtherOffensesTotal)} in 2025)`}
					contextLabel={`Other 2025 incidents (sample of ${comma(mapPoints.context.length)})`}
					height={440}
				/>
				<p class="chart-caption">
					Each dot is one incident's reported location. Highlighted points are a deterministic
					sample of up to 2,000 of the {comma(mapPoints.allOtherOffensesTotal)} real "All Other
					Offenses" incidents in 2025.
				</p>
			</div>
			<div class="chart-card">
				<HBarChart rows={neighborhoodRows} color="var(--series-society)" valueFormat={comma} />
				<p class="chart-caption">
					Top named neighborhoods for "All Other Offenses" incidents, 2025 (excludes rows with
					no neighborhood on file).
				</p>
			</div>
		</div>
	</section>

	<section class="chart-section">
		<h2>Meanwhile, the crime most people worry about fell</h2>
		<div class="stat-row">
			<div class="stat-tile">
				<div class="stat-value" style:color="var(--series-property)">{pct(h.propertyPctChangeVsBaseline)}</div>
				<div class="stat-label">Property crime, 2025 vs. 2021–2024 average</div>
			</div>
			<div class="stat-tile">
				<div class="stat-value" style:color="var(--series-society)">{pct(h.societyPctChangeVsBaseline)}</div>
				<div class="stat-label">Society crime, 2025 vs. 2021–2024 average</div>
			</div>
			<div class="stat-tile">
				<div class="stat-value" style:color="var(--series-highlight)">{h.allOtherOffensesShareOfSocietyIncrease}%</div>
				<div class="stat-label">Share of that Society increase from "All Other Offenses" alone</div>
			</div>
		</div>
		<p class="section-intro">
			Burglary, theft, and motor vehicle theft — the crimes that dominate Part I reporting and
			most people mean when they say "crime" — fell {Math.abs(h.propertyPctChangeVsBaseline)}%
			from their 2021–2024 average. A reader scanning only the topline "+{h.totalPctChangeVsBaseline}%
			crime" figure would miss that entirely.
		</p>
	</section>

	<section class="prose closing">
		<h2>What this does — and doesn't — show</h2>
		<p>
			The data doesn't say why "All Other Offenses" jumped the way it did. That's a specific,
			answerable question — did APD add a new charge code, change how officers file certain
			stops, or start logging something (loitering enforcement, MARTA fare/quality-of-life
			stops) it hadn't tracked separately before? — and it's the next call a reporter on this
			beat would need to make to APD's records unit. What the public data supports is narrower
			but still real: the 2025 "crime is up" headline number is driven almost entirely by one
			offense code's near-vertical step change in late 2024, not by a broad rise across the
			crime types Atlantans actually experience.
		</p>
	</section>

	<footer class="limitations">
		<h2>Limitations</h2>
		<ul>
			<li>
				<strong>This is reported, not verified, crime.</strong> Every row is an incident APD
				chose to code and publish; it says nothing about crimes that went unreported, and NIBRS
				coding decisions are made by officers and records staff, not an outside auditor.
			</li>
			<li>
				<strong>{comma(report.dataQuality.missingCategory)} incidents ({format('.1%')(report.dataQuality.missingCategory / report.dataQuality.totalRows)})
				have no Crime_Against category</strong> on file and are shown here as "Not classified" rather
				than dropped or guessed at.
			</li>
			<li>
				<strong>{comma(report.dataQuality.missingNeighborhood)} incidents ({format('.1%')(report.dataQuality.missingNeighborhood / report.dataQuality.totalRows)})
				have no named neighborhood</strong>, so the neighborhood and map breakdowns undercount
				areas with less complete address data, not necessarily lower crime.
			</li>
			<li>
				<strong>{report.dataQuality.futureDated} incidents had a corrupted future-dated timestamp</strong>
				(one is logged in the year 2124) and were excluded from every time-based chart on this
				page rather than silently kept or silently reassigned to a real date.
			</li>
			<li>
				<strong>We don't know the cause of the "All Other Offenses" step change.</strong> The
				data shows a clean before/after pattern dated to around November 2024; it does not
				contain a change log, so the specific policy or system change behind it is inferred,
				not confirmed.
			</li>
			<li>
				<strong>2026 is a partial year</strong> (through September 3, 2026); the "2026 annualized"
				figures in the underlying data extrapolate from {comma(h.society2026RowsSoFar)} Society
				incidents logged so far and should be read as an estimate, not a final total.
			</li>
		</ul>
		<p class="methodology-link">
			Every number on this page traces to <code>data/processed/report.json</code> in the
			project repository, generated by a data pipeline you can re-run yourself. See the
			README's Data, Results, and How It Works sections for the full methodology.
		</p>
	</footer>
</article>

<style>
	.story {
		max-width: 780px;
		margin: 0 auto;
		padding: 2.5rem 1.25rem 6rem;
	}
	.masthead {
		border-bottom: 3px solid var(--rule-color);
		padding-bottom: 1.75rem;
		margin-bottom: 2.5rem;
	}
	.wordmark {
		font-family: var(--font-headline);
		font-weight: 700;
		letter-spacing: 0.14em;
		font-size: 0.85rem;
		color: var(--text-secondary);
		margin-bottom: 1rem;
	}
	h1 {
		font-size: clamp(1.9rem, 4.4vw, 2.75rem);
		margin-bottom: 1rem;
	}
	.dek {
		font-family: var(--font-headline);
		font-size: 1.2rem;
		color: var(--text-secondary);
		line-height: 1.45;
		margin: 0 0 1rem;
	}
	.byline {
		font-size: 0.85rem;
		color: var(--text-muted);
		margin: 0;
		border-top: 1px solid var(--border-hairline);
		padding-top: 0.75rem;
	}
	.prose p {
		font-size: 1.05rem;
		line-height: 1.65;
	}
	.prose h2,
	.chart-section h2,
	.limitations h2 {
		font-size: 1.5rem;
		margin: 2.5rem 0 1rem;
	}
	.chart-section {
		margin: 3.5rem 0;
	}
	.section-intro {
		font-size: 1.05rem;
		line-height: 1.6;
		color: var(--text-secondary);
		margin-bottom: 1.25rem;
	}
	.chart-card {
		background: var(--card-bg);
		border: 1px solid var(--border-hairline);
		border-radius: 8px;
		padding: 1.25rem;
	}
	.chart-caption {
		font-size: 0.8rem;
		color: var(--text-muted);
		margin: 0.75rem 0 0;
		line-height: 1.45;
	}
	.map-grid {
		display: grid;
		grid-template-columns: 1.3fr 1fr;
		gap: 1.25rem;
	}
	@media (max-width: 780px) {
		.map-grid {
			grid-template-columns: 1fr;
		}
	}
	.stat-row {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 1rem;
		margin: 1.5rem 0;
	}
	@media (max-width: 620px) {
		.stat-row {
			grid-template-columns: 1fr;
		}
	}
	.stat-tile {
		background: var(--card-bg);
		border: 1px solid var(--border-hairline);
		border-radius: 8px;
		padding: 1.25rem 1rem;
		text-align: center;
	}
	.stat-value {
		font-family: var(--font-headline);
		font-size: 2.2rem;
		font-weight: 700;
		font-variant-numeric: tabular-nums;
	}
	.stat-label {
		font-size: 0.82rem;
		color: var(--text-secondary);
		margin-top: 0.4rem;
		line-height: 1.35;
	}
	.closing {
		margin-top: 3.5rem;
	}
	.limitations {
		margin-top: 3.5rem;
		border-top: 3px solid var(--rule-color);
		padding-top: 1.5rem;
	}
	.limitations ul {
		padding-left: 1.25rem;
		display: flex;
		flex-direction: column;
		gap: 0.85rem;
	}
	.limitations li {
		line-height: 1.55;
		font-size: 0.98rem;
		color: var(--text-secondary);
	}
	.limitations strong {
		color: var(--text-primary);
	}
	.methodology-link {
		margin-top: 1.5rem;
		font-size: 0.85rem;
		color: var(--text-muted);
	}
	.methodology-link code {
		font-family: var(--font-mono);
		background: var(--surface-1);
		padding: 0.1em 0.35em;
		border-radius: 3px;
	}
</style>
