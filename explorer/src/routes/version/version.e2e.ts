import { execFileSync } from 'node:child_process';
import { expect, test } from '@playwright/test';

test('serves the Git commit of the explorer build as uncached plain text', async ({ request }) => {
	const response = await request.get('/version');
	expect(response.status()).toBe(200);
	expect(response.headers()['content-type']).toContain('text/plain');
	expect(response.headers()['cache-control']).toContain('no-store');
	const commit = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
	expect(await response.text()).toBe(commit);
});
