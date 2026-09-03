<script>
	// Multi-series (or single-series) line chart over a categorical x domain
	// (year-month strings). Renders via Svelte + D3 scales rather than D3 DOM
	// manipulation, so it prerenders cleanly to static HTML.
	import * as d3 from 'd3';

	/**
	 * @typedef {{ key: string, label: string, color: string, points: { x: string, y: number }[] }} Series
	 */

	/** @type {{ series: Series[], height?: number, yLabel?: string, annotation?: { x: string, label: string, sublabel?: string } | null, formatX?: (x: string) => string, valueFormat?: (n: number) => string }} */
	let {
		series,
		height = 320,
		yLabel = '',
		annotation = null,
		formatX = (x) => x,
		valueFormat = (n) => d3.format(',')(n)
	} = $props();

	let width = $state(600);
	const margin = { top: 16, right: 20, bottom: 34, left: 48 };

	const allX = $derived([...new Set(series.flatMap((s) => s.points.map((p) => p.x)))].sort());
	const allY = $derived(series.flatMap((s) => s.points.map((p) => p.y)));

	const innerWidth = $derived(Math.max(10, width - margin.left - margin.right));
	const innerHeight = $derived(Math.max(10, height - margin.top - margin.bottom));

	const x = $derived(d3.scalePoint().domain(allX).range([0, innerWidth]).padding(0.02));
	const y = $derived(
		d3
			.scaleLinear()
			.domain([0, (d3.max(allY) ?? 1) * 1.08])
			.nice()
			.range([innerHeight, 0])
	);

	const line = $derived(
		d3
			.line()
			.x((d) => x(d.x))
			.y((d) => y(d.y))
			.curve(d3.curveMonotoneX)
	);

	const yTicks = $derived(y.ticks(5));
	// Show ~6 x labels max regardless of point density.
	const xTickValues = $derived.by(() => {
		const n = allX.length;
		if (n <= 7) return allX;
		const step = Math.ceil(n / 6);
		return allX.filter((_, i) => i % step === 0);
	});

	let hoverX = $state(null);
	const hoverIndex = $derived(hoverX == null ? null : allX.indexOf(hoverX));

	function onMove(evt) {
		const rect = evt.currentTarget.getBoundingClientRect();
		const px = evt.clientX - rect.left - margin.left;
		if (px < 0 || px > innerWidth || allX.length === 0) {
			hoverX = null;
			return;
		}
		const step = innerWidth / Math.max(1, allX.length - 1);
		const idx = Math.round(px / step);
		hoverX = allX[Math.max(0, Math.min(allX.length - 1, idx))];
	}
	function onLeave() {
		hoverX = null;
	}
</script>

<div class="line-chart" bind:clientWidth={width}>
	{#if series.length > 1}
		<div class="legend">
			{#each series as s (s.key)}
				<span class="legend-item">
					<span class="swatch" style:background={s.color}></span>
					{s.label}
				</span>
			{/each}
		</div>
	{/if}
	<svg {width} {height} role="img" aria-label={yLabel}>
		<g transform={`translate(${margin.left},${margin.top})`}>
			{#each yTicks as t (t)}
				<line x1="0" x2={innerWidth} y1={y(t)} y2={y(t)} class="gridline" />
				<text x="-8" y={y(t)} dy="0.32em" class="tick-label" text-anchor="end">
					{valueFormat(t)}
				</text>
			{/each}

			<line x1="0" x2={innerWidth} y1={innerHeight} y2={innerHeight} class="axis-line" />

			{#each xTickValues as tx (tx)}
				<text x={x(tx)} y={innerHeight + 20} class="tick-label" text-anchor="middle">
					{formatX(tx)}
				</text>
			{/each}

			{#if annotation && allX.includes(annotation.x)}
				<line
					x1={x(annotation.x)}
					x2={x(annotation.x)}
					y1="0"
					y2={innerHeight}
					class="annotation-line"
				/>
				<text x={x(annotation.x) + 6} y="12" class="annotation-label">{annotation.label}</text>
				{#if annotation.sublabel}
					<text x={x(annotation.x) + 6} y="27" class="annotation-sublabel">
						{annotation.sublabel}
					</text>
				{/if}
			{/if}

			{#each series as s (s.key)}
				<path d={line(s.points)} fill="none" stroke={s.color} stroke-width="2.5" />
			{/each}

			{#if hoverIndex != null}
				<line
					x1={x(allX[hoverIndex])}
					x2={x(allX[hoverIndex])}
					y1="0"
					y2={innerHeight}
					class="hover-line"
				/>
				{#each series as s (s.key)}
					{@const pt = s.points.find((p) => p.x === allX[hoverIndex])}
					{#if pt}
						<circle cx={x(pt.x)} cy={y(pt.y)} r="4" fill={s.color} stroke="var(--surface-1)" stroke-width="1.5" />
					{/if}
				{/each}
			{/if}

			<rect
				x="0"
				y="0"
				width={innerWidth}
				height={innerHeight}
				fill="transparent"
				onmousemove={onMove}
				onmouseleave={onLeave}
				role="presentation"
			/>
		</g>
	</svg>

	{#if hoverIndex != null}
		<div class="tooltip" style:left={`${margin.left + x(allX[hoverIndex])}px`}>
			<div class="tooltip-x">{formatX(allX[hoverIndex])}</div>
			{#each series as s (s.key)}
				{@const pt = s.points.find((p) => p.x === allX[hoverIndex])}
				{#if pt}
					<div class="tooltip-row">
						<span class="swatch" style:background={s.color}></span>
						<span class="tooltip-label">{s.label}</span>
						<span class="tooltip-value">{valueFormat(pt.y)}</span>
					</div>
				{/if}
			{/each}
		</div>
	{/if}
</div>

<style>
	.line-chart {
		position: relative;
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
	.annotation-line {
		stroke: var(--series-highlight);
		stroke-width: 1.5;
		stroke-dasharray: 4 3;
	}
	.annotation-label {
		fill: var(--series-highlight);
		font-size: 11px;
		font-weight: 700;
	}
	.annotation-sublabel {
		fill: var(--series-highlight);
		font-size: 10px;
	}
	.hover-line {
		stroke: var(--text-muted);
		stroke-width: 1;
		stroke-dasharray: 2 2;
	}
	.tooltip {
		position: absolute;
		top: 4px;
		transform: translateX(-50%);
		background: var(--card-bg);
		border: 1px solid var(--border-hairline);
		border-radius: 4px;
		padding: 0.5rem 0.65rem;
		box-shadow: 0 2px 10px rgba(0, 0, 0, 0.12);
		font-size: 0.75rem;
		pointer-events: none;
		white-space: nowrap;
		z-index: 2;
	}
	.tooltip-x {
		font-weight: 700;
		margin-bottom: 0.25rem;
		color: var(--text-primary);
	}
	.tooltip-row {
		display: flex;
		align-items: center;
		gap: 0.35rem;
	}
	.tooltip-label {
		color: var(--text-secondary);
	}
	.tooltip-value {
		margin-left: auto;
		padding-left: 0.75rem;
		font-variant-numeric: tabular-nums;
		color: var(--text-primary);
		font-weight: 600;
	}
</style>
