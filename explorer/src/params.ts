import { defineParams } from '@sveltejs/kit/params';
import type { Mode } from '#lib/transit.js';

export const modeKeys: Mode[] = ['bus', 'rail', 'light_rail'];
export const modeSections = {
	bus: 'chart/bus',
	rail: 'chart/train',
	light_rail: 'chart/light-rail'
} as const;
export const legacyModes = ['bus', 'train', 'light-rail', 'path'];
const overviewSlugs = { bus: 'bus', rail: 'rail', light_rail: 'light-rail' };

export function parseOverviewModes(value: string) {
	const keys = value.split(',');
	return modeKeys.filter((key) => keys.includes(overviewSlugs[key]) || keys.includes(key));
}

export function overviewPath(modes: Mode[]) {
	// A shared link should be the same regardless of the order of the clicks.
	const slugs = modeKeys.filter((key) => modes.includes(key)).map((key) => overviewSlugs[key]);
	return slugs.length ? 'overview/' + slugs.join(',') : 'overview';
}

const sections = [
	'',
	'about',
	'chart',
	...Object.values(modeSections),
	'chart/path',
	'overview',
	'overview/path',
	...legacyModes
];

export const params = defineParams({
	section(path) {
		const value = path.replace(/\/$/, '');
		if (sections.includes(value)) return value;
		if (!value.startsWith('overview/')) return;
		const modes = value.slice('overview/'.length);
		if (parseOverviewModes(modes).length === modes.split(',').length) return value;
	}
});
