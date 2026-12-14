import { DatabaseSync } from 'node:sqlite';
import { resolve } from 'node:path';
import type { Line, Mode, Year } from '#lib/transit.js';
import { sections } from '../../params.js';
import type { EntryGenerator } from './$types';

export const prerender = true;
export const entries: EntryGenerator = () => sections.map((section) => ({ section }));

const totals = {
	bus: 'All bus routes',
	rail: 'All rail lines',
	light_rail: 'All light rail'
};
const summaryOrder = [
	'ALL',
	'NORTHERN',
	'CENTRAL',
	'SOUTHERN',
	'HOBOKEN',
	'NEWARK',
	'ATLANTIC-CITY',
	'HBLR',
	'NLR',
	'RIVER'
];

function summaryName(mode: Mode, division: string | null) {
	if (!division) return totals[mode];
	if (mode === 'light_rail') return division;
	return division + (division === 'Atlantic City' ? ' Line' : ' Division');
}

type Row = Year & {
	mode: Mode;
	division: string | null;
	division_code: string | null;
	code: string | null;
	name: string | null;
};

export function load() {
	const db = new DatabaseSync(resolve('../data/derived/njtransit.sqlite'), { readOnly: true });
	try {
		const fields = `fiscal_year AS year, ridership AS trips,
			ridership_status AS status, months_covered AS months,
			partial_ridership AS partial, missing_months AS missing`;
		const rows = db
			.prepare(
				`SELECT mode, code, name, division, NULL AS division_code, contributors,
					fare_recovery_ratio AS ratio, 0 AS ratioEstimated, ${fields}
				FROM line_series LEFT JOIN line_divisions USING (mode, code)
				UNION ALL
				SELECT mode, NULL, NULL, division, division_code, lines_with_ridership,
					CASE WHEN division IS NULL THEN coalesce(board_ratio_excluding_overhead, estimated_board_ratio)
						 ELSE fare_recovery_ratio END,
					estimated_board_ratio IS NOT NULL, ${fields}
				FROM ridership_summaries
				ORDER BY mode, code, division, year`
			)
			.all() as unknown as Row[];
		const lines = new Map<string, Line>();
		for (const { mode, code, name, division, division_code, ...record } of rows) {
			const id = code ?? division_code ?? division?.toUpperCase().replaceAll(' ', '-') ?? 'ALL';
			const key = mode + '-' + id;
			let line = lines.get(key);
			if (!line) {
				line = {
					mode,
					code: id,
					kind: code ? 'line' : division ? 'division' : 'mode',
					division,
					name: name ?? summaryName(mode, division),
					years: []
				};
				lines.set(key, line);
			}
			line.years.push(record);
		}
		for (const { group_code, member_code } of db
			.prepare('SELECT * FROM rail_group_members')
			.all()) {
			const key = 'rail-' + String(group_code);
			const group = lines.get(key);
			if (!group) throw new Error(`Missing rail group ${key}`);
			(group.memberCodes ??= []).push(String(member_code));
		}
		// The SQL order already sorts individual lines. Show totals first, then divisions.
		const summaries = [...lines.values()].filter((l) => l.kind !== 'line');
		summaries.sort((a, b) => summaryOrder.indexOf(a.code) - summaryOrder.indexOf(b.code));
		// Require one full year, including an explicit zero. Keep all years for eligible lines.
		const routes = [...lines.values()].filter(
			(l) => l.kind === 'line' && l.years.some((y) => y.trips !== null)
		);
		return { lines: [...summaries, ...routes] };
	} finally {
		db.close();
	}
}
