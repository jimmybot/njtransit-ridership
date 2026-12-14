import { change, distinctTrips, lineId, shortLabel, type Metric, type Series } from './transit';

export type ChartType = 'line' | 'stacked' | 'indexed';

export function chartView(metric: Metric, chart: ChartType) {
	return chart === 'stacked' && metric === 'ratio' ? 'line' : chart;
}

// All selections share the same fiscal-year grid, including gaps.
export function chartData(lines: Series[], metric: Metric, chart: ChartType) {
	const view = chartView(metric, chart);
	const counted = distinctTrips(lines);
	const stacked = view === 'stacked';
	const indexed = view === 'indexed';
	const totals = lines[0].years.map(() => 0);
	const series = lines.map((line) => {
		const included = !stacked || counted.includes(line);
		const base = indexed ? line.years.find((y) => (y[metric] ?? 0) > 0) : undefined;
		const baseValue = base?.[metric];
		const points = line.years.map((record, i) => {
			const value = record[metric];
			const bottom = totals[i];
			let top = value;
			let comparison = null;
			if (indexed) {
				// A zero before the base cannot define an index. A later zero is a 100% drop.
				top =
					base && baseValue && record.year >= base.year && value !== null
						? (value / baseValue) * 100
						: null;
				if (top !== null) comparison = change(value, baseValue, 'index');
			} else {
				if (stacked && included && value !== null) {
					top = bottom + value;
					totals[i] = top;
				}
				if (lines.length > 1 && metric === 'trips') {
					comparison = change(value, line.years[i - 1]?.trips, 'trips');
				}
			}
			return {
				year: record.year,
				value,
				top,
				bottom,
				comparison,
				estimate: metric === 'trips' ? record.status === 'estimated' : !!record.ratioEstimated
			};
		});
		return {
			line,
			id: lineId(line),
			label: shortLabel(line),
			included,
			baseYear: base?.year,
			points
		};
	});
	return { series, counted, view };
}

export function chartScale(values: number[], unit: Metric | 'index') {
	// Anchor the index ticks at 100, leaving room on both sides of the reference line.
	const anchor = unit === 'index' ? 100 : 0;
	const low = unit === 'index' ? Math.min(...values, 95) : 0;
	const high = Math.max(...values, unit === 'index' ? 105 : unit === 'ratio' ? 0.01 : 1);
	const rough = Math.max((high - low) / 4, unit === 'ratio' ? 0.001 : 1);
	const magnitude = 10 ** Math.floor(Math.log10(rough));
	const step = ([1, 2, 2.5, 5, 10].find((n) => n * magnitude >= rough) ?? 10) * magnitude;
	const below = Math.ceil((anchor - low) / step);
	const above = Math.ceil((high - anchor) / step - 1e-8);
	const min = Math.max(0, anchor - below * step);
	const max = anchor + above * step;
	const ticks = Array.from({ length: below + above + 1 }, (_, i) => anchor + (i - below) * step);
	// Large gains can put zero and 100 closer together than the height of a label.
	if (ticks[0] < 0) {
		if (anchor < max * 0.1) ticks.shift();
		else ticks[0] = 0;
	}
	return { min, range: max - min, ticks };
}
