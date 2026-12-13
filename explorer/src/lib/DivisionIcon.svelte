<script lang="ts">
	import { tooltip } from './lineTooltip';

	let { fraction, description }: { fraction: number; description: string } = $props();

	// Start at noon and pull the slice out along its bisector. Keep its full angle,
	// taking the separating gap out of the outline instead.
	const turn = 2 * Math.PI;
	let angle = $derived(fraction * turn);
	let gap = $derived(Math.min(0.15, (turn - angle) / 2));

	function point(radians: number, radius = 9) {
		return `${radius * Math.sin(radians)} ${-radius * Math.cos(radians)}`;
	}
</script>

<svg
	width="19"
	height="19"
	viewBox="-12 -12 24 24"
	aria-hidden="true"
	{@attach tooltip(description)}
>
	<rect x="-12" y="-12" width="24" height="24" fill="transparent" />
	{#if fraction > 0 && fraction < 1}
		<path
			d={`M${point(angle + gap)} A9 9 0 ${angle + 2 * gap < Math.PI ? 1 : 0} 1 ${point(-gap)}`}
			fill="none"
			stroke="currentColor"
			stroke-width="1.5"
		/>
		<path
			d={`M0 0 L0 -9.5 A9.5 9.5 0 ${angle > Math.PI ? 1 : 0} 1 ${point(angle, 9.5)} Z`}
			transform={`translate(${point(angle / 2, 0.9)})`}
			fill="currentColor"
			stroke="currentColor"
			stroke-width="0.5"
			stroke-linejoin="round"
		/>
	{:else}
		<circle
			r="9"
			fill={fraction ? 'currentColor' : 'none'}
			stroke="currentColor"
			stroke-width="1.5"
		/>
	{/if}
</svg>
