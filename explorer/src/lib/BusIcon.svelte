<script lang="ts">
	import type { IconComponentProps } from 'phosphor-svelte';

	let { size = '1em', weight, ...attrs }: IconComponentProps = $props();
</script>

<svg
	width={size}
	height={size}
	viewBox="0 0 256 256"
	fill="none"
	stroke="currentColor"
	stroke-width="16"
	stroke-linecap="round"
	stroke-linejoin="round"
	{...attrs}
>
	{#if weight === 'fill'}
		<path
			fill="currentColor"
			stroke="none"
			d="M54 116H168V146A22 22 0 0 0 147.5 176H74.5A22 22 0 0 0 54 146Z"
		/>
	{/if}
	<path
		d="M28 176a16 16 0 0 1-16-16V80a16 16 0 0 1 16-16H228a16 16 0 0 1 16 16V160a16 16 0 0 1-16 16H188.5M147.5 176H74.5M33.5 176H28M232 144H244"
	/>
	<path stroke-width="14" d="M54 64V146M168 64V146M208 64V176M54 116H168M208 116H244M111 64V116" />
	<circle cx="54" cy="168" r="22" />
	<circle cx="168" cy="168" r="22" />
</svg>
