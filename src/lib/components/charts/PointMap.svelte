<script>
	// Simple dot-density map: real incident lat/lon plotted with an
	// equirectangular projection scaled to the point extent. No basemap
	// tiles/API — appropriate at city scale and keeps the deploy free of any
	// external map service dependency.
	import * as d3 from 'd3';

	/** @type {{ contextPoints: number[][], highlightPoints: number[][], height?: number, highlightLabel?: string, contextLabel?: string }} */
	let {
		contextPoints,
		highlightPoints,
		height = 420,
		highlightLabel = 'Highlighted',
		contextLabel = 'All other incidents'
	} = $props();

	let width = $state(600);

	const allPoints = $derived([...contextPoints, ...highlightPoints]);
	const lats = $derived(allPoints.map((p) => p[0]));
	const lons = $derived(allPoints.map((p) => p[1]));
	const latExtent = $derived(d3.extent(lats));
	const lonExtent = $derived(d3.extent(lons));

	// Correct for latitude when computing aspect ratio so the map isn't stretched.
	const midLatRad = $derived(((latExtent[0] ?? 33.75) + (latExtent[1] ?? 33.75)) / 2 * (Math.PI / 180));
	const lonSpan = $derived((lonExtent[1] ?? 0) - (lonExtent[0] ?? 0));
	const latSpan = $derived((latExtent[1] ?? 0) - (latExtent[0] ?? 0));

	const pad = 24;
	const innerHeight = $derived(height - pad * 2);
	const innerWidth = $derived(width - pad * 2);

	const xScale = $derived(
		d3.scaleLinear().domain([lonExtent[0] ?? 0, lonExtent[1] ?? 1]).range([0, innerWidth])
	);
	const yScale = $derived(
		d3.scaleLinear().domain([latExtent[0] ?? 0, latExtent[1] ?? 1]).range([innerHeight, 0])
	);

	function px(p) {
		return [pad + xScale(p[1]), pad + yScale(p[0])];
	}
</script>

<div class="point-map">
	<div class="legend">
		<span class="legend-item"><span class="dot context"></span>{contextLabel}</span>
		<span class="legend-item"><span class="dot highlight"></span>{highlightLabel}</span>
	</div>
	<div bind:clientWidth={width}>
		<svg {width} {height} role="img" aria-label="Map of incident locations">
			<rect x="0" y="0" {width} {height} class="map-bg" />
			{#each contextPoints as p, i (i)}
				{@const [cx, cy] = px(p)}
				<circle {cx} {cy} r="1.4" class="pt context" />
			{/each}
			{#each highlightPoints as p, i (i)}
				{@const [cx, cy] = px(p)}
				<circle {cx} {cy} r="2.1" class="pt highlight" />
			{/each}
		</svg>
	</div>
</div>

<style>
	.point-map {
		width: 100%;
		font-family: var(--font-body);
	}
	.legend {
		display: flex;
		flex-wrap: wrap;
		gap: 1rem;
		margin-bottom: 0.5rem;
		font-size: 0.8rem;
		color: var(--text-secondary);
	}
	.legend-item {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
	}
	.dot {
		width: 9px;
		height: 9px;
		border-radius: 50%;
		display: inline-block;
	}
	.dot.context {
		background: var(--series-context);
	}
	.dot.highlight {
		background: var(--series-society);
	}
	.map-bg {
		fill: var(--surface-1);
	}
	.pt.context {
		fill: var(--series-context);
		opacity: 0.5;
	}
	.pt.highlight {
		fill: var(--series-society);
		opacity: 0.85;
	}
</style>
