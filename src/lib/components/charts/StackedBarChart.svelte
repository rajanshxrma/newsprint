<script>
	// Stacked vertical bar chart — one bar per x category (year), segments
	// per series, in fixed categorical order/color (never re-cycled).
	import * as d3 from 'd3';

	/** @typedef {{ key: string, label: string, color: string }} SeriesDef */
	/** @typedef {{ x: string, values: Record<string, number>, partial?: boolean }} Datum */

	/** @type {{ data: Datum[], seriesDefs: SeriesDef[], height?: number, valueFormat?: (n:number)=>string }} */
	let { data, seriesDefs, height = 320, valueFormat = (n) => d3.format(',')(n) } = $props();

	let width = $state(600);
	const margin = { top: 16, right: 16, bottom: 34, left: 48 };

	const innerWidth = $derived(Math.max(10, width - margin.left - margin.right));
	const innerHeight = $derived(Math.max(10, height - margin.top - margin.bottom));

	const stackKeys = $derived(seriesDefs.map((s) => s.key));
	const stacked = $derived(
		d3
			.stack()
			.keys(stackKeys)
			.value((d, key) => d.values[key] ?? 0)(data)
	);

	const x = $derived(
		d3
			.scaleBand()
			.domain(data.map((d) => d.x))
			.range([0, innerWidth])
			.padding(0.3)
	);
	const totals = $derived(data.map((d) => stackKeys.reduce((s, k) => s + (d.values[k] ?? 0), 0)));
	const y = $derived(
		d3
			.scaleLinear()
			.domain([0, (d3.max(totals) ?? 1) * 1.08])
			.nice()
			.range([innerHeight, 0])
	);
	const yTicks = $derived(y.ticks(5));

	let hover = $state(null); // { x, key }
</script>

<div class="bar-chart">
	<div class="legend">
		{#each seriesDefs as s (s.key)}
			<span class="legend-item">
				<span class="swatch" style:background={s.color}></span>
				{s.label}
			</span>
		{/each}
	</div>
	<div bind:clientWidth={width}>
		<svg {width} {height} role="img" aria-label="Stacked bar chart">
			<g transform={`translate(${margin.left},${margin.top})`}>
				{#each yTicks as t (t)}
					<line x1="0" x2={innerWidth} y1={y(t)} y2={y(t)} class="gridline" />
					<text x="-8" y={y(t)} dy="0.32em" class="tick-label" text-anchor="end">
						{valueFormat(t)}
					</text>
				{/each}
				<line x1="0" x2={innerWidth} y1={innerHeight} y2={innerHeight} class="axis-line" />

				{#each data as d (d.x)}
					<text x={(x(d.x) ?? 0) + x.bandwidth() / 2} y={innerHeight + 20} class="tick-label" text-anchor="middle">
						{d.x}{d.partial ? '*' : ''}
					</text>
				{/each}

				{#each stacked as layer (layer.key)}
					{@const def = seriesDefs.find((s) => s.key === layer.key)}
					{#each layer as seg, i (data[i].x)}
						<rect
							x={x(data[i].x)}
							y={y(seg[1])}
							width={x.bandwidth()}
							height={Math.max(0, y(seg[0]) - y(seg[1]))}
							fill={def?.color}
							opacity={hover && hover.x === data[i].x && hover.key !== layer.key ? 0.45 : 1}
							onmouseenter={() => (hover = { x: data[i].x, key: layer.key })}
							onmouseleave={() => (hover = null)}
							role="presentation"
						/>
					{/each}
				{/each}
			</g>
		</svg>
	</div>
	{#if hover}
		{@const d = data.find((d) => d.x === hover.x)}
		{@const def = seriesDefs.find((s) => s.key === hover.key)}
		<div class="hover-readout">
			<strong>{hover.x}</strong> &middot; {def?.label}: {valueFormat(d?.values[hover.key] ?? 0)}
		</div>
	{/if}
</div>

<style>
	.bar-chart {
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
	.swatch {
		width: 10px;
		height: 10px;
		border-radius: 2px;
		display: inline-block;
		flex-shrink: 0;
	}
	.gridline {
		stroke: var(--gridline);
		stroke-width: 1;
	}
	.axis-line {
		stroke: var(--baseline);
		stroke-width: 1;
	}
	.tick-label {
		fill: var(--text-muted);
		font-size: 11px;
	}
	rect {
		cursor: pointer;
		transition: opacity 120ms ease;
	}
	.hover-readout {
		margin-top: 0.4rem;
		font-size: 0.8rem;
		color: var(--text-secondary);
		min-height: 1.2em;
	}
</style>
