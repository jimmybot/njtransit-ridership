<script lang="ts">
	import Icon from './Icon.svelte';
	import { lineTooltip } from './lineTooltip';
	import {
		change,
		csv,
		number,
		percent,
		shortLabel,
		type Series,
		type Metric,
		type Year
	} from './transit';

	let { lines, metric }: { lines: Series[]; metric: Metric } = $props();
	let first = $derived(lines[0]);
	let multi = $derived(lines.length > 1);
	let title = $derived(
		!multi ? 'Annual data' : metric === 'trips' ? 'Annual ridership' : 'Annual fare recovery'
	);
	let filename = $derived(
		multi
			? 'njtransit-comparison.csv'
			: `njtransit-${first.mode}-${first.code.replace('/', '-')}.csv`
	);

	function coveredMonths(year: Year) {
		const names = [
			'Jul',
			'Aug',
			'Sep',
			'Oct',
			'Nov',
			'Dec',
			'Jan',
			'Feb',
			'Mar',
			'Apr',
			'May',
			'Jun'
		];
		return names
			.filter((_, i) => {
				const month = ((i + 6) % 12) + 1;
				const date = `${year.year - Number(month >= 7)}-${String(month).padStart(2, '0')}`;
				return !year.missing?.includes(date);
			})
			.join(', ');
	}
</script>

{#snippet trips(year: Year)}
	{#if year.trips !== null}
		{#if year.status === 'estimated'}<span class="est">Est.</span>{/if}
		{number(year.trips)}
	{:else if year.partial !== null}
		<details>
			<summary><span>{year.months} mo. only</span><Icon name="down" size={14} /></summary>
			<div>{number(year.partial)} est. trips<br />{coveredMonths(year)}</div>
		</details>
	{:else}—{/if}
{/snippet}

{#snippet recovery(year: Year)}
	{#if year.ratioEstimated}<span class="est">Est.</span>{/if}
	{year.ratio === null ? '—' : percent(year.ratio)}
{/snippet}

<section class="panel history">
	<div class="section-title">
		<h2>{title}</h2>
		<a download={filename} href={`data:text/csv;charset=utf-8,${encodeURIComponent(csv(lines))}`}>
			<Icon name="download" size={16} /><span>Download CSV</span>
		</a>
	</div>
	<div class="scroll">
		<table class={{ multi }} aria-label={title}>
			<thead>
				<tr>
					<th scope="col">Fiscal year</th>
					{#if multi}
						{#each lines as line (line.mode + line.code)}
							{@const label = shortLabel(line)}
							<th scope="col">
								<span class="column" {@attach lineTooltip(line, label)}>
									<i style:background={line.color}></i><span>{label}</span>
								</span>
							</th>
						{/each}
					{:else}
						<th scope="col">Ridership</th>
						<th scope="col">YoY change</th>
						<th scope="col">Fare recovery</th>
					{/if}
				</tr>
			</thead>
			<tbody>
				{#each first.years.toReversed() as year, i (year.year)}
					{@const index = first.years.length - 1 - i}
					<tr>
						<th scope="row">FY {year.year}</th>
						{#if multi}
							{#each lines as line (line.mode + line.code)}
								{@const item = line.years[index]}
								<td>
									{#if metric === 'trips'}
										{@render trips(item)}
									{:else}
										{@render recovery(item)}
									{/if}
								</td>
							{/each}
						{:else}
							{@const diff = change(year.trips, first.years[index - 1]?.trips, 'trips')}
							<td>{@render trips(year)}</td>
							<td class={{ grow: diff && diff.delta > 0, fall: diff && diff.delta < 0 }}>
								{diff?.label ?? '—'}
							</td>
							<td>{@render recovery(year)}</td>
						{/if}
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
	<p class="footnote">
		Each fiscal year ends June 30. A dash means the figure was unavailable.
		{#if !multi}Year-over-year change compares passenger trips.{/if}
		{#if (!multi || metric === 'ratio') && lines.some((line) => line.kind === 'mode')}
			Mode totals show fare recovery excluding overhead. See About for how we estimated FY 2026.
		{/if}
		{#if metric === 'trips' && lines.some((line) => line.mode === 'bus' && line.kind !== 'line')}
			FY 2026 bus totals cover fewer contract routes than FY 2025.
		{/if}
		{#if metric === 'trips' && lines.some((line) => line.mode === 'rail')}
			The rail source changes from eight groups to eleven lines in FY 2023, which affects
			year-over-year comparisons.
		{/if}
		{#if metric === 'trips' && lines.some((line) => line.memberCodes)}
			NJ Transit reported the combined totals through FY 2022. For later years, the explorer adds
			the two line counts in each group.
		{/if}
		{#if metric === 'ratio' && lines.some((line) => line.memberCodes)}
			NJ Transit reported combined fare recovery through FY 2025. The FY 2026 budget figure was a
			projection and is excluded.
		{/if}
	</p>
</section>

<style>
	.section-title a {
		flex-shrink: 0;
	}
	.scroll {
		overflow-x: auto;
		scrollbar-color: var(--scrollbar) transparent;
		scrollbar-width: thin;
	}
	.multi {
		table-layout: auto;
	}
	.multi th,
	.multi td {
		width: auto;
	}
	.multi th:first-child {
		position: sticky;
		left: 0;
		white-space: nowrap;
		border-right: 1px solid var(--border);
	}
	.multi tbody th {
		background-color: white;
	}
	.multi tr:hover th[scope='row'] {
		background-color: var(--hover-bg);
	}
	.multi td {
		white-space: nowrap;
	}
	.multi details div {
		white-space: normal;
	}
	.column {
		display: inline-flex;
		align-items: center;
		gap: 7px;
		max-width: 24ch;
	}
	.column i {
		height: 9px;
		width: 9px;
		flex-shrink: 0;
		border-radius: 50%;
	}
	@media (max-width: 560px) {
		.multi th,
		.multi td {
			padding-inline: 10px;
		}
		.multi th:first-child {
			white-space: normal;
			min-width: 73px;
		}
		.multi td {
			min-width: 104px;
		}
		.multi .est {
			display: block;
			margin: 0;
		}
		.column {
			max-width: 19ch;
		}
	}
	@media (max-width: 365px) {
		table {
			font-size: 11px;
		}
		.section-title h2 {
			font-size: 15px;
		}
	}
</style>
