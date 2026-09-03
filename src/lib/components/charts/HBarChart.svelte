<script>
	// Horizontal bar list — ranked comparison (offense types, neighborhoods).
	// Supports an optional second "compare" value per row (drawn as a thin
	// baseline tick) so a before/after pair can share one row.
	import * as d3 from 'd3';

	/** @typedef {{ label: string, value: number, compare?: number }} Row */

	/** @type {{ rows: Row[], color?: string, height?: number, valueFormat?: (n:number)=>string, compareLabel?: string }} */
	let {
		rows,
		color = 'var(--series-society)',
		height,
		valueFormat = (n) => d3.format(',')(n),
		compareLabel = ''
	} = $props();

	let width = $state(600);
	const rowHeight = 30;
	const chartHeight = $derived(height ?? rows.length * rowHeight + 8);
	const margin = { top: 4, right: 56, bottom: 4, left: 4 };
	const labelWidth = 168;

	const innerWidth = $derived(Math.max(10, width - margin.left - margin.right - labelWidth));

	const maxVal = $derived(d3.max(rows, (d) => Math.max(d.value, d.compare ?? 0)) ?? 1);
	const x = $derived(d3.scaleLinear().domain([0, maxVal * 1.05]).range([0, innerWidth]));
</script>

<div class="hbar-chart" bind:clientWidth={width}>
	{#if compareLabel}
		<div class="compare-legend">
			<span class="compare-tick"></span>
			{compareLabel}
		</div>
	{/if}
	<svg {width} height={chartHeight} role="img" aria-label="Horizontal bar chart">
		<g transform={`translate(${margin.left},${margin.top})`}>
			{#each rows as row, i (row.label)}
				<g transform={`translate(0, ${i * rowHeight})`}>
					<text x={labelWidth - 10} y={rowHeight / 2} dy="0.32em" text-anchor="end" class="row-label">
						{row.label}
					</text>
					<g transform={`translate(${labelWidth}, 0)`}>
						<rect
							x="0"
							y={rowHeight * 0.22}
							width={x(row.value)}
							height={rowHeight * 0.56}
							rx="2"
							fill={color}
						/>
						{#if row.compare != null}
							<line
								x1={x(row.compare)}
								x2={x(row.compare)}
								y1={rowHeight * 0.1}
								y2={rowHeight * 0.9}
								class="compare-line"
							/>
						{/if}
						<text x={x(row.value) + 6} y={rowHeight / 2} dy="0.32em" class="value-label">
							{valueFormat(row.value)}
						</text>
					</g>
				</g>
			{/each}
		</g>
	</svg>
</div>

<style>
	.hbar-chart {
		width: 100%;
		font-family: var(--font-body);
	}
	.compare-legend {
		display: flex;
		align-items: center;
		gap: 0.4rem;
		font-size: 0.75rem;
		color: var(--text-secondary);
		margin-bottom: 0.35rem;
	}
	.compare-tick {
		width: 2px;
		height: 12px;
		background: var(--text-primary);
		display: inline-block;
	}
	.row-label {
		fill: var(--text-secondary);
		font-size: 12px;
	}
	.value-label {
		fill: var(--text-primary);
		font-size: 12px;
		font-weight: 600;
		font-variant-numeric: tabular-nums;
	}
	.compare-line {
		stroke: var(--text-primary);
		stroke-width: 2;
	}
</style>
