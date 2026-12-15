import { error } from '@sveltejs/kit';
import type { PageServerLoadEvent } from './$types';

// Keep the scaffold's test page local when the Worker renders routes on demand.
export function load({ url }: PageServerLoadEvent) {
	if (!['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) error(404);
}
