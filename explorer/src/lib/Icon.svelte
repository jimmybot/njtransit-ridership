<script lang="ts">
	import ArrowDownIcon from 'phosphor-svelte/lib/ArrowDownIcon';
	import ArrowUpIcon from 'phosphor-svelte/lib/ArrowUpIcon';
	import BusIcon from 'phosphor-svelte/lib/BusIcon';
	import CaretDownIcon from 'phosphor-svelte/lib/CaretDownIcon';
	import CaretUpDownIcon from 'phosphor-svelte/lib/CaretUpDownIcon';
	import ChartLineIcon from 'phosphor-svelte/lib/ChartLineIcon';
	import CheckIcon from 'phosphor-svelte/lib/CheckIcon';
	import ChecksIcon from 'phosphor-svelte/lib/ChecksIcon';
	import CircleIcon from 'phosphor-svelte/lib/CircleIcon';
	import DownloadSimpleIcon from 'phosphor-svelte/lib/DownloadSimpleIcon';
	import GithubLogoIcon from 'phosphor-svelte/lib/GithubLogoIcon';
	import InfoIcon from 'phosphor-svelte/lib/InfoIcon';
	import ListIcon from 'phosphor-svelte/lib/ListIcon';
	import MagnifyingGlassIcon from 'phosphor-svelte/lib/MagnifyingGlassIcon';
	import PercentIcon from 'phosphor-svelte/lib/PercentIcon';
	import StackIcon from 'phosphor-svelte/lib/StackIcon';
	import SubwayIcon from 'phosphor-svelte/lib/SubwayIcon';
	import TableIcon from 'phosphor-svelte/lib/TableIcon';
	import TrainIcon from 'phosphor-svelte/lib/TrainIcon';
	import TramIcon from 'phosphor-svelte/lib/TramIcon';
	import XCircleIcon from 'phosphor-svelte/lib/XCircleIcon';
	import XIcon from 'phosphor-svelte/lib/XIcon';

	const icons = {
		bus: BusIcon,
		rail: TrainIcon,
		light_rail: TramIcon,
		path: SubwayIcon,
		mode: CircleIcon,
		github: GithubLogoIcon,
		info: InfoIcon,
		menu: ListIcon,
		search: MagnifyingGlassIcon,
		download: DownloadSimpleIcon,
		table: TableIcon,
		line: ChartLineIcon,
		stacked: StackIcon,
		indexed: PercentIcon,
		check: CheckIcon,
		checks: ChecksIcon,
		clear: XCircleIcon,
		close: XIcon,
		sort: CaretUpDownIcon,
		ascending: ArrowUpIcon,
		descending: ArrowDownIcon,
		down: CaretDownIcon
	};
	let {
		name,
		size = 18,
		filled = false
	}: { name: keyof typeof icons; size?: number; filled?: boolean } = $props();
	let Glyph = $derived(icons[name]);
</script>

<Glyph {size} weight={filled ? 'fill' : undefined} aria-hidden="true" />
