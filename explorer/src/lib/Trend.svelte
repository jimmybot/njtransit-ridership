<script lang="ts">
	import {
		change,
		distinctTrips,
		format,
		lineId,
		shortLabel,
		tripSummary,
		type Metric,
		type Series,
		type Year
	} from './transit';
	import Icon from './Icon.svelte';
	import { lineTooltip } from './lineTooltip';

	let {
		lines,
		metric = $bindable(),
		bars = $bindable(),
		onremove
	}: {
		lines: Series[];
		metric: Metric;
		bars: boolean;
		onremove: (line: Series) => void;
	} = $props();
	let width = $state(790);
	let active = $state<number | null>(null);
	let highlight = $state<string | null>(null);
	const metrics = { trips: 'Ridership', ratio: 'Fare recovery' };
	const keys: Metric[] = ['trips', 'ratio'];
	const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 2 });
	const tickLabel = (n: number) =>
		metric === 'trips' ? compact.format(n) : +(n * 100).toFixed(2) + '%';

	// SQLite supplies the same ordered fiscal-year grid for every line, including null years.
	let multi = $derived(lines.length > 1);
	let counted = $derived(distinctTrips(lines));
	let countLabel = $derived(counted.some((line) => line.kind !== 'line') ? 'series' : 'lines');
	let hasOverlap = $derived(metric === 'trips' && counted.length < lines.length);
	let showLineChange = $derived(multi && metric === 'trips');
	let grid = $derived(lines[0].years);
	const hasValue = (_: Year, i: number) => lines.some((line) => line.years[i][metric] !== null);
	let first = $derived(grid.findIndex(hasValue));
	let last = $derived(grid.findLastIndex(hasValue));
	let start = $derived(Math.max(0, Math.min(first, grid.length - 3)));
	let years = $derived(grid.slice(start).map((y) => y.year));
	let latest = $derived(grid[last]);
	let plotHeight = $derived(width < 510 ? 175 : 228);
	let left = $derived(width < 510 ? 45 : 58);
	let inner = $derived(Math.max(1, width - left - (width < 510 ? 18 : 32)));
	let values = $derived(lines.flatMap((line) => line.years.flatMap((y) => y[metric] ?? [])));
	let scale = $derived.by(() => {
		const max = Math.max(...values, metric === 'ratio' ? 0.01 : 1);
		const rough = Math.max(max / 4, metric === 'ratio' ? 0.001 : 1);
		const magnitude = 10 ** Math.floor(Math.log10(rough));
		const step = ([1, 2, 2.5, 5, 10].find((n) => n * magnitude >= rough) ?? 10) * magnitude;
		const count = Math.ceil(max / step - 1e-8);
		return {
			range: count * step,
			ticks: Array.from({ length: count + 1 }, (_, i) => i * step)
		};
	});
	const yPos = (n: number) => plotHeight - (n / scale.range) * plotHeight;
	let stepWidth = $derived(inner / (years.length - (bars ? 0 : 1)));
	let groupWidth = $derived(Math.min(stepWidth * (multi ? 0.8 : 0.56), 72 * lines.length));
	let slot = $derived(groupWidth / lines.length);
	let barWidth = $derived(slot - Math.min(3, slot * 0.12));
	let columns = $derived(
		years.map((year, i) => ({
			year,
			x: left + stepWidth * (i + (bars ? 0.5 : 0))
		}))
	);
	let series = $derived(
		lines.map((line, index) => ({
			line,
			id: lineId(line),
			label: shortLabel(line),
			// Reserve space for the widest value so scrubbing years never moves the plot.
			valueWidth: Math.max(
				...line.years.map((y) => (y[metric] === null ? 0 : format(y[metric]!, metric).length))
			),
			points: columns.map(({ year, x }, i) => {
				const indexInGrid = start + i;
				const record = line.years[indexInGrid];
				const value = record[metric];
				return {
					year,
					x: bars ? x - groupWidth / 2 + slot * (index + 0.5) : x,
					y: value === null ? null : yPos(value),
					value,
					comparison: showLineChange
						? change(record.trips, line.years[indexInGrid - 1]?.trips, 'trips')
						: null,
					estimate: metric === 'trips' && record.status === 'estimated'
				};
			})
		}))
	);
	let hovered = $derived(columns.findIndex((c) => c.year === active));
	let readIndex = $derived(hovered >= 0 ? hovered : last - start);
	let contributors = $derived(!multi ? grid[start + readIndex]?.contributors : null);
	let readEstimate = $derived(series.some((item) => item.points[readIndex]?.estimate));
	let summary = $derived.by(() => {
		if (!latest) return null;
		const index = start + readIndex;
		if (metric === 'trips') return tripSummary(counted, index);
		// Combining fare recovery ratios would require operating costs for each line.
		if (multi) return null;
		const value = grid[index].ratio;
		return { value, count: 1, comparison: change(value, grid[index - 1]?.ratio, 'ratio') };
	});

	function pointText(point: (typeof series)[number]['points'][number]) {
		if (point.value === null) return 'unavailable';
		return (point.estimate ? 'estimated ' : '') + format(point.value, metric);
	}
	function columnLabel(i: number) {
		return (
			'FY ' +
			years[i] +
			' ' +
			series.map((s) => (multi ? s.label + ' ' : '') + pointText(s.points[i])).join(', ')
		);
	}
</script>

{#snippet changeBadge(comparison: ReturnType<typeof change>)}
	{@const delta = comparison?.delta ?? 0}
	<span class={['delta', { positive: delta > 0, negative: delta < 0 }]}>
		{comparison?.label ?? '—'}
	</span>
{/snippet}

<section aria-label="Annual trend" class="panel">
	<div class="controls">
		<div class="metrics" role="group" aria-label="Metric">
			{#each keys as key (key)}
				<button
					aria-pressed={metric === key}
					onclick={() => {
						metric = key;
						active = null;
					}}
				>
					<span>{metrics[key]}</span>
				</button>
			{/each}
		</div>
		<div class="types" role="group" aria-label="Chart type">
			<button
				title="Line chart"
				aria-label="Line chart"
				aria-pressed={!bars}
				onclick={() => (bars = false)}
			>
				<Icon name="line" size={17} />
			</button>
			<button
				title="Bar chart"
				aria-label="Bar chart"
				aria-pressed={bars}
				onclick={() => (bars = true)}
			>
				<Icon name="bar" size={17} />
			</button>
		</div>
	</div>

	{#if latest}
		<div class="summary" aria-live="polite">
			<p>
				{#if metric === 'ratio'}
					Fare recovery ratio in FY {years[readIndex]}
				{:else if summary && counted.length > 1 && summary.count < counted.length}
					FY {years[readIndex]}
					{readEstimate ? 'estimate' : 'trips'} ({summary.count} of {counted.length}
					{countLabel})
				{:else}
					{readEstimate ? 'Estimated trips' : 'Passenger trips'} in FY {years[readIndex]}
					{#if contributors}
						· {contributors}
						{lines[0].mode === 'bus' ? 'routes' : contributors === 1 ? 'line' : 'lines'}
					{/if}
				{/if}
			</p>
			{#if summary}
				<div class="reading">
					<strong>{summary.value === null ? '—' : format(summary.value, metric)}</strong>
					<div class="comparison">
						{@render changeBadge(summary.comparison)}
						<span class="vs">vs FY {years[readIndex] - 1}</span>
					</div>
				</div>
				{#if hasOverlap}
					<p class="overlap">Trips included in a selected total count only once.</p>
				{/if}
			{/if}
		</div>
	{/if}
	<div class={['chips', { solo: !latest }]} role="group" aria-label="Selected lines">
		{#each series as item (item.id)}
			{@const point = item.points[readIndex]}
			<button
				class="chip"
				{@attach lineTooltip(item.line, item.label)}
				aria-label={point?.comparison
					? `Remove ${item.label}, FY ${point.year} ${pointText(point)} trips, ${point.comparison.label} vs FY ${point.year - 1}`
					: 'Remove ' + item.label}
				style:--color={item.line.color}
				onmouseenter={() => (highlight = item.id)}
				onmouseleave={() => (highlight = null)}
				onfocus={() => (highlight = item.id)}
				onblur={() => (highlight = null)}
				onclick={() => {
					highlight = null;
					onremove(item.line);
				}}
			>
				<span class="dot"></span>
				<span class="chip-content">
					<span class="chip-name">{item.label}</span>
					{#if item.valueWidth}
						<span class="chip-values">
							<b style:min-width={item.valueWidth + 'ch'}>
								{point?.value == null ? '—' : format(point.value, metric)}
							</b>
							{#if showLineChange}
								{@render changeBadge(point.comparison)}
							{/if}
						</span>
					{:else}
						<span class="unavailable">No annual data</span>
					{/if}
				</span>
				<Icon name="close" size={15} />
			</button>
		{/each}
	</div>
	{#if latest}
		<div class="plot" bind:clientWidth={width} style:height={plotHeight + 48 + 'px'}>
			<svg
				viewBox={`0 -14 ${width} ${plotHeight + 48}`}
				role="img"
				aria-label={metrics[metric] +
					' by fiscal year. ' +
					columns.map((_, i) => columnLabel(i)).join(', ')}
			>
				{#each scale.ticks as tick, i (i)}
					<line
						x1={left}
						x2={width - 8}
						y1={yPos(tick)}
						y2={yPos(tick)}
						stroke={i === 0 ? '#d6d6d6' : 'var(--divider)'}
					/>
					<text x={left - 12} y={yPos(tick)} dy="0.5cap" text-anchor="end">{tickLabel(tick)}</text>
				{/each}
				{#each columns as col (col.year)}
					<text
						x={col.x}
						y={plotHeight + 26}
						text-anchor="middle"
						class={{ over: col.year === active }}
					>
						{width < 530 ? '’' + String(col.year).slice(-2) : 'FY ' + col.year}
					</text>
					{#if col.year === active}
						<line
							x1={col.x}
							x2={col.x}
							y1="0"
							y2={plotHeight}
							stroke="#888"
							stroke-dasharray="4 3"
						/>
					{/if}
				{/each}
				{#each series as item (item.id)}
					<g data-line={item.id} opacity={highlight && highlight !== item.id ? 0.16 : 1}>
						{#each item.points as point, i (point.year)}
							{@const prev = item.points[i - 1]}
							{#if point.y !== null}
								{#if bars}
									<rect
										x={point.x - barWidth / 2}
										y={point.y}
										width={barWidth}
										height={plotHeight - point.y}
										rx={Math.min(3, barWidth / 5)}
										fill={item.line.color}
									/>
								{:else if prev && prev.y !== null}
									<line
										x1={prev.x}
										y1={prev.y}
										x2={point.x}
										y2={point.y}
										stroke={item.line.color}
										stroke-width="3"
										stroke-linecap="round"
									/>
								{/if}
							{/if}
						{/each}
						{#if !bars}
							{#each item.points as point (point.year)}
								{#if point.y !== null}
									{#if active === point.year || (!active && point.year === latest.year)}
										<circle cx={point.x} cy={point.y} r="10" fill={item.line.color} opacity=".15" />
									{/if}
									<circle
										cx={point.x}
										cy={point.y}
										r="5"
										fill={item.line.color}
										stroke="white"
										stroke-width="2.4"
									/>
								{/if}
							{/each}
						{/if}
					</g>
				{/each}
			</svg>
			{#each columns as point, i (point.year)}
				<button
					class="hit"
					aria-label={columnLabel(i)}
					style:left={Math.max(0, point.x - stepWidth / 2) + 'px'}
					style:right={Math.max(0, width - point.x - stepWidth / 2) + 'px'}
					onmouseenter={() => (active = point.year)}
					onmouseleave={() => (active = null)}
					onfocus={() => (active = point.year)}
					onblur={() => (active = null)}
					onclick={() => (active = point.year)}
					onkeydown={(e) => {
						if (e.key === 'Escape') active = null;
					}}
				></button>
			{/each}
			{#if !multi && hovered >= 0}
				{@const point = series[0].points[hovered]}
				<div
					class="tooltip"
					style:left={Math.max(90, Math.min(width - 90, point.x)) + 'px'}
					style:top={((point.y ?? plotHeight) > 72
						? (point.y ?? plotHeight) - 62
						: (point.y ?? 0) + 34) + 'px'}
				>
					FY {point.year}
					{point.estimate ? '(estimated)' : ''}
					<b>
						{point.value === null
							? 'Unavailable'
							: format(point.value, metric) + (metric === 'trips' ? ' trips' : ' recovery')}
					</b>
				</div>
			{/if}
		</div>
	{:else}
		<div class="empty">
			<strong>No annual {metric === 'trips' ? 'ridership' : 'fare recovery'} figures</strong>
			<p>
				{metric === 'trips'
					? 'Only partial years are available. See the covered months below.'
					: lines.every((line) => line.kind === 'division')
						? 'Bus and commuter rail divisions have no reported ratios. Select a mode total or individual line to see available figures.'
						: 'The selected lines have no reported fare recovery ratios.'}
			</p>
		</div>
	{/if}
</section>

<style>
	.controls,
	.metrics,
	.types {
		display: flex;
		align-items: center;
	}
	.controls {
		justify-content: space-between;
		border-bottom: 1px solid var(--border);
		padding: 0 26px;
	}
	.metrics {
		gap: 28px;
	}
	.metrics button {
		display: grid;
		place-items: center;
		height: 60px;
		font-weight: 600;
		font-size: 15px;
		color: var(--muted);
		border-bottom: 3px solid transparent;
		padding-top: 3px;
	}
	.metrics button[aria-pressed='true'],
	.metrics button:hover {
		color: var(--blue);
	}
	.metrics button[aria-pressed='true'] {
		border-color: var(--blue);
	}
	.types {
		padding: 3px;
		border-radius: 8px;
		background: var(--control-bg);
		gap: 2px;
	}
	.types button {
		width: 34px;
		height: 27px;
		display: grid;
		place-items: center;
		color: var(--muted);
		border-radius: 5px;
	}
	.types button[aria-pressed='true'] {
		background: white;
		color: var(--blue);
		box-shadow: 0 1px 4px #0000001f;
	}
	.types button:hover {
		color: var(--blue);
	}
	.summary {
		padding: 24px 28px 12px;
	}
	.summary p {
		padding-block: var(--half-leading);
		font-size: 14px;
		color: var(--muted);
		font-weight: 500;
	}
	.summary .overlap {
		margin-top: 8px;
		font-size: 12px;
	}
	.reading {
		margin-top: 6px;
		flex-wrap: wrap;
	}
	.reading,
	.comparison {
		display: flex;
		align-items: baseline;
		gap: 9px;
	}
	strong {
		padding-block: var(--half-leading);
		font-weight: 680;
		font-size: 34px;
		letter-spacing: -1.2px;
		line-height: 1.15;
	}
	.vs {
		color: var(--muted);
		font-size: 13px;
	}
	.delta {
		font-size: 13px;
		font-weight: 620;
		background: var(--control-bg);
		border-radius: 5px;
		padding: calc(4px + var(--half-leading)) 7px;
		margin-left: 5px;
	}
	.positive {
		color: #047451;
		background: #e1f6ec;
	}
	.negative {
		color: #b62c3e;
		background: #ffeaed;
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		margin: 0 26px 18px;
		max-height: 238px;
		overflow: auto;
		padding: 3px;
	}
	.chips.solo {
		margin-top: 16px;
	}
	.chips:has(.chip:nth-child(12)) {
		/* Leave room for the plot when comparing an entire division. */
		max-height: 127px;
		scrollbar-width: thin;
		scrollbar-color: var(--scrollbar) transparent;
	}
	.chip {
		display: flex;
		align-items: center;
		gap: 9px;
		border: 1px solid var(--border);
		padding: 8px 10px;
		border-radius: 7px;
		font-size: 13px;
		font-weight: 500;
		text-align: left;
		max-width: 100%;
		overflow-wrap: anywhere;
	}
	.chip:hover,
	.chip:focus-visible {
		border-color: var(--color);
	}
	.chip-content,
	.chip-values {
		display: flex;
		align-items: baseline;
		column-gap: inherit;
	}
	.chip-content {
		flex: auto;
		flex-wrap: wrap;
		justify-content: space-between;
		row-gap: 5px;
	}
	.chip-name,
	.unavailable,
	.chip b {
		padding-block: var(--half-leading);
	}
	.chip .delta {
		/* Keep the plot still when the sign or number of digits changes. */
		min-width: calc(7ch + 10px);
		font-size: 12px;
		white-space: nowrap;
		text-align: center;
		padding: calc(2px + var(--half-leading)) 5px;
		margin: -2px 0;
	}
	.dot {
		background: var(--color);
		height: 10px;
		width: 10px;
		border-radius: 50%;
		flex-shrink: 0;
	}
	.chip b {
		font-weight: 600;
		white-space: nowrap;
		text-align: right;
	}
	.unavailable {
		color: var(--muted);
		font-weight: 400;
	}
	@media (max-width: 700px) {
		.chips {
			margin: 0 11px 10px;
			gap: 6px;
		}
		.chip {
			font-size: 12px;
			gap: 6px;
			padding: 7px;
			width: 100%;
		}
	}
	.plot {
		margin: 0 22px 22px 15px;
		position: relative;
	}
	.plot svg {
		width: 100%;
		height: 100%;
		display: block;
		overflow: visible;
	}
	text {
		fill: var(--muted);
		font-size: 12px;
		font-weight: 450;
		font-variant-numeric: tabular-nums;
	}
	.over {
		fill: var(--blue);
		font-weight: 650;
	}
	.hit {
		position: absolute;
		inset-block: 0;
		cursor: crosshair;
		border-radius: 5px;
	}
	.tooltip {
		position: absolute;
		transform: translateX(-50%);
		font-size: 12px;
		text-align: center;
		pointer-events: none;
		box-shadow: 0 4px 10px #10234422;
		background: var(--navy);
		color: white;
		padding: calc(10px + var(--half-leading)) 12px;
		border-radius: 8px;
		white-space: nowrap;
	}
	.tooltip b {
		display: block;
		margin-top: 4px;
		font-size: 14px;
	}
	.empty {
		text-align: center;
		padding: 75px 30px;
	}
	.empty strong {
		display: block;
		font-size: 20px;
		letter-spacing: -0.4px;
	}
	.empty p {
		padding-block: var(--half-leading);
		font-size: 14px;
		color: var(--muted);
	}
	@media (max-width: 700px) {
		.controls {
			padding: 0 14px;
		}
		.metrics {
			gap: 16px;
		}
		.metrics button {
			font-size: 14px;
			height: 55px;
		}
		.summary {
			padding: 18px 16px 14px;
		}
		.reading,
		.comparison {
			gap: 6px;
		}
		strong {
			font-size: 27px;
		}
		.delta {
			margin-left: 1px;
		}
		.vs,
		.delta {
			font-size: 12px;
		}
		.plot {
			margin: 0 12px 13px 10px;
		}
		text {
			font-size: 11px;
		}
	}
	@media (max-width: 370px) {
		.metrics {
			gap: 10px;
		}
		.metrics button {
			font-size: 13px;
		}
		.types button {
			width: 26px;
		}
		.summary p {
			font-size: 12px;
		}
		.reading {
			flex-direction: column;
			align-items: flex-start;
			gap: 5px;
		}
	}
</style>
