import lines from '../../../../data/derived/njtransit.sqlite';
import type { PageLoadEvent } from './$types';

export function load({ data }: PageLoadEvent) {
	return { lines, welcomeMode: data.welcomeMode };
}
