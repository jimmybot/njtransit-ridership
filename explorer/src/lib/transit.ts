import busNames from './bus-names.json';

export const modes = { bus: 'Bus', rail: 'Rail', light_rail: 'Light rail' };
export type Mode = keyof typeof modes;
export type Metric = 'trips' | 'ratio';
export type Year = {
	year: number;
	trips: number | null;
	ratio: number | null;
	ratioEstimated: 0 | 1;
	status: 'reported' | 'estimated' | 'sum' | 'partial' | 'missing';
	months: number;
	partial: number | null;
	missing: string | null;
	contributors: number | null;
};
export type Line = {
	mode: Mode;
	kind: 'mode' | 'division' | 'line';
	division: string | null;
	code: string;
	name: string;
	memberCodes?: string[];
	years: Year[];
};
export type Series = Line & { color: string };

// The earlier budget reports combine the two terminals and the two Morris & Essex branches.
const railAbbreviations: Record<string, string> = {
	'MNE-ALL': 'MNE-ALL',
	'MOBO-ALL': 'MOBO-ALL',
	'11000': 'NEC',
	'13000': 'NJCL',
	'15000': 'RVL',
	'16500': 'MNE',
	'16510/16530': 'MOBO-HOB',
	'16520': 'MNEG',
	'16550': 'MOBO-NYP',
	'17500': 'PVL',
	'17510/20': 'MNBN',
	'17800': 'PJL',
	'18000': 'ACRL'
};

export function lineCode(line: Line) {
	if (line.mode === 'light_rail' && line.code === 'RIVER') return 'RL';
	if (line.mode !== 'rail' || line.kind !== 'line') return line.code;
	const abbreviation = railAbbreviations[line.code];
	if (!abbreviation) throw new Error(`Missing commuter rail abbreviation for ${line.name}`);
	return abbreviation;
}

export const lineId = (line: Line) => line.mode + '-' + lineCode(line);
export const shortLabel = (line: Line) =>
	line.mode === 'bus' && line.kind === 'line' ? 'Bus ' + line.code : line.name;

// Assign colors when adding a service so that removing another line doesn't recolor it.
const palette = [
	'#1162ce',
	'#14813d',
	'#d13232',
	'#8649c4',
	'#c65012',
	'#007c9b',
	'#826509',
	'#425482'
];
export function seriesColor(index: number) {
	return palette[index] ?? `hsl(${(index * 137.508) % 360} 64% 39%)`;
}

const names: Record<string, string> = {
	'002': 'Jersey City – Journal Sq',
	'006': 'Ocean Ave – Journal Sq',
	'009': 'Montgomery St – West Side Ave',
	'010': 'Bayonne – Jersey City',
	'011': 'Newark – Willowbrook',
	'012': 'Broadway – Bayonne',
	'014': 'Duncan – Mallory – NJ 440',
	'025': 'Springfield Avenue',
	'026': 'Irvington – Elizabeth',
	'028': 'Newark – Montclair',
	'029': 'Bloomfield Avenue',
	'056': 'Elizabeth – Winfield',
	'070': 'Newark – Livingston Mall',
	'082': 'Jersey City Heights – Exchange Place',
	'085': 'American Dream – Mill Creek – Hoboken',
	'101': 'West Orange – Montclair – New York',
	'105': 'West Caldwell – Cedar Grove – New York',
	'119': 'Bayonne – Jersey City',
	'139': 'Lakewood – New York via Route 9',
	'148': 'Midland Park – New York',
	'156': 'Englewood Cliffs – Fort Lee – New York',
	'181': 'Union City – New York (GWB)',
	'188': 'West New York – New York (GWB)',
	'193': 'Willowbrook – New York Express',
	'195': 'Willowbrook – Cedar Grove – New York',
	'319': 'New York – Atlantic City',
	'346': 'Princeton Rail Shuttle Service',
	'361': 'Newark – Ivy Hill Express',
	'378': 'Newark – UPS Secaucus Express',
	'405': 'Camden – Merchantville – Cherry Hill Mall',
	'407': 'Camden – Merchantville – Moorestown Mall',
	'413': 'Camden – Mount Holly – Florence',
	'414': 'Moorestown – 30th Street Philadelphia',
	'417': 'Mount Holly – Philadelphia Express',
	'450': 'Cherry Hill Mall – Audubon – Camden',
	'603': 'Mercer Mall – Hamilton Marketplace',
	'608': 'Hamilton – Ewing',
	'712': 'Hackensack – Paterson – Willowbrook Mall',
	'875': 'Morristown – Dover – Roxbury',
	'880': 'Morristown – Dover – Rockaway'
};

export function displayName(line: Line) {
	if (line.kind !== 'line' || line.mode !== 'bus' || line.name.startsWith('Route '))
		return line.name;
	if (names[line.code]) return names[line.code];
	// The budget appendices use mixed-case route names without the June report's length limit.
	if (line.name !== line.name.toUpperCase()) return fullBusNames[line.code] ?? line.name;
	// The released route descriptions are often clipped to 16 characters.
	const label = line.name
		.toLowerCase()
		.replace(/\b\w/g, (c) => c.toUpperCase())
		.replace(/\b(nj|ny|jsq|ikea|patco|go\d+)\b/gi, (w) => w.toUpperCase())
		.replace(/\s*-+\s*/g, ' – ')
		.replace(/ – $/, '');
	const clipped =
		line.name.length >= 16 &&
		!/(YORK|AVENUE|STREET|NEWARK|MALL|CROSSTOWN|MALLORY|CLIFFS|PASSAIC|RINGWOOD|GLASSBORO|SEASONAL|PATERSON)$/.test(
			line.name
		);
	return label + (clipped ? '…' : '');
}

// The reports truncate bus names. Keep the published labels and CSV data unchanged.
const fullBusNames: Record<string, string> = busNames;
export function fullName(line: Line) {
	return line.mode === 'bus' ? (fullBusNames[line.code] ?? displayName(line)) : line.name;
}

export const number = (n: number) => n.toLocaleString('en-US');
export const percent = (n: number) => (n * 100).toFixed(1) + '%';
export const format = (n: number, metric: Metric) => (metric === 'trips' ? number(n) : percent(n));

export function change(
	current: number | null,
	previous: number | null | undefined,
	metric: Metric | 'index'
) {
	if (current === null || previous == null || (metric !== 'ratio' && !previous)) return null;
	const delta = metric === 'ratio' ? current - previous : (current - previous) / previous;
	const unit = metric === 'ratio' ? ' pp' : '%';
	return {
		delta,
		label: (delta > 0 ? '+' : delta < 0 ? '−' : '') + (100 * Math.abs(delta)).toFixed(1) + unit
	};
}

// Count each trip once in the headline and stack, even when modes,
// divisions, combined rail series, and lines overlap.
export function distinctTrips(lines: Line[]) {
	const totals = new Set(lines.filter((l) => l.kind === 'mode').map((l) => l.mode));
	const divisions = new Set(
		lines.filter((l) => l.kind === 'division').map((l) => l.mode + ':' + l.division)
	);
	const railMembers = new Set(lines.flatMap((l) => l.memberCodes ?? []));
	return lines.filter((l) => {
		if (l.kind === 'mode') return true;
		if (totals.has(l.mode)) return false;
		if (l.mode === 'rail' && railMembers.has(l.code)) return false;
		return l.kind === 'division' || !divisions.has(l.mode + ':' + l.division);
	});
}

export function tripSummary(lines: Line[], index: number) {
	let trips = 0;
	let count = 0;
	let previous = 0;
	let comparable = true;
	for (const { years } of lines) {
		const current = years[index].trips;
		const prior = years[index - 1]?.trips ?? null;
		// A change in which lines reported can make a subtotal look like a gain or loss.
		if ((current === null) !== (prior === null)) comparable = false;
		if (current !== null) {
			count++;
			trips += current;
		}
		if (prior !== null) previous += prior;
	}
	const value = count ? trips : null;
	return { value, count, comparison: comparable ? change(value, previous, 'trips') : null };
}

function modeRecoverySeries(line: Line, year: Year) {
	if (line.kind !== 'mode' || year.ratio === null) return null;
	return year.ratioEstimated ? 'estimated_board_excluding_overhead' : 'board_excluding_overhead';
}

export function csv(lines: Line[]) {
	const hasMode = lines.some((line) => line.kind === 'mode');
	const rows = [
		[
			'mode',
			'code',
			'name',
			'fiscal_year',
			'ridership',
			'fare_recovery_ratio',
			'ridership_status',
			'months_covered',
			'partial_ridership',
			'missing_months',
			'level',
			...(hasMode ? ['mode_recovery_series'] : [])
		],
		...lines.flatMap((line) =>
			line.years.map((y) => [
				line.mode,
				line.code,
				line.name,
				y.year,
				y.trips,
				y.ratio,
				y.status,
				y.months,
				y.partial,
				y.missing,
				line.kind,
				...(hasMode ? [modeRecoverySeries(line, y)] : [])
			])
		)
	];
	return rows
		.map((row) =>
			row.map((v) => (v === null ? '' : '"' + String(v).replaceAll('"', '""') + '"')).join(',')
		)
		.join('\r\n');
}
