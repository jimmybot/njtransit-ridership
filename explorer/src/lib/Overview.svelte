<script lang="ts">
	import type { Snippet } from 'svelte';
	import { resolve } from '$app/paths';
	import Icon from './Icon.svelte';
	import {
		change,
		fullName,
		lineChartUrl,
		lineCode,
		lineId,
		modes,
		number,
		percent,
		type Line,
		type Mode
	} from './transit';

	let {
		lines,
		params,
		isHome,
		overviewModes,
		layout,
		onchart,
		onupdate
	}: {
		lines: Line[];
		params: Pick<URLSearchParams, 'get'>;
		isHome: boolean;
		overviewModes: Mode[];
		layout: Snippet<[Snippet, Snippet]>;
		onchart: (event: MouseEvent, line: Line) => void;
		onupdate: (filters: Record<string, string>) => void;
	} = $props();

	const columns = [
		{ key: 'line', label: 'Line' },
		{ key: 'ridership', label: 'Ridership' },
		{ key: 'ridership-yoy', label: 'Ridership YoY' },
		{ key: 'recovery', label: 'Fare recovery' },
		{ key: 'recovery-yoy', label: 'Fare recovery YoY' }
	] as const;
	type Column = (typeof columns)[number]['key'];

	let years = $derived(lines[0].years.map((y) => y.year).toReversed());
	let year = $derived(years.find((y) => y === Number(params.get('year'))) ?? years[0]);
	let services = $derived(
		overviewModes.length ? lines.filter((line) => overviewModes.includes(line.mode)) : lines
	);
	let modeLabel = $derived(
		overviewModes.length ? overviewModes.map((key) => modes[key]).join(' + ') : 'All modes'
	);
	let divisions = $derived(services.filter((line) => line.kind === 'division'));
	let division = $derived(divisions.find((line) => line.code === params.get('division')));
	let sort = $derived(columns.find(({ key }) => key === params.get('sort'))?.key ?? 'ridership');
	let direction = $derived<'ascending' | 'descending'>(
		params.get('order') === 'asc' ? 'ascending' : 'descending'
	);

	function divisionLabel(group: Line) {
		if (overviewModes.length === 1) return group.name;
		// With no mode selected, the list contains divisions from every mode.
		const name = group.code === 'RIVER' ? 'River LINE' : group.name.replace(/ Light Rail$/, '');
		return `${modes[group.mode]} · ${name}`;
	}

	function sortBy(key: Column, button: HTMLButtonElement) {
		// A sticky header can be clicked hundreds of rows down the table.
		const table = button.closest('table');
		if (table && table.getBoundingClientRect().top < 0) table.scrollIntoView();
		const ascending = key === sort ? direction === 'descending' : key === 'line';
		onupdate({ sort: key, order: ascending ? 'asc' : 'desc' });
	}

	let rows = $derived.by(() => {
		const result = [];
		for (const line of services) {
			// Light rail is reported by system. Other divisions aggregate multiple lines.
			if (line.kind !== (line.mode === 'light_rail' ? 'division' : 'line')) continue;
			if (division && (line.mode !== division.mode || line.division !== division.division))
				continue;
			const current = line.years.find((y) => y.year === year);
			if (!current || (current.trips === null && current.ratio === null)) continue;
			const prior = line.years.find((y) => y.year === year - 1);
			const tripsChange = change(current.trips, prior?.trips, 'trips');
			const recoveryChange = change(current.ratio, prior?.ratio, 'ratio');
			result.push({
				line,
				current,
				tripsChange,
				recoveryChange,
				values: {
					line: lineCode(line),
					ridership: current.trips,
					'ridership-yoy': tripsChange?.delta ?? null,
					recovery: current.ratio,
					'recovery-yoy': recoveryChange?.delta ?? null
				}
			});
		}
		return result.sort((a, b) => {
			const x = a.values[sort];
			const y = b.values[sort];
			if (x === y) return a.values.line.localeCompare(b.values.line);
			if (x === null) return 1;
			if (y === null) return -1;
			return (x < y ? -1 : 1) * (direction === 'ascending' ? 1 : -1);
		});
	});
</script>

{#snippet difference(comparison: ReturnType<typeof change>)}
	{@const delta = comparison?.delta ?? 0}
	<td class={{ grow: delta > 0, fall: delta < 0 }}>{comparison?.label ?? '—'}</td>
{/snippet}

{#snippet filters()}
	<div class="filters">
		<label>
			Fiscal year
			<select
				value={isHome ? '' : year}
				onchange={(event) => {
					const selected = event.currentTarget.value;
					onupdate({ year: isHome && selected === String(years[0]) ? '' : selected });
				}}
			>
				{#if isHome}
					<!-- Show the current year without preselecting it, so choosing it fires change. -->
					<option hidden disabled value="">FY {year}</option>
				{/if}
				{#each years as y (y)}
					<option value={y}>FY {y}</option>
				{/each}
			</select>
		</label>
		<label>
			Division
			<select
				value={isHome ? 'home' : (division?.code ?? '')}
				onchange={(event) => onupdate({ division: event.currentTarget.value })}
			>
				<option value="">All divisions</option>
				{#if isHome}
					<!-- Keep the real All divisions option selectable from the homepage. -->
					<option hidden disabled value="home">All divisions</option>
				{/if}
				{#each divisions as group (group.code)}
					<option value={group.code}>{divisionLabel(group)}</option>
				{/each}
			</select>
		</label>
	</div>
{/snippet}

{#snippet results()}
	<section class="panel content" aria-label="Overview">
		<div class="section-title" aria-live="polite">
			<h2>FY {year} · {division ? divisionLabel(division) : modeLabel}</h2>
			<span>{rows.length} {rows.length === 1 ? 'line' : 'lines'}</span>
		</div>
		<p class="context">
			{#if year === years.at(-1)}
				Year-over-year changes are unavailable for the first fiscal year.
			{:else}
				YoY compares FY {year} with FY {year - 1}. Fare recovery changes use percentage points (pp).
			{/if}
		</p>
		<table aria-label={`FY ${year} ridership and fare recovery by line`}>
			<thead>
				<tr>
					{#each columns as { key, label } (key)}
						<th scope="col" aria-sort={sort === key ? direction : undefined}>
							<button aria-label={label} onclick={(event) => sortBy(key, event.currentTarget)}>
								{key.endsWith('-yoy') ? 'YoY' : label}
								<Icon name={sort === key ? direction : 'sort'} size={15} />
							</button>
						</th>
					{/each}
				</tr>
			</thead>
			<tbody>
				{#each rows as { line, current, tripsChange, recoveryChange } (lineId(line))}
					<tr>
						<th scope="row">
							<a
								class="service"
								href={resolve(lineChartUrl(line))}
								onclick={(event) => onchart(event, line)}
							>
								<span class="code">
									<Icon name={line.mode} size={18} />
									<span>{lineCode(line)}</span>
								</span>
								<div>
									<span class="name">{fullName(line)}</span>
									<span class={['detail', { combined: line.memberCodes }]}>
										<span class="location">
											{modes[line.mode]}
											{line.mode === 'light_rail' ? '' : ' · ' + line.division}
											{line.memberCodes ? ' · ' : ''}
										</span>
										{#if line.memberCodes}Combined{/if}
									</span>
								</div>
							</a>
						</th>
						<td>
							{#if current.status === 'estimated'}<span class="est">Est.</span>{/if}
							{current.trips === null ? '—' : number(current.trips)}
						</td>
						{@render difference(tripsChange)}
						<td>{current.ratio === null ? '—' : percent(current.ratio)}</td>
						{@render difference(recoveryChange)}
					</tr>
				{/each}
			</tbody>
		</table>
		<p class="footnote">
			Each fiscal year ends June 30. A dash means the annual figure or comparison was unavailable.
			{#if rows.some(({ line }) => line.memberCodes)}
				Combined rail figures include both branches or terminals.
			{/if}
		</p>
	</section>
{/snippet}

{@render layout(filters, results)}

<style>
	section {
		container-type: inline-size;
	}
	button,
	.service,
	.code {
		display: flex;
		align-items: center;
	}
	.filters {
		display: grid;
		gap: 16px;
		margin: 18px 16px;
	}
	label {
		display: grid;
		min-width: 0;
		gap: 6px;
		font-size: 13px;
		color: var(--muted);
		font-weight: 500;
	}
	select {
		font: inherit;
		font-size: 13px;
		color: var(--navy);
		background: white;
		border: 1px solid #d6d6d6;
		border-radius: 8px;
		height: 43px;
		padding-inline: 8px;
		width: 100%;
		min-width: 0;
		cursor: pointer;
	}
	select:hover {
		border-color: var(--blue);
	}
	.section-title {
		padding: 22px 22px 10px;
	}
	.section-title span {
		font-size: 13px;
		color: var(--muted);
		white-space: nowrap;
	}
	.context {
		color: var(--muted);
		font-size: 12px;
		line-height: 1.6;
		padding: 0 22px 18px;
	}
	thead {
		position: sticky;
		top: var(--navigation-height, 0);
		z-index: 1;
	}
	tbody {
		/* Don't follow the old first row when sorting moves it down the table. */
		overflow-anchor: none;
	}
	th,
	td {
		padding: 10px 12px;
		vertical-align: middle;
	}
	@container (width > 620px) {
		th:first-child {
			padding-left: 22px;
		}
		th:last-child,
		td:last-child {
			padding-right: 22px;
		}
	}
	td {
		white-space: nowrap;
	}
	thead th {
		padding-block: 0;
		box-shadow:
			inset 0 1px var(--divider),
			inset 0 -1px var(--divider);
	}
	button {
		gap: 5px;
		justify-content: end;
		width: 100%;
		min-height: 46px;
		white-space: nowrap;
	}
	th:first-child button {
		justify-content: start;
	}
	button:hover,
	[aria-sort] button {
		color: var(--blue);
	}
	.service {
		gap: 14px;
		line-height: 1.45;
		overflow-wrap: anywhere;
		color: inherit;
		text-decoration: none;
		border-radius: 4px;
	}
	.service:is(:hover, :focus-visible) .name {
		text-decoration: underline;
		text-underline-offset: 3px;
	}
	.code {
		gap: 8px;
		flex: none;
		width: 13ch;
		font-size: 13px;
		font-weight: 600;
		color: #334965;
	}
	.code span {
		background: var(--control-bg);
		padding: calc(4px + var(--half-leading)) 7px;
		border-radius: 5px;
		white-space: nowrap;
	}
	.detail {
		display: block;
		margin-top: 5px;
		font-size: 12px;
		color: var(--muted);
		font-weight: 400;
	}
	@media (min-width: 861px) and (max-width: 1100px) {
		select {
			font-size: 12px;
		}
	}
	@media (max-width: 860px) {
		.filters {
			grid-template-columns: 1fr minmax(max-content, 2fr);
			gap: 12px;
			margin: 14px 0 0;
		}
	}
	@container (max-width: 800px) {
		.section-title {
			padding: 18px 16px 10px;
		}
		.context {
			padding: 0 16px 14px;
		}
		.service {
			flex-direction: column;
			align-items: start;
			gap: 5px;
		}
		.detail:not(.combined),
		.location {
			position: absolute;
			width: 1px;
			height: 1px;
			overflow: hidden;
			clip-path: inset(50%);
		}
	}
	@container (620px < width <= 800px) {
		th,
		td {
			padding-inline: 8px;
		}
		th:first-child {
			padding-left: 16px;
		}
		th:last-child,
		td:last-child {
			padding-right: 16px;
		}
	}
	@container (max-width: 620px) {
		/* Place each change directly below its metric on narrow screens. */
		table,
		thead,
		tbody {
			display: block;
		}
		tr {
			display: grid;
			grid-template-columns: minmax(0, 1fr) 23% 25%;
			background: white;
			padding: 10px 14px;
			border-bottom: 1px solid var(--divider);
			align-items: center;
			row-gap: 6px;
		}
		thead tr {
			background: var(--surface);
			padding-block: 0;
			row-gap: 0;
			border-top: 1px solid var(--divider);
		}
		tr > :is(th, td) {
			width: auto;
			padding: 0;
			border: 0;
			box-shadow: none;
		}
		tr > :first-child {
			grid-row: 1 / 3;
			padding-right: 6px;
		}
		tr > :nth-child(3) {
			grid-area: 2 / 2;
		}
		tr > :nth-child(5) {
			grid-area: 2 / 3;
		}
		button {
			min-height: 34px;
		}
		td:nth-child(even) {
			align-self: end;
		}
		td:nth-child(odd) {
			align-self: start;
		}
	}
	@media (max-width: 460px) {
		.filters {
			grid-template-columns: 1fr;
			gap: 10px;
		}
	}
	@container (max-width: 550px) {
		.section-title {
			padding-inline: 12px;
		}
		tr {
			padding-inline: 10px;
			grid-template-columns: minmax(0, 1fr) 26% 30%;
		}
		button {
			gap: 2px;
			white-space: normal;
			text-align: right;
		}
		.code {
			font-size: 12px;
			gap: 5px;
		}
		.context {
			font-size: 11px;
			padding-inline: 12px;
		}
		.est {
			display: block;
			margin: 0 0 4px;
		}
	}
	@media (max-width: 365px) {
		select {
			font-size: 12px;
		}
		table {
			font-size: 11px;
		}
	}
</style>
