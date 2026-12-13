<script lang="ts">
	import Icon from './Icon.svelte';
	import { lineTooltip } from './lineTooltip';
	import { fullName, lineCode, lineId, type Line, type Series } from './transit';

	let {
		division,
		members,
		colors,
		ontoggle
	}: {
		division: Series;
		members: Line[];
		colors: ReadonlyMap<string, string>;
		ontoggle: (items: Line | Line[]) => void;
	} = $props();

	const listId = $props.id();
	let open = $state(true);
	let expanded = $state(false);
	let bus = $derived(division.mode === 'bus');
	let noun = $derived(bus ? 'route' : 'line');
	let allSelected = $derived(members.every((line) => colors.has(lineId(line))));
</script>

<section aria-label={`${division.name} ${noun}s`}>
	<div class="division-heading">
		<h2>
			<button aria-expanded={open} aria-controls={listId} onclick={() => (open = !open)}>
				<span class="dot" style:background={division.color}></span>
				<span>{division.name}</span>
				<span class="count">{members.length} {noun}{members.length === 1 ? '' : 's'}</span>
				<Icon name="down" size={15} />
			</button>
		</h2>
		<button class="bulk" onclick={() => ontoggle(members)}>
			<Icon name={allSelected ? 'clear' : 'checks'} size={16} />
			<span>{allSelected ? 'Deselect all' : 'Select all'}</span>
		</button>
	</div>
	<div id={listId} class={['members', { compact: bus && !expanded }]} hidden={!open}>
		<div class={['options', { bus }]}>
			{#each members as line (line.code)}
				{@const color = colors.get(lineId(line))}
				{@const code = lineCode(line)}
				{@const name = fullName(line)}
				<button
					aria-label={`${bus ? 'Bus ' : ''}${code} ${name}`}
					aria-pressed={!!color}
					style:--series={color}
					{@attach lineTooltip(line, bus ? code : name)}
					onclick={() => ontoggle(line)}
				>
					<span>{code}</span>
					{#if !bus}<span class="name">{name}</span>{/if}
				</button>
			{/each}
		</div>
	</div>
	{#if bus && open}
		<button
			class="more"
			aria-expanded={expanded}
			aria-controls={listId}
			onclick={() => (expanded = !expanded)}
		>
			<span>{expanded ? 'Show fewer routes' : `Show all ${members.length} routes`}</span>
			<Icon name="down" size={14} />
		</button>
	{/if}
</section>

<style>
	.division-heading,
	button {
		display: flex;
		align-items: center;
	}
	.division-heading {
		justify-content: space-between;
		gap: 6px;
	}
	h2 {
		font-size: 16px;
		font-weight: 600;
		letter-spacing: -0.4px;
	}
	h2 button {
		gap: 8px;
		min-height: 37px;
		letter-spacing: inherit;
	}
	.dot {
		width: 10px;
		height: 10px;
		border-radius: 50%;
		flex-shrink: 0;
	}
	.count {
		font-size: 12px;
		font-weight: 450;
		color: var(--muted);
		letter-spacing: 0;
	}
	h2 button:hover {
		color: var(--blue);
	}
	h2 button[aria-expanded='false'] :global(svg) {
		transform: rotate(-90deg);
	}
	.bulk {
		color: var(--blue);
		font-size: 13px;
		font-weight: 500;
		gap: 5px;
		min-height: 37px;
		white-space: nowrap;
	}
	.bulk:hover,
	.more:hover {
		text-decoration: underline;
		text-underline-offset: 3px;
	}
	.more {
		gap: 4px;
		font-size: 12px;
		font-weight: 500;
		min-height: 28px;
		color: var(--muted);
	}
	.more[aria-expanded='true'] :global(svg) {
		transform: rotate(180deg);
	}
	.members {
		padding: 4px;
		margin: 0 -4px;
	}
	.compact {
		/* Leave two complete rows in view and keep every route reachable by keyboard. */
		max-height: calc(2 * var(--row-height) + 6px + 8px);
		overflow-y: auto;
		scrollbar-width: thin;
		scrollbar-color: var(--scrollbar) transparent;
	}
	section {
		--row-height: 30px;
		container-type: inline-size;
	}
	.options {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}
	.options.bus {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(42px, 1fr));
	}
	.options button {
		justify-content: center;
		gap: 8px;
		padding: 6px 9px;
		min-height: var(--row-height);
		border: 1px solid var(--border);
		border-radius: 6px;
		background: white;
		color: #334965;
		font-size: 13px;
		font-weight: 600;
		line-height: 1.4;
		text-align: left;
	}
	.name {
		font-size: 12px;
		font-weight: 450;
	}
	.options button > span:first-child {
		white-space: nowrap;
	}
	.options button[aria-pressed='true'] {
		background: color-mix(in srgb, var(--series) 10%, white);
		border-color: var(--series);
		box-shadow: inset 0 -2px var(--series);
		color: var(--navy);
	}
	.options button:hover {
		border-color: var(--blue);
	}
	@container (max-width: 480px) {
		.count {
			display: none;
		}
	}
	@media (max-width: 560px) {
		h2 {
			font-size: 14px;
		}
		h2 button {
			gap: 5px;
		}
		.bulk {
			font-size: 12px;
		}
		section {
			--row-height: 40px;
		}
		.options:not(.bus) button {
			flex: 1 0 100%;
			justify-content: flex-start;
		}
		.options:not(.bus) button > span:first-child {
			min-width: 8ch;
		}
		.more {
			min-height: 34px;
		}
	}
</style>
