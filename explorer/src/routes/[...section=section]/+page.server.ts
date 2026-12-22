import { redirect } from '@sveltejs/kit';
import { resolve } from '$app/paths';
import { legacyModes, modeKeys, overviewPath, parseOverviewModes } from '../../params.js';
import type { PageServerLoadEvent } from './$types';

export function load({ params: { section }, url }: PageServerLoadEvent) {
	// Keep shared links from before the chart and overview paths were introduced.
	if (legacyModes.includes(section)) redirect(307, resolve('chart/' + section + url.search));
	if (!section && url.searchParams.get('lines')) redirect(307, resolve('chart' + url.search));
	if (section === 'overview' && url.searchParams.has('mode')) {
		const query = new URLSearchParams(url.search);
		const mode = query.get('mode') ?? '';
		query.delete('mode');
		const path = mode === 'path' ? 'overview/path' : overviewPath(parseOverviewModes(mode));
		redirect(307, resolve(path + (query.size ? '?' + query.toString() : '')));
	}
	// Pick once so the initial HTML and hydrated homepage show the same artwork.
	return { welcomeMode: modeKeys[Math.floor(Math.random() * modeKeys.length)] };
}
