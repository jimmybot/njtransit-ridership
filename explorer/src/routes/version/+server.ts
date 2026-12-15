import { version } from '$app/env';

export function GET() {
	return new Response(version, {
		headers: {
			'Content-Type': 'text/plain; charset=utf-8',
			'Cache-Control': 'no-store'
		}
	});
}
