<script lang="ts">
	import { chartData, chartScale, type ChartType } from './chart';
	import { change, format, tripSummary, type Metric, type Series, type Year } from './transit';
	import Icon from './Icon.svelte';
	import { lineTooltip } from './lineTooltip';

	let {
		lines,
		metric = $bindable(),
		chart = $bindable(),
		onremove
	}: {
		lines: Series[];
		metric: Metric;
		chart: ChartType;
		onremove: (line: Series) => void;
	} = $props();
	let width = $state(790);
	let active = $state<number | null>(null);
	let highlight = $state<string | null>(null);
	const metrics = { trips: 'Ridership', ratio: 'Fare recovery' };
	const keys: Metric[] = ['trips', 'ratio'];
	const charts = [
		{ id: 'line', label: 'Line', name: 'Line chart' },
		{ id: 'stacked', label: 'Stacked', name: 'Stacked chart' },
		{ id: 'indexed', label: 'Indexed', name: 'Indexed chart' }
	] as const;
	const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 2 });
	const formatIndex = (value: number | null) =>
		value === null ? undefined : value.toFixed(1) + '%';
	function tickLabel(n: number) {
		if (indexed) return compact.format(n) + '%';
		return metric === 'trips' ? compact.format(n) : +(n * 100).toFixed(2) + '%';
	}

	let { series, counted, view } = $derived(chartData(lines, metric, chart));
	let indexed = $derived(view === 'indexed');
	let stacked = $derived(view === 'stacked');
	let multi = $derived(lines.length > 1);
	let plotted = $derived(series.filter((item) => item.included));
	const estimateNoteId = $props.id();
	let showEstimateNote = $derived(
		plotted.some(({ line, points }) =>
			metric === 'trips'
				? line.mode === 'bus' && points.some((p) => p.estimate && p.top !== null)
				: line.kind === 'mode' &&
					points.some((p) => p.year === 2026 && p.estimate && p.top !== null)
		)
	);
	let countLabel = $derived(counted.some((line) => line.kind !== 'line') ? 'series' : 'lines');
	let hasOverlap = $derived(!indexed && metric === 'trips' && counted.length < lines.length);
	let showLineChange = $derived(multi && (indexed || metric === 'trips'));
	let commonBase = $derived(
		series.every((item) => item.baseYear === series[0].baseYear) ? series[0].baseYear : undefined
	);

	let grid = $derived(lines[0].years);
	const hasValue = (_: Year, i: number) => plotted.some((item) => item.points[i].top !== null);
	let first = $derived(grid.findIndex(hasValue));
	let last = $derived(grid.findLastIndex(hasValue));
	let start = $derived(Math.max(0, Math.min(first, grid.length - 3)));
	let latest = $derived(grid[last]);
	let plotHeight = $derived(width < 510 ? 175 : 228);
	let left = $derived(width < 510 ? 45 : 58);
	let inner = $derived(Math.max(1, width - left - (width < 510 ? 18 : 32)));
	let values = $derived(plotted.flatMap((item) => item.points.flatMap((p) => p.top ?? [])));
	let scale = $derived(chartScale(values, indexed ? 'index' : metric));
	const yPos = (n: number) => plotHeight - ((n - scale.min) / scale.range) * plotHeight;
	let stepWidth = $derived(inner / (grid.length - start - 1));
	let columns = $derived(
		grid.slice(start).map((record, i) => ({
			year: record.year,
			x: left + stepWidth * i,
			index: start + i,
			available: hasValue(record, start + i)
		}))
	);
	let paths = $derived(
		plotted.map((item) => {
			const points = columns.map(({ year, x, index }) => {
				const { top, bottom, estimate } = item.points[index];
				return { year, x, y: top === null ? null : yPos(top), bottom: yPos(bottom), estimate };
			});
			return { ...item, points, area: stacked ? areaPath(points) : '' };
		})
	);

	// At a missing value, taper the fill to the band below without drawing a zero
	// marker or connecting the line. Leave a gap when the whole year is missing.
	function areaPath(points: { x: number; y: number | null; bottom: number }[]) {
		let path = '';
		let first = 0;
		for (const [i, point] of points.entries()) {
			if (!columns[i].available) {
				first = i + 1;
				continue;
			}
			path += (i === first ? 'M' : 'L') + point.x + ',' + (point.y ?? point.bottom);
			if (!columns[i + 1]?.available) {
				for (let j = i; j >= first; j--) path += 'L' + points[j].x + ',' + points[j].bottom;
				path += 'Z';
			}
		}
		return path;
	}

	let hovered = $derived(columns.findIndex((c) => c.year === active));
	let readIndex = $derived(columns[hovered]?.index ?? last);
	let current = $derived(grid[readIndex]);
	let contributors = $derived(!multi ? current?.contributors : null);
	let readEstimate = $derived(plotted.some((item) => item.points[readIndex]?.estimate));
	let summary = $derived.by(() => {
		if (!latest) return null;
		if (indexed) {
			if (multi) return null;
			const point = series[0].points[readIndex];
			return { value: point.top, count: 1, comparison: point.comparison };
		}
		if (metric === 'trips') return tripSummary(counted, readIndex);
		// Combining fare recovery ratios would require operating costs for each line.
		if (multi) return null;
		const value = current.ratio;
		return { value, count: 1, comparison: change(value, grid[readIndex - 1]?.ratio, 'ratio') };
	});

	type Item = (typeof series)[number];
	type Point = Item['points'][number];
	function chipValue(point: Point) {
		if (point.value === null) return;
		const value = indexed && multi ? formatIndex(point.top) : format(point.value, metric);
		if (value && metric === 'ratio' && point.estimate) return 'Est. ' + value;
		return value;
	}
	// Reserve space for the widest value so scrubbing years never moves the plot.
	let chips = $derived(
		series.map((item) => ({
			...item,
			valueWidth: Math.max(...item.points.map((p) => chipValue(p)?.length ?? 0))
		}))
	);

	function pointText(point: Point, baseYear?: number) {
		if (point.value === null) return 'unavailable';
		const raw = (point.estimate ? 'estimated ' : '') + format(point.value, metric);
		if (!indexed) return raw;
		return point.top === null
			? raw + ', index unavailable'
			: `${raw}, index ${formatIndex(point.top)}, ${point.comparison?.label} vs FY ${baseYear}`;
	}
	function columnLabel(index: number) {
		const labels = plotted.map(
			(s) => (multi ? s.label + ' ' : '') + pointText(s.points[index], s.baseYear)
		);
		return 'FY ' + grid[index].year + ' ' + labels.join(', ');
	}
	function chipLabel(item: Item, point?: Point) {
		const name = 'Remove ' + item.label;
		if (!point) return name;
		if (indexed || point.estimate)
			return `${name}, FY ${point.year} ${pointText(point, item.baseYear)}`;
		if (!item.included) return name + ', included in a selected total';
		if (!point.comparison) return name;
		return `${name}, FY ${point.year} ${pointText(point)} trips, ${point.comparison.label} vs FY ${point.year - 1}`;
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
			{#each charts as { id, name, label } (id)}
				{@const disabled = id === 'stacked' && metric === 'ratio'}
				<button
					title={disabled ? 'Fare recovery ratios cannot be added together' : name}
					aria-label={name}
					aria-pressed={view === id}
					{disabled}
					onclick={() => {
						chart = id;
						active = null;
					}}
				>
					<Icon name={id} size={17} />
					<span>{label}</span>
				</button>
			{/each}
		</div>
	</div>

	{#if latest}
		<div class="summary" aria-live="polite">
			<p class={{ indexed }}>
				{#if indexed}
					{metrics[metric]} index in FY {current.year}{!multi && readEstimate ? ' (estimated)' : ''}
					{#if commonBase}
						<span class="base">FY {commonBase} = 100%</span>
					{/if}
				{:else if metric === 'ratio'}
					Fare recovery ratio in FY {current.year}{!multi && readEstimate ? ' (estimated)' : ''}
				{:else if summary && counted.length > 1 && summary.count < counted.length}
					FY {current.year}
					{readEstimate ? 'estimate' : 'trips'} ({summary.count} of {counted.length}
					{countLabel})
				{:else}
					{readEstimate ? 'Estimated trips' : 'Passenger trips'} in FY {current.year}
					{#if contributors}
						· {contributors}
						{lines[0].mode === 'bus' ? 'routes' : contributors === 1 ? 'line' : 'lines'}
					{/if}
				{/if}
			</p>
			{#if summary}
				<div class="reading">
					<strong>
						{summary.value === null
							? '—'
							: indexed
								? formatIndex(summary.value)
								: format(summary.value, metric)}
					</strong>
					<div class="comparison">
						{@render changeBadge(summary.comparison)}
						<span class="vs">vs FY {commonBase ?? current.year - 1}</span>
					</div>
				</div>
				{#if hasOverlap}
					<p class="overlap">
						{stacked
							? 'Hollow dots mark selections already counted in a total.'
							: 'Trips included in a selected total count only once.'}
					</p>
				{/if}
			{/if}
		</div>
	{/if}
	<div class={['chips', { solo: !latest }]} role="group" aria-label="Selected lines">
		{#each chips as item (item.id)}
			{@const point = item.points[readIndex]}
			<button
				class="chip"
				{@attach lineTooltip(item.line, item.label)}
				aria-label={chipLabel(item, point)}
				style:--color={item.line.color}
				onmouseenter={() => (highlight = item.included ? item.id : null)}
				onmouseleave={() => (highlight = null)}
				onfocus={() => (highlight = item.included ? item.id : null)}
				onblur={() => (highlight = null)}
				onclick={() => {
					highlight = null;
					onremove(item.line);
				}}
			>
				<span class={['dot', { hollow: !item.included }]}></span>
				<span class="chip-content">
					<span class="chip-title">
						<span class="chip-name">{item.label}</span>
						{#if item.baseYear && !commonBase}
							<span class="base">FY {item.baseYear} = 100%</span>
						{/if}
					</span>
					{#if indexed && !item.baseYear && item.points.some((p) => p.value !== null)}
						<span class="unavailable">No positive base</span>
					{:else if item.valueWidth}
						<span class="chip-values">
							<b style:min-width={item.valueWidth + 'ch'}>
								{chipValue(point) ?? '—'}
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
				aria-describedby={showEstimateNote ? estimateNoteId : undefined}
				aria-label={(stacked ? 'Stacked ridership' : metrics[metric] + (indexed ? ' index' : '')) +
					' by fiscal year. ' +
					columns.map((col) => columnLabel(col.index)).join(', ')}
			>
				{#each scale.ticks as tick (tick)}
					{@const reference = indexed && tick === 100}
					<line
						x1={left}
						x2={width - 8}
						y1={yPos(tick)}
						y2={yPos(tick)}
						stroke={reference ? 'var(--muted)' : tick === 0 ? '#d6d6d6' : 'var(--divider)'}
						stroke-dasharray={reference ? '5 4' : undefined}
					/>
					<text class={{ reference }} x={left - 12} y={yPos(tick)} dy="0.5cap" text-anchor="end">
						{tickLabel(tick)}
					</text>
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
				{#each paths as item (item.id)}
					<g data-line={item.id} opacity={highlight && highlight !== item.id ? 0.16 : 1}>
						{#if item.area}
							<path d={item.area} fill={item.line.color} fill-opacity=".28" />
						{/if}
						{#each item.points as point, i (point.year)}
							{@const prev = item.points[i - 1]}
							{#if point.y !== null && prev && prev.y !== null}
								<line
									x1={prev.x}
									y1={prev.y}
									x2={point.x}
									y2={point.y}
									stroke={item.line.color}
									stroke-width="3"
									stroke-linecap="round"
									stroke-dasharray={point.estimate ? '0 6' : undefined}
								/>
							{/if}
						{/each}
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
					</g>
				{/each}
			</svg>
			{#each columns as point (point.year)}
				<button
					class="hit"
					aria-label={columnLabel(point.index)}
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
				{@const point = paths[0].points[hovered]}
				{@const reading = series[0].points[readIndex]}
				<div
					class="tooltip"
					style:left={Math.max(90, Math.min(width - 90, point.x)) + 'px'}
					style:top={((point.y ?? plotHeight) > 72
						? (point.y ?? plotHeight) - 62
						: (point.y ?? 0) + 34) + 'px'}
				>
					FY {point.year}
					{reading.estimate ? '(estimated)' : ''}
					<b>
						{#if point.y === null}
							Unavailable
						{:else if indexed}
							{formatIndex(reading.top)} · {reading.comparison?.label}
						{:else}
							{format(reading.value!, metric) + (metric === 'trips' ? ' trips' : ' recovery')}
						{/if}
					</b>
				</div>
			{/if}
		</div>
		{#if showEstimateNote}
			<p class="footnote" id={estimateNoteId}>
				{#if metric === 'trips'}
					* Dotted lines mark FY 2021 and FY 2022 bus ridership estimates based on 12 months of
					daily averages.
				{:else}
					* Dotted lines show FY 2026 estimates using the FY 2025 percentage-point gap between board
					and OPRA figures.
				{/if}
			</p>
		{/if}
	{:else if indexed && series.some((s) => s.points.some((p) => p.value !== null))}
		<div class="empty">
			<strong>No positive base year</strong>
			<p>The index needs a value above zero. Choose Line to see the reported values.</p>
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
	.panel {
		container-type: inline-size;
	}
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
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 5px;
		padding: 0 10px;
		height: 32px;
		font-size: 13px;
		font-weight: 550;
		color: var(--muted);
		border-radius: 5px;
	}
	.types button[aria-pressed='true'] {
		background: white;
		color: var(--blue);
		box-shadow: 0 1px 4px #0000001f;
	}
	.types button:enabled:hover {
		color: var(--blue);
	}
	.types button:disabled {
		opacity: 0.55;
		cursor: not-allowed;
	}
	@container (455px < width <= 590px) {
		.types button :global(svg) {
			display: none;
		}
	}
	@container (max-width: 590px) {
		.types button {
			padding: 0 7px;
		}
		.metrics {
			gap: 16px;
		}
	}
	@container (max-width: 455px) {
		.controls {
			display: block;
			border-bottom: none;
		}
		.metrics {
			border-bottom: 1px solid var(--border);
		}
		.metrics button {
			flex: 1;
		}
		.types {
			margin-top: 12px;
		}
		.types button {
			flex: 1;
			height: 35px;
		}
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
	.base {
		display: inline-block;
		white-space: nowrap;
		font-size: 12px;
		color: var(--muted);
		font-weight: 450;
		padding-block: var(--half-leading);
	}
	.summary .indexed {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 5px 12px;
	}
	.chip-title {
		display: grid;
		gap: 3px;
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
	.hollow {
		background: white;
		border: 2px solid var(--color);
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
	.footnote {
		border-top: 1px solid var(--divider);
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
	.over,
	.reference {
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
