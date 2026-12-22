<script lang="ts">
	import { onMount, type Snippet } from 'svelte';
	import { MediaQuery, SvelteURLSearchParams } from 'svelte/reactivity';
	import { goto } from '$app/navigation';
	import { asset, resolve } from '$app/paths';
	import { page } from '$app/state';
	import { modeKeys, modeSections, overviewPath, parseOverviewModes } from '../../params.js';
	import type { PageProps } from './$types';
	import {
		modes,
		fullName,
		lineChartUrl,
		lineCode,
		lineId,
		percent,
		seriesColor,
		shortBusName,
		type Mode,
		type Line,
		type Metric
	} from '#lib/transit.js';
	import AnnualData from '#lib/AnnualData.svelte';
	import { chartView, type ChartType } from '#lib/chart.js';
	import DivisionIcon from '#lib/DivisionIcon.svelte';
	import DivisionLines from '#lib/DivisionLines.svelte';
	import Icon from '#lib/Icon.svelte';
	import Overview from '#lib/Overview.svelte';
	import Trend from '#lib/Trend.svelte';
	import './explorer.css';

	let { data }: PageProps = $props();
	const appName = 'NJ Ridership Explorer';
	const mobile = new MediaQuery('(max-width: 860px)');
	const timetableArt = {
		bus: asset('timetables/bus.svg'),
		rail: asset('timetables/rail.svg'),
		light_rail: asset('timetables/light-rail.svg')
	};
	const searches = $state<Record<Mode, string>>({ bus: '', rail: '', light_rail: '' });
	let menuButton: HTMLButtonElement;
	let search: HTMLInputElement;

	let byId = $derived(new Map(data.lines.map((line) => [lineId(line), line])));
	let currentUrl = $derived(page.shallow?.url ?? page.url);
	let section = $derived((page.shallow ?? page).params?.section ?? '');
	let isHome = $derived(section === '');
	let isOverview = $derived(
		section === 'overview' ||
			section.startsWith('overview/') ||
			(section === 'about' && page.state.aboutFromOverview)
	);
	let overviewControls = $derived(isOverview || (isHome && !mobile.current));
	let params = $derived(currentUrl.searchParams);
	let isPath = $derived(section === 'chart/path' || section === 'overview/path');
	let metric = $derived<Metric>(params.get('metric') === 'fare-recovery' ? 'ratio' : 'trips');
	let chart = $derived.by((): ChartType => {
		const type = params.get('chart');
		if (type === 'indexed' || type === 'stacked') return type;
		// Fare recovery shows Line, but switching back to Ridership restores Stacked.
		if (!type && metric === 'ratio' && page.state.stackedRidership) return 'stacked';
		return 'line';
	});
	let picks = $derived.by(() => {
		const raw = !isOverview && params.get('lines');
		if (!raw) return [];
		// Some shared Markdown links retain the escape before &chart or &metric.
		const ids = new Set(
			raw
				.replace(/\\$/, '')
				.split(',')
				.map((id) => id.trim())
		);
		return [...ids]
			.filter((id) => byId.has(id))
			.map((id, i) => ({ id, color: page.state.lineColors?.[i] ?? seriesColor(i) }));
	});
	let selected = $derived(picks.map(({ id, color }) => ({ ...byId.get(id)!, color })));
	let sectionMode = $derived(modeKeys.find((key) => modeSections[key] === section));
	let mode = $derived(sectionMode ?? page.state.selectorMode ?? selected.at(-1)?.mode ?? 'bus');
	let chartStart = $derived(mobile.current ? modeSections[mode] : 'chart');
	let otherView = $derived(
		isHome ? 'overview' : page.state.otherView || (isOverview ? chartStart : 'overview')
	);
	let query = $derived(searches[mode]);
	let selectorLabel = $derived(overviewControls ? 'Overview filters' : 'Select lines');
	// Shared links and reloads open the results. Only in-app navigation opens a
	// picker over an existing chart or table.
	let selectorVisible = $derived(
		mobile.current &&
			((!!page.shallow && !!page.state.selecting) ||
				section === 'chart/path' ||
				((section === 'chart' || !!sectionMode) && !selected.length))
	);
	let overviewModes = $derived.by(() => {
		// The full-screen picker shows which modes Done will include in the unfiltered table.
		if (selectorVisible && section === 'overview') return modeKeys;
		return section.startsWith('overview/')
			? parseOverviewModes(section.slice('overview/'.length))
			: [];
	});
	let lines = $derived(data.lines.filter((l) => l.mode === mode));
	let modeTotal = $derived(
		lines.find((l) => l.kind === 'mode')?.years.findLast((y) => y.trips !== null && y.months === 12)
	);
	let colors = $derived(new Map(picks.map(({ id, color }) => [id, color])));
	let divisions = $derived(
		selected
			.filter((item) => item.kind === 'division')
			.map((division) => ({
				division,
				members: data.lines.filter(
					(line) =>
						line.kind === 'line' &&
						line.mode === division.mode &&
						line.division === division.division
				)
			}))
			.filter(({ members }) => members.length > 0)
	);
	let selectedModes = $derived(
		modeKeys.filter((key) => selected.some((line) => line.mode === key))
	);
	onMount(() => {
		// Normalize shared settings without adding a history entry.
		if (isOverview) return;
		if (params.has('metric') || params.has('chart') || (!selected.length && params.has('lines'))) {
			void updateView({ replace: true });
		}
	});
	const itemNames = { bus: 'Route', rail: 'Line', light_rail: 'Division' };
	let label = $derived(itemNames[mode]);
	let filtered = $derived.by(() => {
		const q = query.toLowerCase().trim();
		const matches = lines.filter((l) =>
			[lineCode(l), l.name, fullName(l), aliases(l)].join(' ').toLowerCase().includes(q)
		);
		return [
			{ label: 'Totals', items: matches.filter((l) => l.kind !== 'line') },
			{
				label: mode === 'bus' ? 'Bus routes' : modes[mode] + ' lines',
				items: matches.filter((l) => l.kind === 'line')
			}
		].filter((group) => group.items.length);
	});

	function divisionShare(line: Line) {
		if (line.kind !== 'division' || !modeTotal?.trips) return;
		const trips = line.years.find((y) => y.year === modeTotal.year)?.trips;
		if (trips == null) return;
		const fraction = trips / modeTotal.trips;
		return {
			fraction,
			description: `${percent(fraction)} of FY ${modeTotal.year} ${modes[mode].toLowerCase()} trips`
		};
	}

	function aliases(line: Line) {
		if (line.mode === 'bus' && line.kind === 'line') return shortBusName(line);
		const other: Record<string, string> = {
			'11000': 'N.E.C.',
			'13000': 'N.J.C.L.',
			'18000': 'ACL',
			NLR: 'City Subway',
			'MNE-ALL': 'Morristown MNEG',
			'MOBO-ALL': 'Boonton Montclair Hoboken New York',
			'16510/16530': 'Boonton Montclair',
			'16550': 'Boonton Montclair'
		};
		return other[line.code] ?? '';
	}

	function switchMode(next: Mode | 'path') {
		if (overviewControls) {
			// PATH has a preview but no rows to combine with other modes.
			if (next === 'path') {
				updateOverview({ division: '' }, isPath ? 'overview' : 'overview/path');
				return;
			}
			const active = overviewModes.includes(next)
				? overviewModes.filter((key) => key !== next)
				: [...overviewModes, next];
			updateOverview({ division: '' }, overviewPath(active));
			return;
		}
		if (next === 'path') {
			void updateView({ nextSection: 'chart/path' });
			return;
		}
		searches[next] = '';
		void updateView({ nextSection: modeSections[next] });
	}

	// Each tab has its own shareable URL. Remember the other tab in browser history.
	function switchView(event: MouseEvent, line?: Line) {
		if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0)
			return;
		event.preventDefault();
		if (line) searches[line.mode] = '';
		void goto(resolve(line ? lineChartUrl(line) : otherView), {
			shallow: true,
			reset: !mobile.current || !!line,
			persistState: true,
			state: {
				// A line link opens a fresh chart, even if the picker was open on mobile.
				...(line ? {} : page.state),
				selecting: mobile.current && !line,
				otherView: isHome ? chartStart : section + currentUrl.search + currentUrl.hash,
				previousUrl: currentUrl.href
			}
		});
	}

	function dialogVisible(visible: boolean) {
		return (element: HTMLDialogElement) => {
			if (visible && !element.open) {
				element.showModal();
				element.querySelector<HTMLButtonElement>('.menu-toggle')?.focus();
			}
			if (!visible && element.open) {
				element.close();
				// The tab or welcome button that opened the picker may no longer exist.
				if (element.id === 'line-selector') menuButton.focus({ preventScroll: true });
			}
		};
	}

	async function openSelector() {
		if (isOverview) return updateOverview({}, section, true);
		await updateView({
			nextSection: isHome ? chartStart : modeSections[mode],
			selecting: mobile.current
		});
		if (!mobile.current) search.focus();
	}

	function closeSelector(event: Event) {
		// Let navigation close the dialog and restore focus, including on Escape.
		event.preventDefault();
		if (isOverview) {
			if (previousUrl() === currentUrl.href) history.back();
			else updateOverview({}, section, false);
			return;
		}
		void updateView({
			nextSection: selected.length ? 'chart' : '',
			selecting: false,
			replace: true,
			reusePrevious: true
		});
	}

	function closeAbout() {
		if (page.state.previousUrl && page.state.previousUrl === previousUrl()) {
			history.back();
		} else {
			void updateView({ nextSection: selected.length ? 'chart' : '', replace: true });
		}
	}

	function previousUrl() {
		const nav = window.navigation;
		// Older browsers can only check the previous URL recorded by the explorer.
		if (!nav?.currentEntry) return page.state.previousUrl;
		return nav.entries()[nav.currentEntry.index - 1]?.url;
	}

	function updateOverview(
		filters: Record<string, string>,
		nextSection = isHome ? 'overview' : section,
		selecting = selectorVisible
	) {
		const next = new SvelteURLSearchParams(currentUrl.search);
		for (const key of ['lines', 'metric', 'chart', 'mode']) next.delete(key);
		for (const [key, value] of Object.entries(filters)) {
			if (value) next.set(key, value);
			else next.delete(key);
		}
		const query = next.size ? '?' + next.toString() : '';
		// Show the first results without taking keyboard focus away from the sticky filters.
		if (!mobile.current && nextSection !== 'about' && !filters.sort) window.scrollTo(0, 0);
		// Keep the entire mobile filter edit in one history entry.
		const replace = selectorVisible && nextSection !== 'about';
		void goto(resolve(nextSection + query + currentUrl.hash), {
			shallow: true,
			replace,
			persistState: true,
			state: {
				...page.state,
				otherView: isHome ? chartStart : page.state.otherView,
				selecting,
				previousUrl: replace ? page.state.previousUrl : currentUrl.href,
				aboutFromOverview: nextSection === 'about'
			}
		});
	}

	function updateView({
		nextSection = section,
		selecting = selectorVisible,
		selection = picks,
		nextMetric = metric,
		nextChart = chart,
		replace = false,
		reusePrevious = false
	} = {}) {
		const other = new SvelteURLSearchParams(currentUrl.search);
		for (const key of ['lines', 'metric', 'chart']) other.delete(key);
		// Encode each ID separately to keep the commas readable in shared links.
		const ids = selection.map(({ id }) => encodeURIComponent(id)).join(',');
		const view = chartView(nextMetric, nextChart);
		const search = [
			other.toString(),
			ids && `lines=${ids}`,
			nextMetric === 'ratio' && 'metric=fare-recovery',
			view !== 'line' && `chart=${view}`
		]
			.filter(Boolean)
			.join('&');
		const hash = currentUrl.hash;
		const href = resolve(`${nextSection}${search ? `?${search}` : ''}${hash}`);
		if (currentUrl.href === currentUrl.origin + href && selecting === selectorVisible) return;
		if (reusePrevious && previousUrl() === currentUrl.origin + href) {
			history.back();
			return;
		}
		return goto(href, {
			shallow: true,
			replace,
			// History preserves colors after removals. A new tab assigns colors in URL order.
			state: {
				...page.state,
				otherView: isHome ? 'overview' : page.state.otherView,
				selectorMode: mode,
				selecting,
				previousUrl: replace ? page.state.previousUrl : currentUrl.href,
				lineColors: selection.map(({ color }) => color),
				stackedRidership: nextChart === 'stacked' && view === 'line'
			},
			persistState: true
		});
	}

	function toggle(items: Line | Line[]) {
		const ids = (Array.isArray(items) ? items : [items]).map(lineId);
		const missing = ids.filter((id) => !colors.has(id));
		if (!missing.length) {
			const removed = new Set(ids);
			void updateView({
				selection: picks.filter((pick) => !removed.has(pick.id)),
				reusePrevious: true
			});
			return;
		}

		// Fill unused colors in order and add the whole batch in one history entry.
		const used = new Set(colors.values());
		let index = 0;
		const additions = missing.map((id) => {
			while (used.has(seriesColor(index))) index++;
			return { id, color: seriesColor(index++) };
		});
		void updateView({ selection: [...picks, ...additions] });
	}

	function clearAll() {
		void updateView({ selection: [] });
		searches[mode] = '';
	}
</script>

<svelte:head>
	<title>{appName}</title>
	<meta
		name="description"
		content="Chart & compare ridership & fare recovery across NJ Transit bus, rail, and light rail lines."
	/>
</svelte:head>

{#snippet masthead()}
	<header class="mast">
		<div class="wrap mast-inner">
			<a class="brand" href={resolve('')} aria-label={appName}>
				<svg viewBox="0 0 44 28" aria-hidden="true" width="41" height="28">
					<path d="M0 27 14 1h9L9 27" fill="#ff863b" />
					<path d="M11 27 25 1h9L20 27" fill="#d575be" />
					<path d="M22 27 36 1h8L30 27" fill="#57acff" />
				</svg>
				<div>
					<h1>{appName}</h1>
					<p class="tagline">Tracking transit ridership in the Garden State</p>
				</div>
			</a>
			<a
				class="github"
				href="https://github.com/jimmybot/njtransit-ridership"
				aria-label="GitHub repository"
			>
				<Icon name="github" size={22} />
			</a>
			<button
				class="about"
				onclick={() =>
					isOverview ? updateOverview({}, 'about') : updateView({ nextSection: 'about' })}
			>
				<Icon name="info" /><span>About</span>
			</button>
		</div>
	</header>
{/snippet}

{#snippet pickTitle(selecting: boolean)}
	{#snippet tab(name: string, current: boolean)}
		{#if !current}
			<a href={resolve(otherView)} onclick={switchView}>{name}</a>
		{:else if selecting && !isHome}
			<h2 aria-current="page">{name}</h2>
		{:else}
			<a
				href={resolve(
					(isHome ? chartStart : isOverview ? section : modeSections[mode]) + currentUrl.search
				)}
				onclick={(event) => {
					event.preventDefault();
					void openSelector();
				}}
				aria-current={isHome ? undefined : 'page'}
			>
				{name}
			</a>
		{/if}
	{/snippet}

	<div class="pick-title">
		{#if mobile.current}
			<button
				{@attach (element: HTMLButtonElement) => {
					if (!selecting) menuButton = element;
				}}
				class="menu-toggle"
				aria-label={selectorLabel}
				aria-controls="line-selector"
				aria-expanded={selecting}
				onclick={selecting ? closeSelector : openSelector}
			>
				<Icon name={selecting ? 'close' : 'menu'} size={24} />
			</button>
		{/if}
		<nav class="view-tabs" aria-label="Explorer view">
			{@render tab('Overview', !!isOverview)}
			{@render tab('Select lines', !isOverview)}
		</nav>
		{#if mobile.current && selecting}
			<button class="done" onclick={closeSelector}><span>Done</span></button>
		{/if}
	</div>
{/snippet}

{#snippet pathPreview(inPicker = false)}
	<section class={['no-lines', { 'panel content': !inPicker }]} aria-live="polite">
		<img
			class="timetable"
			src={asset('timetables/path.svg')}
			alt="PATH train 5584 bound for Newark"
		/>
		<h2>Coming soon...</h2>
	</section>
{/snippet}

{#snippet selector(options: Snippet)}
	<aside class={['panel', { 'line-picker': !overviewControls }]} aria-label={selectorLabel}>
		{@render pickTitle(true)}
		<div class="modes" role="group" aria-label="Transit mode">
			{#each modeKeys as key (key)}
				<button
					aria-pressed={!isPath && (overviewControls ? overviewModes.includes(key) : mode === key)}
					onclick={() => switchMode(key)}
				>
					<Icon name={key} size={19} /><span>{modes[key]}</span>
				</button>
			{/each}
			<button aria-pressed={isPath} onclick={() => switchMode('path')}>
				<Icon name="path" size={19} /><span>PATH</span>
			</button>
		</div>
		{#if isPath && mobile.current}
			{@render pathPreview(true)}
		{:else if !isPath}
			{@render options()}
		{/if}
	</aside>
{/snippet}

{#snippet lineOptions()}
	<div class="search-row">
		{#if selected.length}
			<button class="clear-all" onclick={clearAll}>
				<Icon name="clear" size={16} /><span>Clear all</span>
			</button>
		{/if}
		<div class="search">
			<Icon name="search" size={19} />
			<input
				{@attach (element: HTMLInputElement) => {
					search = element;
				}}
				type="search"
				aria-label={mode === 'light_rail' ? 'Search light rail divisions' : 'Search lines'}
				placeholder={label + ' or total'}
				bind:value={searches[mode]}
				onkeydown={(event) => {
					if (event.key === 'Enter' && filtered.length) toggle(filtered[0].items[0]);
				}}
			/>
			{#if query}<button
					aria-label="Clear search"
					onclick={() => {
						searches[mode] = '';
						search.focus();
					}}
				>
					<Icon name="close" size={16} />
				</button>{/if}
		</div>
	</div>
	{#key mode + query}
		<div class={['lists', { 'light-rail': mode === 'light_rail' }]}>
			{#each filtered as group (group.label)}
				<div class="list-heading">
					<span>{group.label}</span>
					<span class="count">{group.items.length}</span>
				</div>
				{#each group.items as line (line.code)}
					{@const color = colors.get(lineId(line))}
					{@const share = divisionShare(line)}
					<button
						class={['route', { aggregate: line.kind !== 'line' }]}
						aria-pressed={!!color}
						aria-describedby={share ? `share-${line.code}` : undefined}
						style:--series={color}
						onclick={() => toggle(line)}
					>
						{#if share}
							<DivisionIcon {...share} />
							<span hidden id={`share-${line.code}`}>{share.description}</span>
						{:else if line.kind !== 'line'}
							<Icon name="mode" size={19} filled={line.kind === 'mode'} />
						{:else}
							<span class={['badge', { rail: mode === 'rail' }]}>
								<span>{lineCode(line)}</span>
							</span>
						{/if}
						<span>{fullName(line)}</span>
						<span class="checkmark">
							{#if color}<Icon name="check" size={14} />{/if}
						</span>
					</button>
				{/each}
			{:else}
				<p class="no-match">No matching {label.toLowerCase()}s.</p>
			{/each}
		</div>
	{/key}
{/snippet}

{#snippet layout(options: Snippet, results: Snippet)}
	{#if mobile.current}
		<dialog
			id="line-selector"
			aria-label={selectorLabel}
			{@attach dialogVisible(selectorVisible)}
			oncancel={closeSelector}
		>
			{@render masthead()}
			{@render selector(options)}
		</dialog>
	{/if}

	<main class="wrap">
		{#if mobile.current}
			{@render pickTitle(false)}
		{:else}
			{@render selector(options)}
		{/if}
		{#if isHome}
			{@render welcome()}
		{:else if isPath}
			{@render pathPreview()}
		{:else}
			{@render results()}
		{/if}
	</main>
{/snippet}

{#snippet chartResults()}
	<div class="content">
		{#if selected.length}
			<div class="above-trend">
				{#if divisions.length}
					<div class="division-lists">
						{#each divisions as { division, members } (lineId(division))}
							<DivisionLines {division} {members} {colors} ontoggle={toggle} />
						{/each}
					</div>
				{/if}
				<div class="timetables">
					{#each selectedModes as key (key)}
						<img class="timetable" src={timetableArt[key]} alt="" />
					{/each}
				</div>
			</div>
			<Trend
				lines={selected}
				bind:metric={() => metric, (nextMetric) => updateView({ nextMetric })}
				bind:chart={() => chart, (nextChart) => updateView({ nextChart })}
				onremove={toggle}
			/>
			<AnnualData lines={selected} {metric} />
		{:else}
			{@render welcome()}
		{/if}
	</div>
{/snippet}

{#snippet welcome()}
	<section class="panel no-lines" aria-live="polite">
		<img class="timetable" src={timetableArt[isHome ? data.welcomeMode : mode]} alt="" />
		{#if isHome}
			<div class="start-options">
				<a href={resolve(otherView)} onclick={switchView}>
					Go to Overview <Icon name="table" size={20} />
				</a>
				<span>or</span>
				<button aria-controls={mobile.current ? 'line-selector' : undefined} onclick={openSelector}>
					Select a line <Icon name="line" size={20} />
				</button>
			</div>
			<p>
				NJ mass transit ridership and fare recovery data at a glance<br />
				<Icon name="table" size={17} /> Compare across lines <span>in a single year or</span><br />
				<Icon name="line" size={17} /> Chart trends over time
			</p>
		{:else}
			<h2>Select a line to start</h2>
			<p>
				<Icon name="line" size={17} /> Chart and compare ridership across NJ Transit bus, rail, and light
				rail lines.
			</p>
		{/if}
	</section>
{/snippet}

{@render masthead()}
{#if overviewControls}
	<Overview
		lines={data.lines}
		{params}
		{isHome}
		{overviewModes}
		{layout}
		onchart={switchView}
		onupdate={updateOverview}
	/>
{:else}
	{@render layout(lineOptions, chartResults)}
{/if}

<dialog
	{@attach dialogVisible(section === 'about')}
	oncancel={closeAbout}
	aria-labelledby="notes-title"
>
	<div class="section-title">
		<h2 id="notes-title">About</h2>
		<button aria-label="Close" onclick={closeAbout}>
			<Icon name="close" size={22} />
		</button>
	</div>
	<article>
		<p>
			This data explorer is built as a public service. The figures come from NJ Transit's board
			reports, budget responses, and records released under the Open Public Records Act (OPRA). A
			fiscal year runs from July 1 through June 30 of the year shown.
		</p>
		<h3>Totals and divisions</h3>
		<p>
			Bus and rail divisions sum lines with annual figures. Bus totals for FY 2018–25 include
			contract routes from NJ Transit's budget responses. The FY 2026 report covers fewer routes, so
			part of the change from FY 2025 reflects different coverage.
		</p>
		<p>
			Each light rail division covers a whole system. For example, Hudson-Bergen Light Rail includes
			the 8th Street–Hoboken service, but the reports give no separate count for it.
		</p>
		<p>
			The same groups apply in every year. For example, Greenville buses count toward the Northern
			Division even in years when the garage belonged to Central. When selections overlap, the
			headline and the stacked chart count trips once. The table keeps every selection.
		</p>
		<h3>Chart views</h3>
		<p>
			The line chart shows annual values for each selection. In the stacked chart, each band shows
			one selection’s trips, and the top edge shows the total. Fare recovery ratios cannot be added
			together.
		</p>
		<p>
			The indexed chart sets each series to 100% in its first year with a positive value. An index
			of 120% means a 20% increase since that year. If the base years differ, each label shows its
			own year.
		</p>
		<h3>Reported ridership</h3>
		<p>
			NJ Transit's budget responses supply most annual bus counts and the rail and light rail counts
			for FY 2018–22. The explorer excludes projections. Other annual counts come from the FY
			2023–24 comparison and June reports through FY 2026. For Routes 22 and 23 in FY 2023, we use
			the comparison because its counts better match the available monthly records.
		</p>
		<p>
			For FY 2018–22, NJ Transit reported Morristown and Gladstone together (MNE-ALL) and both
			Montclair-Boonton terminals together (MOBO-ALL). From FY 2023, the explorer adds the two lines
			in each pair to continue those graphs. The detailed reports also list Port Jervis separately.
			The two sources give different rail totals for the same years, so use care when comparing FY
			2022 with FY 2023.
		</p>
		<h3>Estimates, partial years, and gaps</h3>
		<p>
			In FY 2021 and FY 2022, the budget counts for Routes 2, 10, 22, 23, 88, and 119 conflict with
			NJ Transit's monthly records. Route 463 shows zero trips despite riders in every month. For
			all seven routes, we estimated trips from 12 months of weekday, Saturday, and Sunday averages.
			Dotted lines mark these estimates and the division and all-bus totals that include them.
		</p>
		<p>
			Annual records begin in FY 2018. Some bus reports list zero trips before a route began or when
			other records show riders. The explorer treats these zeros as missing and checks other reports
			for a count. A gap alone cannot tell us whether a route was in service.
		</p>
		<p>
			The chart shows only routes with at least one annual figure. Select a partial entry in the
			table to see the months covered and their estimated subtotal.
		</p>
		<h3>Fare recovery</h3>
		<p>
			The fare recovery ratio shows the share of operating costs covered by fares. For FY 2018–25,
			bus, rail, and light rail totals come from NJ Transit's board reports, which exclude overhead.
		</p>
		<p>
			<strong>FY 2026 fare recovery for each mode is estimated.</strong>
			The latest board figures we found cover FY 2025. For each mode, we added the FY 2025 gap between
			the board and OPRA ratios to the FY 2026 OPRA ratio. For bus, the board reported 38.8% and OPRA
			showed 31.5% in FY 2025. Adding that gap of 7.3 percentage points to 28.1% gives an estimated 35.4%
			for FY 2026.
		</p>
		<p>
			For lines and light rail divisions, the explorer uses the comparison and June reports first,
			then fills gaps with published budget figures back to FY 2018. Some contract routes have
			ridership without a published ratio.
		</p>
		<p>
			NJ Transit published combined ratios for MNE-ALL and MOBO-ALL through FY 2025. Individual
			percentages alone cannot establish a combined or division ratio. Some published ratios exceed
			100%. The line chart shows changes in percentage points (pp). The indexed chart shows
			percentage change since the base year.
		</p>
		<h3>Downloads</h3>
		<p>
			The CSV identifies each selection as a mode, division, or line. It includes annual trips, fare
			recovery, estimation status, and missing months. Ratios are decimals, so 0.25 means 25%.
		</p>
	</article>
</dialog>
