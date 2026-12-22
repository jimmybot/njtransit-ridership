import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';

const selectionCount = /^\d+ (?:lines?|totals?|series) selected$/i;
const busEstimateNote =
	'* Dotted lines mark FY 2021 and FY 2022 bus ridership estimates based on 12 months of daily averages.';

test('uses the app name for the browser title and main heading', async ({ page }) => {
	await page.goto('/');
	await expect(page).toHaveTitle('NJ Ridership Explorer');
	await expect(page.getByRole('heading', { level: 1 })).toHaveText(['NJ Ridership Explorer']);
	await expect(page.getByRole('banner')).toContainText(
		'Tracking transit ridership in the Garden State'
	);
});

test('links to the public GitHub repository beside About in both headers', async ({ page }) => {
	await page.goto('/');
	const header = page.getByRole('banner');
	const github = header.getByRole('link', { name: 'GitHub repository' });
	const about = header.getByRole('button', { name: 'About', exact: true });
	for (const width of [1280, 320]) {
		await page.setViewportSize({ width, height: 760 });
		if (width === 320) {
			await page.getByRole('button', { name: 'Select lines', exact: true }).click();
			await expect(page.getByRole('dialog', { name: 'Select lines' })).toBeVisible();
		}
		await expect(github).toHaveAttribute('href', 'https://github.com/jimmybot/njtransit-ridership');
		await expect(github.locator('svg')).toBeInViewport();
		const link = (await github.boundingBox())!;
		expect(link.x + link.width).toBeLessThanOrEqual((await about.boundingBox())!.x);
	}
});

test('opens About from the header and returns to the previous chart', async ({ page }) => {
	const query = '?source=newsletter&lines=bus-001&metric=fare-recovery&chart=indexed#chart';
	await page.goto('/chart' + query);
	const rail = page.getByRole('button', { name: 'Rail', exact: true });
	await rail.click();
	await expect(page).toHaveURL('/chart/train' + query);
	await page.reload();
	await expect(rail).toHaveAttribute('aria-pressed', 'true');
	await expect(page.getByRole('img')).toHaveAccessibleName(/^Fare recovery index by fiscal year/);
	await page.getByRole('button', { name: 'About', exact: true }).click();
	await expect(page).toHaveURL((url) => url.pathname === '/about');
	const dialog = page.getByRole('dialog', { name: 'About', exact: true });
	await expect(dialog.getByRole('heading', { name: 'About', exact: true })).toBeVisible();
	await expect(dialog).toContainText('FY 2026 fare recovery for each mode is estimated.');
	await expect(dialog).toContainText('7.3 percentage points to 28.1% gives an estimated 35.4%');
	await page.goBack();
	await expect(dialog).toBeHidden();
	await expect(page).toHaveURL('/chart/train' + query);
	await page.goForward();
	await expect(dialog).toBeVisible();
	await dialog.getByRole('button', { name: 'Close' }).click();
	await expect(page).toHaveURL('/chart/train' + query);
	await expect(rail).toHaveAttribute('aria-pressed', 'true');
	await expect(page.locator('.chip-name')).toHaveText(['Bus 001']);
});

test('closing a direct About link returns home', async ({ page }) => {
	await page.goto('/about');
	await expect(page.getByRole('dialog', { name: 'About', exact: true })).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(page).toHaveURL('/');
	await expect(page.getByRole('button', { name: 'Select a line', exact: true })).toBeVisible();
});

test('selector links open a mode without selecting lines', async ({ page }) => {
	for (const [path, name] of [
		['/chart', 'Bus'],
		['/chart/bus', 'Bus'],
		['/chart/train', 'Rail'],
		['/chart/light-rail', 'Light rail']
	]) {
		await page.goto(path);
		await expect(page.getByRole('button', { name, exact: true })).toHaveAttribute(
			'aria-pressed',
			'true'
		);
		await expect(page.getByRole('heading', { name: 'Select a line to start' })).toBeVisible();
		await expect(page.getByRole('navigation').locator('[aria-current]')).toHaveText('Select lines');
		await expect(page.getByRole('link', { name: 'Go to Overview' })).toBeHidden();
		await expect(page).toHaveURL(path);
	}
});

test('PATH previews the train without clearing selected lines', async ({ page }) => {
	await page.goto('/chart?lines=bus-001');
	const path = page.getByRole('button', { name: 'PATH', exact: true });
	await path.click();
	await expect(page).toHaveURL('/chart/path?lines=bus-001');
	await expect(path).toHaveAttribute('aria-pressed', 'true');
	await expect(page.locator('.content')).toHaveText('Coming soon...');
	const art = page.locator('img.timetable');
	await expect(art).toBeVisible();
	await expect(art).toHaveAttribute('src', /timetables\/path\.svg$/);
	await art.evaluate((el: HTMLImageElement) => el.decode());
	await expect(page.getByRole('searchbox')).toBeHidden();
	await expect(page.locator('.route')).toHaveCount(0);
	await expect(page.getByRole('button', { name: 'Clear all' })).toBeHidden();

	await page.getByRole('button', { name: 'Bus', exact: true }).click();
	await expect(page.locator('.chip-name')).toHaveText(['Bus 001']);
});

test('Back and Forward keep searches with their selector tabs', async ({ page }) => {
	await page.goto('/chart/bus');
	const search = page.getByRole('searchbox');
	await search.fill('001');
	await page.getByRole('button', { name: 'Rail', exact: true }).click();
	await expect(search).toHaveValue('');
	await search.fill('Northeast');
	await page.goBack();
	await expect(page).toHaveURL('/chart/bus');
	await expect(search).toHaveValue('001');
	await expect(
		page.getByRole('button', { name: '001 Newark – Jersey City', exact: true })
	).toBeVisible();
	await page.goForward();
	await expect(page).toHaveURL('/chart/train');
	await expect(search).toHaveValue('Northeast');
});

test('the homepage shows Overview filters with neither view selected', async ({ page }) => {
	await page.goto('/');
	await expect(page.locator('.no-lines img.timetable')).toHaveAttribute(
		'src',
		/timetables\/(bus|rail|light-rail)\.svg$/
	);
	const start = page.locator('.start-options');
	await expect(start).toHaveText('Go to Overview or Select a line');
	await expect(start.locator('a svg[aria-hidden="true"]')).toHaveCount(1);
	await expect(start.locator('button svg[aria-hidden="true"]')).toHaveCount(1);
	const description = page.locator('.no-lines p');
	await expect(description).toHaveText(
		'NJ mass transit ridership and fare recovery data at a glance Compare across lines in a single year or Chart trends over time'
	);
	await expect(description.locator('br')).toHaveCount(2);
	await expect(description.locator('svg[aria-hidden="true"]')).toHaveCount(2);
	await expect(page.getByRole('button', { name: 'Select lines', exact: true })).toBeHidden();
	await expect(page.getByRole('button', { name: 'Done' })).toBeHidden();
	await expect(page.getByRole('button', { name: 'Clear all' })).toBeHidden();
	await expect(page.getByRole('combobox', { name: 'Fiscal year' })).toBeVisible();
	const division = page.getByRole('combobox', { name: 'Division' });
	await expect(division).toBeVisible();
	await expect(division.locator('option:checked')).toHaveText('All divisions');
	await expect(page.getByRole('searchbox')).toBeHidden();
	await expect(page.locator('.route')).toHaveCount(0);
	await expect(page.getByRole('table')).toBeHidden();
	await expect(page.getByRole('img')).toHaveCount(0);
	await expect(page).toHaveURL('/');

	const tabs = page.getByRole('navigation', { name: 'Explorer view' });
	const active = tabs.locator('[aria-current]');
	await expect(tabs.getByRole('link')).toHaveText(['Overview', 'Select lines']);
	await expect(active).toHaveCount(0);
	const modes = page.getByRole('group', { name: 'Transit mode' });
	await expect(modes.getByRole('button', { pressed: true })).toHaveCount(0);
	await page.getByRole('button', { name: 'Select a line', exact: true }).click();
	await expect(page).toHaveURL('/chart');
	await expect(active).toHaveText('Select lines');
	await expect(page.getByRole('searchbox')).toBeFocused();

	await page.goBack();
	await expect(active).toHaveCount(0);
	await tabs.getByRole('link', { name: 'Select lines' }).click();
	await expect(page).toHaveURL('/chart');
	await expect(page.getByRole('searchbox')).toBeFocused();
	await page.goBack();
	await page.getByRole('link', { name: 'Go to Overview', exact: true }).click();
	await expect(page).toHaveURL('/overview');
	await expect(active).toHaveText('Overview');
	await expect(page.getByRole('table')).toBeVisible();
	await tabs.getByRole('link', { name: 'Select lines' }).click();
	await expect(page).toHaveURL('/chart');
	await expect(active).toHaveText('Select lines');
});

test('legacy chart links preserve the mode, selections, settings, and fragment', async ({
	page
}) => {
	const query =
		'?source=newsletter&lines=rail-NEC,bus-001&metric=fare-recovery&chart=indexed#chart';
	for (const mode of ['', '/train']) {
		await page.goto((mode || '/') + query);
		await expect(page).toHaveURL('/chart' + mode + query);
		await expect(page.locator('.chip-name')).toHaveText(['Northeast Corridor', 'Bus 001']);
		await expect(page.getByRole('img')).toHaveAccessibleName(/^Fare recovery index by fiscal year/);
		const modes = page.getByRole('group', { name: 'Transit mode' });
		await expect(modes.getByRole('button', { pressed: true })).toHaveText(mode ? 'Rail' : 'Bus');
	}
});

test('opening an empty lines parameter replaces it with the homepage in history', async ({
	page
}) => {
	await page.goto('/chart?lines=rail-NEC');
	await expect(page.locator('.chip-name')).toHaveText(['Northeast Corridor']);
	await page.goto('/?lines=');
	await expect(page).toHaveURL('/');
	await expect(page.getByRole('button', { name: 'Select a line', exact: true })).toBeVisible();
	await page.goBack();
	await expect(page).toHaveURL('/chart?lines=rail-NEC');
	await page.goForward();
	await expect(page).toHaveURL('/');
});

test('removing the last chart line keeps the selected mode and view', async ({ page }) => {
	await page.goto('/chart?lines=rail-NEC');
	await page.getByRole('button', { name: 'Remove Northeast Corridor' }).click();
	await expect(page).toHaveURL('/chart');
	await expect(page.getByRole('navigation').locator('[aria-current]')).toHaveText('Select lines');
	await expect(
		page.getByRole('button', { name: 'Rail', exact: true, pressed: true })
	).toBeVisible();
	await expect(page.getByRole('searchbox')).toBeVisible();
});

test('the logo and title clear selections with history', async ({ page }) => {
	await page.goto('/chart?lines=bus-001');
	const home = page.getByRole('link', { name: 'NJ Ridership Explorer', exact: true });
	const empty = page.getByRole('button', { name: 'Select a line', exact: true });
	const selected = page.locator('.chip-name');
	await expect(selected).toHaveText(['Bus 001']);
	await home.locator('svg').click();
	await expect(page).toHaveURL('/');
	await expect(empty).toBeVisible();
	await page.goBack();
	await expect(selected).toHaveText(['Bus 001']);

	await page.getByRole('button', { name: /002 Jersey City/ }).click();
	await expect(selected).toHaveText(['Bus 001', 'Bus 002']);
	const indexed = page.getByRole('button', { name: 'Indexed chart' });
	const fareRecovery = page.getByRole('button', { name: 'Fare recovery', exact: true });
	await indexed.click();
	await fareRecovery.click();
	await home.click();
	await expect(page).toHaveURL('/');
	await expect(empty).toBeVisible();
	await page.goBack();
	await expect(selected).toHaveText(['Bus 001', 'Bus 002']);
	await expect(indexed).toHaveAttribute('aria-pressed', 'true');
	await expect(fareRecovery).toHaveAttribute('aria-pressed', 'true');
	await page.goForward();
	await expect(empty).toBeVisible();
});

test('shows one timetable illustration per selected mode', async ({ page }) => {
	await page.goto('/chart?lines=bus-001');
	const art = page.locator('img.timetable');
	const newark = page.locator('[data-line="bus-001"]');
	async function expectArtwork(...files: string[]) {
		await expect(art).toHaveCount(files.length);
		for (const [index, file] of files.entries()) {
			const image = art.nth(index);
			await expect(image).toBeVisible();
			await expect(image).toHaveAttribute('alt', '');
			await expect(image).toHaveAttribute('src', '/timetables/' + file + '.svg');
			await image.evaluate((el: HTMLImageElement) => el.decode());
		}
	}
	await expectArtwork('bus');
	await expect(newark).toBeVisible();
	await expect(page.getByText(selectionCount)).toHaveCount(0);
	await page.getByRole('button', { name: 'Rail', exact: true }).click();
	await expectArtwork('bus');
	await expect(newark).toBeVisible();
	await page.getByRole('button', { name: 'Northeast Corridor' }).click();
	await page.getByRole('button', { name: 'Light rail', exact: true }).click();
	await expectArtwork('bus', 'rail');
	await expect(page.getByText(selectionCount)).toHaveCount(0);
	await expect(page.getByText('Line comparison', { exact: true })).toHaveCount(0);
	await expect(page.getByRole('img')).toHaveAccessibleName(/Bus 001 .*Northeast Corridor/);
	await page.getByRole('button', { name: 'Hudson-Bergen Light Rail' }).click();
	await expectArtwork('bus', 'rail', 'light-rail');
	await page.getByRole('button', { name: 'Bus', exact: true }).click();
	await page.getByRole('button', { name: /002 Jersey City/ }).click();
	await expectArtwork('bus', 'rail', 'light-rail');
	await page.getByRole('button', { name: 'Remove Bus 001' }).click();
	await expectArtwork('bus', 'rail', 'light-rail');
	await page.getByRole('button', { name: 'Remove Bus 002' }).click();
	await expectArtwork('rail', 'light-rail');
	await page.getByRole('button', { name: 'Clear all' }).click();
	await expectArtwork('bus');
	const welcome = page.locator('.no-lines');
	const welcomeText = await welcome.innerText();
	await page.getByRole('button', { name: 'Rail', exact: true }).click();
	await expectArtwork('rail');
	await expect(welcome).toHaveText(welcomeText, { useInnerText: true });
	await page.getByRole('button', { name: 'Light rail', exact: true }).click();
	await expectArtwork('light-rail');
	await expect(welcome).toHaveText(welcomeText, { useInnerText: true });
	await expect(page.getByRole('img')).toHaveCount(0);
	await page.goBack();
	await expect(page).toHaveURL('/chart/train');
	await expectArtwork('rail');
	await page.goForward();
	await expect(page).toHaveURL('/chart/light-rail');
	await expectArtwork('light-rail');
	await page.goBack();
	await expect(page).toHaveURL('/chart/train');
	await page.goBack();
	await expect(page).toHaveURL('/chart/bus');
	await expectArtwork('bus');
	await page.goBack();
	await expectArtwork('rail', 'light-rail');
});

const indexedBusLink = '/chart/bus?lines=bus-119,bus-010,bus-125,bus-088&chart=indexed';
const indexedBusLabels = ['Bus 119', 'Bus 010', 'Bus 125', 'Bus 088'];

test.describe('shared links before the app starts', () => {
	test.use({ javaScriptEnabled: false });

	test('renders the indexed comparison in the initial response', async ({ page }) => {
		await page.goto(indexedBusLink);
		await expect(page.locator('.chip-name')).toHaveText(indexedBusLabels);
		await expect(page.getByRole('img')).toHaveAccessibleName(/^Ridership index by fiscal year/);
		await expect(page.locator('g[data-line]')).toHaveCount(4);
		await expect(page.locator('.no-lines')).toHaveCount(0);
	});
});

test('a mobile reload opens the shared chart even when the picker was open', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto(indexedBusLink);
	const picker = page.locator('#line-selector');
	await expect(picker).toBeAttached();
	await expect(picker).toBeHidden();
	await page.getByRole('button', { name: 'Select lines', exact: true }).click();
	await expect(picker).toBeVisible();
	await page.reload();
	await expect(picker).toBeAttached();
	await expect(picker).toBeHidden();
	await expect(page).toHaveURL(indexedBusLink);
	await expect(page.locator('.chip-name')).toHaveText(indexedBusLabels);
	await expect(page.getByRole('button', { name: 'Indexed chart', pressed: true })).toBeVisible();
	await page.getByRole('button', { name: 'Select lines', exact: true }).click();
	await expect(picker).toBeVisible();
});

test('keeps the last route when a copied link has a Markdown escape', async ({ page }) => {
	await page.goto(indexedBusLink.replace('&chart', '%5C&chart'));
	await expect(page).toHaveURL(indexedBusLink);
	await expect(page.locator('.chip-name')).toHaveText(indexedBusLabels);
	await expect(page.getByRole('img')).toHaveAccessibleName(/^Ridership index by fiscal year/);
});

test('shares an ordered selection across modes in a fresh tab', async ({ page }) => {
	await page.goto('/chart?source=newsletter#chart');
	await page.getByRole('button', { name: '001 Newark – Jersey City', exact: true }).click();
	await page.getByRole('button', { name: 'Rail', exact: true }).click();
	await page.getByRole('button', { name: 'Montclair-Boonton to Hoboken' }).click();
	await page.getByRole('button', { name: 'Light rail', exact: true }).click();
	await page.getByRole('button', { name: 'Hudson-Bergen Light Rail' }).click();
	await expect(page).toHaveURL(
		(url) => url.searchParams.get('lines') === 'bus-001,rail-MOBO-HOB,light_rail-HBLR'
	);
	const url = new URL(page.url());
	expect(url.pathname).toBe('/chart/light-rail');
	expect(url.searchParams.get('source')).toBe('newsletter');
	expect(url.hash).toBe('#chart');

	const shared = await page.context().newPage();
	await shared.goto(page.url());
	await expect(shared.locator('.chip-name')).toHaveText([
		'Bus 001',
		'Montclair-Boonton to Hoboken',
		'Hudson-Bergen Light Rail'
	]);
	await expect(shared.locator('g[data-line]')).toHaveCount(3);
	await shared.close();
	await page.getByRole('button', { name: 'Clear all' }).click();
	await expect(page).toHaveURL('/chart/light-rail?source=newsletter#chart');
});

test('shares the metric and chart across line edits and reloads', async ({ page }) => {
	await page.goto('/chart?source=newsletter&lines=bus-001#chart');
	await page.getByRole('button', { name: 'Indexed chart' }).click();
	await page.getByRole('button', { name: 'Fare recovery', exact: true }).click();
	await page.getByRole('button', { name: /002 Jersey City/ }).click();
	await expect(page).toHaveURL((url) => url.searchParams.get('lines') === 'bus-001,bus-002');
	const url = new URL(page.url());
	expect(url.searchParams.get('metric')).toBe('fare-recovery');
	expect(url.searchParams.get('chart')).toBe('indexed');
	expect(url.searchParams.get('source')).toBe('newsletter');
	expect(url.hash).toBe('#chart');

	const shared = await page.context().newPage();
	await shared.goto(url.href);
	const chart = shared.getByRole('img');
	await expect(chart).toHaveAccessibleName(/^Fare recovery index by fiscal year/);
	await shared.getByRole('button', { name: 'Remove Bus 001' }).click();
	await expect(shared).toHaveURL((url) => url.searchParams.get('lines') === 'bus-002');
	await shared.reload();
	await expect(shared.locator('.chip-name')).toHaveText(['Bus 002']);
	await expect(chart).toHaveAccessibleName(/^Fare recovery index by fiscal year/);
	await shared.close();
});

test('restores metric and chart changes with Back and Forward', async ({ page }) => {
	await page.goto('/chart?lines=bus-001');
	const chart = page.getByRole('img');
	await page.getByRole('button', { name: 'Stacked chart' }).click();
	await expect(page).toHaveURL((url) => url.searchParams.get('chart') === 'stacked');
	await page.getByRole('button', { name: 'Fare recovery', exact: true }).click();
	await expect(page).toHaveURL(
		({ searchParams }) =>
			searchParams.get('metric') === 'fare-recovery' && !searchParams.has('chart')
	);
	await page.goBack();
	await expect(chart).toHaveAccessibleName(/^Stacked ridership by fiscal year/);
	await page.goBack();
	await expect(page).toHaveURL('/chart?lines=bus-001');
	await expect(chart).toHaveAccessibleName(/^Ridership by fiscal year/);
	await page.goForward();
	await expect(chart).toHaveAccessibleName(/^Stacked ridership by fiscal year/);
	await page.goForward();
	await expect(chart).toHaveAccessibleName(/^Fare recovery by fiscal year/);
	await page.getByRole('button', { name: 'Ridership', exact: true }).click();
	await expect(chart).toHaveAccessibleName(/^Stacked ridership by fiscal year/);
	await expect(page).toHaveURL(
		({ searchParams }) => searchParams.get('chart') === 'stacked' && !searchParams.has('metric')
	);
	await page.getByRole('button', { name: 'Line chart' }).click();
	await expect(page).toHaveURL('/chart?lines=bus-001');
});

test('falls back to a ridership line chart for unknown settings', async ({ page }) => {
	await page.goto('/chart?lines=bus-001&metric=unknown&chart=unknown');
	await expect(page.getByRole('img')).toHaveAccessibleName(/^Ridership by fiscal year/);
});

test('undoing consecutive selections preserves Forward history', async ({ page }) => {
	await page.goto('/chart');
	const first = page.getByRole('button', { name: '001 Newark – Jersey City', exact: true });
	const second = page.getByRole('button', { name: /002 Jersey City/ });
	const selected = page.locator('.chip-name');
	await first.click();
	await second.click();
	await expect(selected).toHaveText(['Bus 001', 'Bus 002']);

	await second.click();
	await expect(page).toHaveURL('/chart?lines=bus-001');
	await expect(second).toHaveAttribute('aria-pressed', 'false');
	await page.getByRole('button', { name: 'Remove Bus 001' }).click();
	await expect(page).toHaveURL('/chart');
	await expect(selected).toHaveCount(0);

	await page.goForward();
	await expect(selected).toHaveText(['Bus 001']);
	await page.goForward();
	await expect(selected).toHaveText(['Bus 001', 'Bus 002']);
});

test('unchecking after a reload returns to the previous URL', async ({ page }) => {
	const original = '/chart/train?source=newsletter&lines=rail-NEC#chart';
	await page.goto(original);
	const coast = page.getByRole('button', { name: 'NJCL North Jersey Coast Line', exact: true });
	await coast.click();
	const comparison = '/chart/train?source=newsletter&lines=rail-NEC,rail-NJCL#chart';
	await expect(page).toHaveURL(comparison);
	await page.reload();
	await expect(coast).toHaveAttribute('aria-pressed', 'true');
	await coast.click();
	await expect(page).toHaveURL(original);
	await page.goForward();
	await expect(page).toHaveURL(comparison);
	await expect(coast).toHaveAttribute('aria-pressed', 'true');
});

test('restores selections with Back and Forward through removal and clearing', async ({ page }) => {
	await page.goto('/chart');
	const selected = page.locator('.chip-name');
	const empty = page.getByRole('heading', { name: 'Select a line to start' });
	const active = page.getByRole('navigation', { name: 'Explorer view' }).locator('[aria-current]');
	await expect(empty).toBeVisible();
	await page.getByRole('button', { name: '001 Newark – Jersey City', exact: true }).click();
	await expect(page).toHaveURL('/chart?lines=bus-001');
	await expect(active).toHaveText('Select lines');
	await expect(selected).toHaveText(['Bus 001']);
	await page.getByRole('button', { name: /002 Jersey City/ }).click();
	await expect(selected).toHaveText(['Bus 001', 'Bus 002']);
	await page.getByRole('button', { name: 'Remove Bus 001' }).click();
	await expect(page).toHaveURL((url) => url.searchParams.get('lines') === 'bus-002');
	await page.getByRole('button', { name: 'Clear all' }).click();
	await expect(page).toHaveURL('/chart');
	await expect(empty).toBeVisible();
	await expect(active).toHaveText('Select lines');

	await page.goBack();
	await expect(selected).toHaveText(['Bus 002']);
	await expect(page.locator('[data-line="bus-002"] line').first()).toHaveAttribute(
		'stroke',
		'#14813d'
	);
	await page.goBack();
	await expect(selected).toHaveText(['Bus 001', 'Bus 002']);
	await page.goBack();
	await expect(selected).toHaveText(['Bus 001']);
	await page.goBack();
	await expect(page).toHaveURL('/chart');
	await expect(empty).toBeVisible();
	await page.goForward();
	await expect(selected).toHaveText(['Bus 001']);
	await page.goForward();
	await expect(selected).toHaveText(['Bus 001', 'Bus 002']);
	await page.goForward();
	await expect(selected).toHaveText(['Bus 002']);
	await page.goForward();
	await expect(empty).toBeVisible();
	await page.reload();
	await expect(page).toHaveURL('/chart');
	await expect(empty).toBeVisible();
});

test('ignores unknown and duplicate lines in shared URLs', async ({ page }) => {
	await page.goto('/chart?lines=rail-NEC,unknown,bus-002,rail-NEC');
	await expect(page.locator('.chip-name')).toHaveText(['Northeast Corridor', 'Bus 002']);
});

test('shows contract routes with full years and hides partial-only and zero-only routes', async ({
	page
}) => {
	await page.goto('/chart?lines=bus-007,bus-307,bus-318,bus-460,bus-655,bus-879');
	await expect(page).toHaveURL('/chart');
	await expect(page.getByRole('heading', { name: 'Select a line to start' })).toBeVisible();
	const picker = page.locator('.lists');
	await expect(picker.locator('.list-heading')).toHaveText(['Totals 4', 'Bus routes 266']);
	const search = page.getByRole('searchbox');
	await search.fill('007');
	await expect(picker.getByText('No matching routes.')).toBeVisible();
	await search.press('Enter');
	await expect(page).toHaveURL('/chart');

	await search.fill('New Brunswick');
	await expect(picker.locator('.badge')).toHaveText(['810', '811', '814', '815', '818']);
	await picker.getByRole('button', { name: '810 New Brunswick – Woodbridge Center' }).click();
	await expect(page).toHaveURL('/chart?lines=bus-810');
	await expect(page.getByRole('img')).toHaveAccessibleName(/FY 2025 127,901, FY 2026 unavailable/);
	await expect(page.locator('[data-line="bus-810"] line')).toHaveCount(7);
	await expect(page.locator('.summary')).toContainText('Passenger trips in FY 2025');
	await expect(page.getByRole('row', { name: /FY 2018/ }).getByRole('cell')).toHaveText([
		'193,263',
		'—',
		'—'
	]);

	await page.goto('/chart?lines=bus-007,bus-810,bus-811,bus-814,bus-815,bus-818');
	await expect(page.locator('.chip-name')).toHaveText([
		'Bus 810',
		'Bus 811',
		'Bus 814',
		'Bus 815',
		'Bus 818'
	]);
});

const lightRailDivisions = {
	HBLR: 'Hudson-Bergen Light Rail',
	NLR: 'Newark Light Rail',
	RL: 'Southern Light Rail (River LINE)'
};

test('lists totals first and compares the three mode totals', async ({ page }) => {
	await page.goto('/chart');
	const picker = page.locator('.lists');
	const options = picker.getByRole('button');
	for (const [mode, placeholder, total, ...divisions] of [
		[
			'Bus',
			'Route or total',
			'All bus routes',
			'Northern Division',
			'Central Division',
			'Southern Division'
		],
		[
			'Rail',
			'Line or total',
			'All rail lines',
			'Hoboken Division',
			'Newark Division',
			'Atlantic City Line'
		],
		['Light rail', 'Division or total', 'All light rail', ...Object.values(lightRailDivisions)]
	]) {
		await page.getByRole('button', { name: mode, exact: true }).click();
		await expect(page.getByRole('heading', { name: 'Select lines', exact: true })).toBeVisible();
		await expect(picker.locator('.list-heading').first()).toContainText('Totals');
		await expect(page.getByRole('searchbox')).toHaveAttribute('placeholder', placeholder);
		await expect(options.first()).toHaveAccessibleName(total);
		for (const [index, division] of divisions.entries()) {
			await expect(options.nth(index + 1)).toHaveAccessibleName(division);
		}
		if (mode === 'Light rail') {
			await expect(picker.locator('.list-heading')).toHaveCount(1);
			await expect(options).toHaveCount(divisions.length + 1);
			await expect(picker.locator('.badge')).toHaveCount(0);
		} else {
			await expect(options.nth(divisions.length + 1).locator('.badge')).toBeVisible();
		}
		await options.first().click();
		await expect(options.first()).toHaveAttribute('aria-pressed', 'true');
	}
	await expect(page).toHaveURL('/chart/light-rail?lines=bus-ALL,rail-ALL,light_rail-ALL');
	await page.reload();
	await expect(page.locator('.summary strong')).toHaveText('216,055,439');
	await expect(page.getByText(selectionCount)).toHaveCount(0);
	await expect(page.getByRole('img')).toHaveAccessibleName(
		/FY 2026 All bus routes 130,225,270, All rail lines 63,113,728, All light rail 22,716,441/
	);
	await page
		.getByRole('button', {
			name: /FY 2018 All bus routes 151,444,700, All rail lines 85,430,176, All light rail 23,692,554/
		})
		.focus();
	await expect(page.locator('.summary strong')).toHaveText('260,567,430');
	const dotted = page.locator('g[data-line] line[stroke-dasharray]');
	const estimateNote = page
		.getByRole('region', { name: 'Annual trend' })
		.getByText(/^\* Dotted lines show FY 2026 estimates/);
	await expect(estimateNote).toHaveCount(0);
	// Both years include estimates for the six Hudson routes and Route 463.
	await expect(page.getByText(busEstimateNote)).toBeVisible();
	await expect(dotted).toHaveCount(2);
	await expect(page.locator('g[data-line="bus-ALL"] line[stroke-dasharray]')).toHaveCount(2);
	await expect(page.getByRole('img')).toHaveAccessibleName(
		/FY 2021 All bus routes estimated 74,716,177.*FY 2022 All bus routes estimated 102,655,175/
	);
	await page.getByRole('button', { name: 'Fare recovery', exact: true }).click();
	const cells = (year: number) => page.getByRole('row', { name: 'FY ' + year }).getByRole('cell');
	await expect(page.getByRole('button', { name: /^(Board|OPRA)$/ })).toHaveCount(0);
	await expect(cells(2018)).toHaveText(['54.7%', '69.1%', '24.1%']);
	await expect(cells(2024)).toHaveText(['34.6%', '37.3%', '10.6%']);
	await expect(cells(2025)).toHaveText(['38.8%', '41.5%', '11.9%']);
	const estimates = ['Est. 35.4%', 'Est. 39.2%', 'Est. 11.8%'];
	await expect(cells(2026)).toHaveText(estimates);
	await expect(page.locator('.chip b')).toHaveText(estimates);
	await expect(estimateNote).toBeVisible();
	await expect(page.getByText(busEstimateNote)).toHaveCount(0);
	await expect(page.getByRole('img')).toHaveAccessibleDescription(
		/FY 2025 percentage-point gap between board and OPRA figures/
	);
	await expect(dotted).toHaveCount(3);
	for (const mode of ['bus', 'rail', 'light_rail']) {
		const last = page.locator(`g[data-line="${mode}-ALL"] line`).last();
		await expect(last).toHaveAttribute('stroke-dasharray', '0 6');
		await expect(last).toHaveAttribute('stroke-linecap', 'round');
	}
	await page.getByRole('button', { name: /^FY 2025 All bus routes/ }).focus();
	await expect(estimateNote).toBeVisible();
	await expect(page.locator('.chip b')).toHaveText(['38.8%', '41.5%', '11.9%']);
	await page.getByRole('button', { name: 'Indexed chart' }).click();
	await expect(page.locator('.chip b')).toHaveText(['Est. 64.7%', 'Est. 56.7%', 'Est. 49.0%']);
	await expect(estimateNote).toBeVisible();
	await expect(dotted).toHaveCount(3);
	await expect(cells(2026)).toHaveText(estimates);
});

test('marks only FY 2026 mode fare recovery as estimated on a phone', async ({ page }) => {
	await page.setViewportSize({ width: 320, height: 760 });
	await page.goto('/chart?lines=bus-ALL');
	const latest = page
		.getByRole('row', { name: /FY 2026/ })
		.getByRole('cell')
		.last();
	await expect(latest).toHaveText('Est. 35.4%');
	await expect(page.locator('.summary')).not.toContainText(/estimat/i);
	await page.getByRole('button', { name: 'Fare recovery', exact: true }).click();
	await expect(page.locator('.summary strong')).toHaveText('35.4%');
	await expect(page.locator('.summary')).toContainText('FY 2026 (estimated)');
	await expect(page.getByText(/Dotted lines show FY 2026 estimates/)).toBeVisible();
	await expect(page.locator('.summary .delta')).toHaveText('−3.4 pp');
	await expect(page.locator('.plot circle[r="5"]')).toHaveCount(9);
	await page.getByRole('button', { name: 'FY 2026 estimated 35.4%', exact: true }).focus();
	await expect(page.locator('.tooltip')).toContainText('FY 2026 (estimated)');
	await page.getByRole('button', { name: 'Indexed chart' }).click();
	await expect(page.locator('.summary .base')).toHaveText('FY 2018 = 100%');
	await expect(page.locator('.summary strong')).toHaveText('64.7%');
	await page.getByRole('button', { name: /^FY 2026 estimated 35\.4%, index 64\.7%,/ }).hover();
	await expect(page.locator('.tooltip b')).toHaveText('64.7% · −35.3%');
	await page.getByRole('button', { name: 'Ridership', exact: true }).click();
	await expect(latest).toHaveText('Est. 35.4%');
	await expect(page.getByText(/Dotted lines show FY 2026 estimates/)).toHaveCount(0);
	await expect(page.locator('.summary')).not.toContainText(/estimat/i);
	const pending = page.waitForEvent('download');
	await page.getByText('Download CSV').click();
	const csv = await readFile(await (await pending).path(), 'utf8');
	expect(csv).toMatch(/"2026","130225270","0\.354",.*"mode","estimated_board_excluding_overhead"$/);
	expect(csv).toMatch(/"2018","151444700","0.547",.*"mode","board_excluding_overhead"\r/);
	expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});

test('division icons show each share of full-year trips on the same mode', async ({ page }) => {
	await page.goto('/chart');
	const picker = page.locator('.lists');
	for (const [mode, shares] of [
		[
			'Bus',
			{ 'Northern Division': '49.7%', 'Central Division': '40.7%', 'Southern Division': '9.6%' }
		],
		[
			'Light rail',
			{
				[lightRailDivisions.HBLR]: '70.4%',
				[lightRailDivisions.NLR]: '22.2%',
				[lightRailDivisions.RL]: '7.4%'
			}
		],
		[
			'Rail',
			{ 'Hoboken Division': '38.8%', 'Newark Division': '60.4%', 'Atlantic City Line': '0.8%' }
		]
	] as const) {
		await page.getByRole('button', { name: mode, exact: true }).click();
		const slices = new Set<string>();
		for (const [name, percent] of Object.entries(shares)) {
			const row = picker.getByRole('button', { name, exact: true });
			await expect(row).toHaveAccessibleDescription(
				`${percent} of FY 2026 ${mode.toLowerCase()} trips`
			);
			const slice = row.locator('svg path[fill="currentColor"]');
			slices.add((await slice.getAttribute('d'))!);
		}
		expect(slices.size).toBe(3);
	}

	await page.getByRole('searchbox').fill('Atlantic City');
	const row = picker.getByRole('button', { name: 'Atlantic City Line', exact: true });
	const icon = row.locator(':scope > svg');
	await icon.hover();
	await expect(page.getByRole('tooltip')).toHaveText('0.8% of FY 2026 rail trips');
	await icon.click();
	await expect(row).toHaveAttribute('aria-pressed', 'true');
	await expect(page.getByRole('tooltip')).toBeHidden();
});

test('counts overlapping bus selections once and exports each series', async ({ page }) => {
	await page.goto('/chart?lines=bus-006');
	const search = page.getByRole('searchbox');
	await search.fill('northern');
	await search.press('Enter');
	await expect(page).toHaveURL('/chart?lines=bus-006,bus-NORTHERN');
	const trips = page.locator('.summary strong');
	// Greenville's 006 is already part of the Northern Division.
	await expect(trips).toHaveText('64,703,882');
	await expect(page.getByText(selectionCount)).toHaveCount(0);
	await search.fill('001');
	await search.press('Enter');
	await expect(trips).toHaveText('68,747,037');
	await search.clear();
	await page.getByRole('button', { name: 'All bus routes', exact: true }).click();
	await expect(trips).toHaveText('130,225,270');
	await expect(page.locator('g[data-line]')).toHaveCount(4);
	await page.getByRole('button', { name: 'Stacked chart' }).click();
	await expect(page.locator('g[data-line]')).toHaveCount(1);
	await expect(page.locator('g[data-line="bus-ALL"] path').first()).toBeVisible();
	await expect(trips).toHaveText('130,225,270');
	await expect(page.locator('.chip')).toHaveCount(4);
	await expect(page.getByRole('row', { name: /FY 2026/ }).getByRole('cell')).toHaveText([
		'330,618',
		'64,703,882',
		'4,043,155',
		'130,225,270'
	]);
	await page.getByRole('button', { name: /FY 2019 / }).focus();
	await expect(trips).toHaveText('150,893,698');
	const pending = page.waitForEvent('download');
	await page.getByText('Download CSV').click();
	const download = await pending;
	const csv = await readFile(await download.path(), 'utf8');
	expect(csv).toContain('"bus","NORTHERN","Northern Division","2026","64703882",,"sum"');
	expect(csv).toMatch(
		/"bus","ALL","All bus routes","2026","130225270","0\.354",.*"mode","estimated_board_excluding_overhead"/
	);
	expect(csv).toMatch(
		/"bus","ALL","All bus routes","2025","\d+","0.388",.*"mode","board_excluding_overhead"/
	);
});

test('adds individual lines and the rest of one division as separate history steps', async ({
	page
}) => {
	const original = '/chart?lines=rail-NEWARK,rail-HOBOKEN,rail-MNE';
	await page.goto(original);
	const newark = page.getByRole('region', { name: 'Newark Division lines' });
	const hoboken = page.getByRole('region', { name: 'Hoboken Division lines' });
	const coast = newark.getByRole('button', { name: /^NJCL.*North Jersey Coast Line/ });
	await expect(hoboken.getByRole('button', { name: /^MNE / })).toHaveAttribute(
		'aria-pressed',
		'true'
	);
	await coast.click();
	await expect(coast).toHaveAttribute('aria-pressed', 'true');
	await expect(page).toHaveURL(original + ',rail-NJCL');
	await newark.getByRole('button', { name: 'Select all' }).click();
	const comparison = original + ',rail-NJCL,rail-NEC,rail-RVL';
	await expect(page).toHaveURL(comparison);
	await expect(page.locator('.summary strong')).toHaveText('62,613,042');
	await page.goBack();
	await expect(page).toHaveURL(original + ',rail-NJCL');
	await page.goForward();
	await expect(page).toHaveURL(comparison);
	await page.reload();
	await expect(
		newark.getByRole('button', { name: /^(NEC|NJCL|RVL)\b/, pressed: true })
	).toHaveCount(3);
	await newark.getByRole('button', { name: 'Deselect all' }).click();
	await expect(page).toHaveURL(original);
	await expect(coast).toHaveAttribute('aria-pressed', 'false');
	await page.getByRole('button', { name: /^Remove Hoboken Division/ }).click();
	await expect(hoboken).toHaveCount(0);
	await expect(page).toHaveURL('/chart?lines=rail-NEWARK,rail-MNE');
});

test('shows eligible division members independently of the picker', async ({ page }) => {
	await page.goto('/chart?lines=bus-NORTHERN');
	await page.getByRole('button', { name: 'Rail', exact: true }).click();
	const northern = page.getByRole('region', { name: 'Northern Division routes' });
	await northern.getByRole('button', { name: 'Show all 96 routes' }).click();
	await expect(northern.getByRole('button', { name: /^Bus 043\b/ })).toHaveCount(0);
	const route = northern.getByRole('button', { name: /^Bus 083 Hackensack/ });
	await route.click();
	await expect(page.locator('g[data-line="bus-083"] line').first()).toBeVisible();
	await expect(page.locator('.summary strong')).toHaveText('64,703,882');
	await northern.getByRole('button', { name: 'Show fewer routes' }).click();
	await expect(route).toHaveAttribute('aria-pressed', 'true');
	await page.getByRole('button', { name: 'Bus', exact: true }).click();
	await expect(
		page.locator('.lists').getByRole('button', { name: /083 Hackensack/ })
	).toHaveAttribute('aria-pressed', 'true');
});

test('adds all routes in a bus division on a narrow phone', async ({ page }) => {
	await page.setViewportSize({ width: 320, height: 760 });
	await page.goto('/chart?lines=bus-NORTHERN,bus-001');
	const northern = page.getByRole('region', { name: 'Northern Division routes' });
	const routes = northern.getByRole('button', { name: /^Bus \d{3}/ });
	await expect(routes).toHaveCount(96);
	await expect(northern.getByRole('button', { name: /^Bus 006.*Ocean Avenue/ })).toBeVisible();
	await northern.getByRole('button', { name: 'Select all' }).click();
	await expect(northern.getByRole('button', { name: /^Bus \d{3}/, pressed: true })).toHaveCount(96);
	const chart = page.getByRole('group', { name: 'Selected lines' });
	await expect(chart.getByRole('button')).toHaveCount(98);
	await expect(page.locator('.summary strong')).toHaveText('68,747,037');
	expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
	await page.goBack();
	await expect(page).toHaveURL('/chart?lines=bus-NORTHERN,bus-001');
});

test('compares rail divisions on a phone without inferring fare recovery', async ({ page }) => {
	await page.setViewportSize({ width: 320, height: 760 });
	await page.goto('/');
	await page.getByRole('button', { name: 'Select a line', exact: true }).click();
	await expect(page).toHaveURL('/chart/bus');
	await expect(page.getByRole('button', { name: 'Select lines', exact: true })).toBeFocused();
	await page.getByRole('button', { name: 'Rail', exact: true }).click();
	await expect(page.getByRole('button', { name: 'NEC Northeast Corridor' })).toBeInViewport();
	for (const name of ['Hoboken Division', 'Newark Division', 'Atlantic City Line']) {
		await page.getByRole('button', { name, exact: true }).click();
	}
	await page.getByRole('button', { name: 'Done' }).click();
	await expect(page).toHaveURL('/chart?lines=rail-HOBOKEN,rail-NEWARK,rail-ATLANTIC-CITY');
	await expect(page.locator('.summary strong')).toHaveText('63,113,728');
	await expect(page.getByRole('row', { name: /FY 2026/ }).getByRole('cell')).toHaveText([
		'24,485,715',
		'38,127,327',
		'500,686'
	]);
	await page.getByRole('button', { name: 'Fare recovery', exact: true }).click();
	await expect(page.getByText('No annual fare recovery figures')).toBeVisible();
	expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

test('shows and shares every commuter rail line by abbreviation', async ({ page }) => {
	const lines = {
		NEC: 'Northeast Corridor',
		NJCL: 'North Jersey Coast Line',
		RVL: 'Raritan Valley',
		MNE: 'Morristown / Morris & Essex',
		'MOBO-HOB': 'Montclair-Boonton to Hoboken',
		MNEG: 'Gladstone Branch',
		'MOBO-NYP': 'Montclair-Boonton to New York',
		PVL: 'Pascack Valley',
		MNBN: 'Main / Bergen County',
		PJL: 'Port Jervis',
		ACRL: 'Atlantic City',
		'MNE-ALL': 'Morris & Essex with Gladstone',
		'MOBO-ALL': 'Montclair-Boonton (both terminals)'
	};
	await page.goto('/chart');
	await page.getByRole('button', { name: 'Rail', exact: true }).click();
	await expect(page.locator('.route .badge.rail')).toHaveCount(Object.keys(lines).length);
	for (const [code, name] of Object.entries(lines)) {
		await page.getByRole('searchbox').fill(code.toLowerCase());
		const route = page.getByRole('button', { name: `${code} ${name}`, exact: true });
		await expect(route.locator('.badge')).toHaveText(code);
		await route.click();
	}
	const ids = Object.keys(lines).map((code) => 'rail-' + code);
	await expect(page).toHaveURL((url) => url.searchParams.get('lines') === ids.join(','));
	await page.reload();
	await expect(page.locator('.chip-name')).toHaveText(Object.values(lines));
	for (const code of ['NEC', 'NJCL', 'RVL', 'PVL', 'MNBN', 'ACRL', 'MNE-ALL', 'MOBO-ALL']) {
		await expect(page.locator(`[data-line="rail-${code}"] line`)).toHaveCount(8);
	}
	await page.goBack();
	await expect(page.locator('.chip-name')).toHaveText(Object.values(lines).slice(0, -1));
	await page.goForward();
	await expect(page.locator('.chip-name')).toHaveText(Object.values(lines));
});

test('shows combined and individual lines without changing the Hoboken total', async ({ page }) => {
	await page.goto(
		'/chart?lines=rail-HOBOKEN,rail-MNE-ALL,rail-MOBO-ALL,rail-MNE,rail-MNEG,rail-MOBO-HOB,rail-MOBO-NYP,rail-PJL'
	);
	const hoboken = page.getByRole('region', { name: 'Hoboken Division lines' });
	await expect(
		hoboken.getByRole('button', { name: /^(MNE|MOBO)-ALL /, pressed: true })
	).toHaveCount(2);
	await expect(page.getByRole('row', { name: /^FY 2022/ }).getByRole('cell')).toHaveText([
		'12,980,072',
		'7,148,862',
		'1,956,346',
		'—',
		'—',
		'—',
		'—',
		'—'
	]);
	await expect(page.getByRole('row', { name: /^FY 2023/ }).getByRole('cell')).toHaveText([
		'20,440,299',
		'10,224,605',
		'3,576,597',
		'8,898,958',
		'1,325,647',
		'1,229,255',
		'2,347,342',
		'545,809'
	]);
	await expect(page.locator('.summary strong')).toHaveText('24,485,715');
	await page.getByRole('button', { name: /^FY 2022 Hoboken Division/ }).focus();
	await expect(page.locator('.summary strong')).toHaveText('12,980,072');
});

test('counts each rail group once and exports reported counts followed by sums', async ({
	page
}) => {
	// Select one component before its group and the other after its group.
	await page.goto('/chart/train?lines=rail-MNE,rail-MNE-ALL,rail-MOBO-ALL,rail-MOBO-HOB');
	const trips = page.locator('.summary strong');
	await expect(trips).toHaveText('16,287,344');
	await page.getByRole('button', { name: /^MNEG / }).click();
	await page.getByRole('button', { name: /^MOBO-NYP / }).click();
	await expect(page.locator('g[data-line]')).toHaveCount(6);
	await expect(trips).toHaveText('16,287,344');
	await page.getByRole('button', { name: /^FY 2022 / }).focus();
	await expect(trips).toHaveText('9,105,208');
	await page.getByRole('button', { name: /^FY 2023 / }).focus();
	await expect(trips).toHaveText('13,801,202');

	await page.getByRole('button', { name: 'Fare recovery', exact: true }).click();
	const ratioCells = (year: number) =>
		page.getByRole('row', { name: `FY ${year}` }).getByRole('cell');
	await expect(ratioCells(2018)).toHaveText(['—', '53.6%', '50.8%', '—', '—', '—']);
	await expect(ratioCells(2025).nth(1)).toHaveText('30.7%');
	await expect(ratioCells(2025).nth(2)).toHaveText('30.1%');
	// The FY 2026 projection does not supply a published group ratio.
	await expect(ratioCells(2026).nth(1)).toHaveText('—');
	await expect(ratioCells(2026).nth(2)).toHaveText('—');

	const pending = page.waitForEvent('download');
	await page.getByText('Download CSV').click();
	const download = await pending;
	const csv = (await readFile(await download.path(), 'utf8')).split('\r\n');
	const groups = {
		'MNE-ALL': {
			counts: [
				16081250, 17488200, 12674554, 3543386, 7148862, 10224605, 11314443, 11591230, 11929425
			],
			ratios: [0.536, 0.529, 0.497, 0.229, 0.191, 0.265, 0.286, 0.307]
		},
		'MOBO-ALL': {
			counts: [5686760, 5605514, 4617536, 798592, 1956346, 3576597, 4114587, 4246806, 4357919],
			ratios: [0.508, 0.465, 0.499, 0.202, 0.177, 0.234, 0.263, 0.301]
		}
	};
	for (const [code, { counts, ratios }] of Object.entries(groups)) {
		const rows = csv.filter((row) => row.startsWith(`"rail","${code}",`));
		expect(rows).toHaveLength(9);
		for (const [index, count] of counts.entries()) {
			const year = 2018 + index;
			const status = year < 2023 ? 'reported' : 'sum';
			const ratio = index < ratios.length ? `"${ratios[index]}"` : '';
			expect(rows[index]).toContain(`"${year}","${count}",${ratio},"${status}","12",,,"line"`);
		}
	}
});

test('searches and shares light rail divisions by abbreviation', async ({ page }) => {
	await page.goto('/chart');
	await page.getByRole('button', { name: 'Light rail', exact: true }).click();
	const search = page.getByRole('searchbox');
	const matches = page.locator('.lists').getByRole('button');
	await search.fill('River');
	await expect(matches).toHaveAccessibleName(lightRailDivisions.RL);
	for (const [code, name] of Object.entries(lightRailDivisions)) {
		await search.fill(code.toLowerCase());
		await expect(matches).toHaveAccessibleName(name);
		await matches.click();
	}
	await expect(page).toHaveURL(
		'/chart/light-rail?lines=light_rail-HBLR,light_rail-NLR,light_rail-RL'
	);
	await page.reload();
	await expect(page.locator('.chip-name')).toHaveText(Object.values(lightRailDivisions));
});

test('counts light rail divisions once and retains their reported fare recovery', async ({
	page
}) => {
	await page.goto('/chart/light-rail?lines=light_rail-HBLR,light_rail-NLR,light_rail-RL');
	const trips = page.locator('.summary strong');
	await expect(trips).toHaveText('22,716,441');
	const first = page.getByRole('row', { name: /FY 2018/ }).getByRole('cell');
	await expect(first).toHaveText(['15,526,126', '5,431,405', '2,735,023']);
	await page.getByRole('button', { name: 'Fare recovery', exact: true }).click();
	const note = page.getByText(/Dotted lines show FY 2026 estimates/);
	await expect(note).toHaveCount(0);
	await expect(page.getByRole('button', { name: 'Board', exact: true })).toHaveCount(0);
	await page.getByRole('button', { name: 'Ridership', exact: true }).click();
	await page.getByRole('button', { name: 'All light rail', exact: true }).click();
	await expect(trips).toHaveText('22,716,441');
	await expect(
		page
			.getByRole('row', { name: /FY 2019/ })
			.getByRole('cell')
			.first()
	).toHaveText('15,921,335');
	const latest = page.getByRole('row', { name: /FY 2026/ }).getByRole('cell');
	await expect(latest).toHaveText(['15,992,819', '5,052,624', '1,670,998', '22,716,441']);
	await page.getByRole('button', { name: 'Fare recovery', exact: true }).click();
	await expect(first).toHaveText(['33.5%', '34.1%', '10.2%', '24.1%']);
	await expect(latest).toHaveText(['10.5%', '20.7%', '2.0%', 'Est. 11.8%']);
	await expect(note).toBeVisible();
	await expect(page.locator('g[data-line] line[stroke-dasharray]')).toHaveCount(1);
	await expect(page.locator('g[data-line="light_rail-ALL"] line').last()).toHaveAttribute(
		'stroke-dasharray',
		'0 6'
	);
	await expect(page.locator('.chip b')).toHaveText(['10.5%', '20.7%', '2.0%', 'Est. 11.8%']);
	const pending = page.waitForEvent('download');
	await page.getByText('Download CSV').click();
	const download = await pending;
	const rows = (await readFile(await download.path(), 'utf8')).split('\r\n');
	expect(rows[0]).toMatch(/"level","mode_recovery_series"$/);
	expect(rows.filter((row) => row.endsWith('"division",'))).toHaveLength(27);
	expect(rows.filter((row) => row.endsWith('"mode","board_excluding_overhead"'))).toHaveLength(8);
	expect(rows.at(-1)).toMatch(/"mode","estimated_board_excluding_overhead"$/);
	expect(rows[1]).toMatch(/^"light_rail","HBLR",.*"2018","15526126","0.335","reported","12"/);
	expect(rows[2]).toMatch(/^"light_rail","HBLR",.*"2019","15921335","0.332","reported","12"/);
	expect(rows[9]).toMatch(/^"light_rail","HBLR",.*"2026","15992819","0.105".*"division",$/);
});

test('finds full bus names by destination, abbreviation, and report number', async ({ page }) => {
	await page.goto('/chart');
	const search = page.getByRole('searchbox');
	await search.fill('Jersey City');
	await expect(page.getByRole('button', { name: /083 Hackensack/ })).toBeVisible();
	await expect(page.getByRole('button', { name: /084 North Bergen/ })).toBeVisible();
	await expect(page.getByRole('button', { name: /153 Fairview/ })).toHaveCount(0);

	for (const [query, label] of [
		['Montgomery St – West Side Ave', '009 Montgomery Street – West Side Avenue'],
		['Freehold', '131 Sayreville – New York'],
		['372', '034 Market Street'],
		['364', '163 Ridgewood – New York'],
		['365', '704 Paterson – Willowbrook Mall'],
		['397', '704 Paterson – Willowbrook Mall'],
		['366', '712 Hackensack – Paterson – Willowbrook Mall']
	]) {
		await search.fill(query);
		await expect(page.getByRole('button', { name: label, exact: true })).toBeVisible();
	}
});

test('uses reviewed bus names while preserving route IDs and published CSV labels', async ({
	page
}) => {
	await page.goto('/chart');
	const search = page.getByRole('searchbox');
	await search.fill('Winfield');
	await expect(
		page.getByRole('button', { name: '056 Elizabeth – Winfield', exact: true })
	).toBeVisible();

	// The timetable and embedded route list disagree on 109, so keep Kearny.
	await search.fill('Kearny');
	await expect(page.getByRole('button', { name: /109 North Newark/ })).toBeVisible();

	const fullName = 'Montgomery Street – West Side Avenue';
	await search.fill(fullName);
	await page.getByRole('button', { name: '009 ' + fullName, exact: true }).click();
	await expect(page).toHaveURL('/chart?lines=bus-009');
	await expect(page.locator('.chip-name')).toHaveText('Bus 009');
	const pending = page.waitForEvent('download');
	await page.getByText('Download CSV').click();
	const download = await pending;
	const csv = await readFile(await download.path(), 'utf8');
	expect(csv).toContain('"bus","009","MONTGOMERY ST -","2026","177453"');
});

test('wraps long bus names without clipping them on a narrow phone', async ({ page }) => {
	await page.setViewportSize({ width: 320, height: 760 });
	await page.goto('/chart/bus');
	await page.getByRole('searchbox').fill('353');
	const name = page.getByText(
		'Meadowlands Sports Complex – Secaucus Junction (Special Event Service)',
		{ exact: true }
	);
	await expect(name).toBeInViewport({ ratio: 1 });
	expect(
		await name.evaluate((el) => el.clientHeight > parseFloat(getComputedStyle(el).lineHeight))
	).toBe(true);
	expect(await page.locator('.lists').evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
		true
	);
});

test('shows full names on number-only chart and table labels without duplicating picker text', async ({
	page
}) => {
	await page.clock.install({ time: '2026-01-01T12:00:00Z' });
	await page.goto('/chart?lines=bus-001,bus-153');
	const tooltip = page.getByRole('tooltip');
	const heading = page.getByRole('heading', { level: 1 });
	const search = page.getByRole('searchbox');
	await search.fill('153');
	const fullName = 'Fairview – Fort Lee – New York';
	const route = page.getByRole('button', { name: '153 ' + fullName, exact: true });
	const chip = page.getByRole('button', { name: 'Remove Bus 153' });
	await page.clock.pauseAt('2026-01-01T12:01:00Z');
	await route.hover();
	await page.clock.runFor(500);
	await expect(tooltip).toBeHidden();
	await page.getByRole('button', { name: 'Clear search' }).press('Tab');
	await expect(route).toBeFocused();
	await page.clock.runFor(500);
	await expect(tooltip).toBeHidden();

	await chip.hover();
	await page.clock.runFor(250);
	await heading.hover();
	await page.clock.runFor(500);
	await expect(tooltip).toBeHidden();

	await page.getByRole('button', { name: 'Remove Bus 001' }).press('Tab');
	await expect(chip).toBeFocused();
	await page.clock.runFor(500);
	await expect(tooltip).toHaveText(fullName);
	await page.keyboard.press('Escape');
	await expect(tooltip).toBeHidden();

	await chip.hover();
	await page.clock.runFor(499);
	await expect(tooltip).toBeHidden();
	await page.clock.runFor(1);
	await expect(tooltip).toHaveText(fullName);
	await expect(tooltip).toHaveCSS('color', 'rgb(255, 255, 255)');
	await expect(tooltip).toHaveCSS('background-color', 'rgb(38, 38, 38)');
	await heading.hover();
	await expect(tooltip).toBeHidden();
	await page.getByRole('table').getByText('Bus 153', { exact: true }).hover();
	await page.clock.runFor(500);
	await expect(tooltip).toHaveText(fullName);
	await page.getByRole('button', { name: 'Rail', exact: true }).click();
	await search.press('Tab');
	await expect(page.getByRole('button', { name: 'All rail lines' })).toBeFocused();
	await page.clock.runFor(500);
	await expect(tooltip).toBeHidden();
});

test('places the line tooltip below the label unless it would run off screen', async ({ page }) => {
	await page.goto('/chart?lines=bus-001');
	const chip = page.getByRole('button', { name: 'Remove Bus 001' });
	const tooltip = page.getByRole('tooltip');
	await chip.hover();
	await expect(tooltip).toBeVisible();
	const { y: top, height } = (await chip.boundingBox())!;
	const bottom = top + height;
	expect(await tooltip.evaluate((el) => el.getBoundingClientRect().top)).toBeGreaterThan(bottom);

	await page.setViewportSize({ width: page.viewportSize()!.width, height: Math.ceil(bottom) + 10 });
	await expect
		.poll(() => tooltip.evaluate((el) => el.getBoundingClientRect().bottom))
		.toBeLessThan(top);
});

test('starts both vertical scales at zero for one or more lines', async ({ page }) => {
	await page.goto('/chart?lines=bus-001');
	const baseline = page.getByRole('img').locator('text[text-anchor="end"]').first();
	const types = page.getByRole('group', { name: 'Chart type' });
	await expect(types.getByRole('button')).toHaveCount(3);
	const line = types.getByRole('button', { name: 'Line chart' });
	const stacked = types.getByRole('button', { name: 'Stacked chart' });
	async function checkScales() {
		await expect(line).toHaveAttribute('aria-pressed', 'true');
		await expect(baseline).toHaveText('0');
		await stacked.click();
		await expect(stacked).toHaveAttribute('aria-pressed', 'true');
		await expect(baseline).toHaveText('0');
		await page.getByRole('button', { name: 'Fare recovery', exact: true }).click();
		await expect(stacked).toBeDisabled();
		await expect(line).toHaveAttribute('aria-pressed', 'true');
		await expect(baseline).toHaveText('0%');
		await page.getByRole('button', { name: 'Ridership', exact: true }).click();
		await expect(stacked).toHaveAttribute('aria-pressed', 'true');
		await line.click();
	}
	await checkScales();
	await page.getByRole('button', { name: /002 Jersey City/ }).click();
	await checkScales();
});

test('indexes each line from its own first positive year for each metric', async ({ page }) => {
	await page.goto('/chart?lines=bus-001,rail-MNE');
	await page.getByRole('button', { name: 'Indexed chart' }).click();
	const chart = page.getByRole('img');
	const base = chart.getByText('100%', { exact: true });
	const changes = page.locator('.chip .delta');
	const latest = page.getByRole('row', { name: /FY 2026/ }).getByRole('cell');
	await expect(base).toBeVisible();
	// Bus 001 starts in FY 2018. Morristown first reports trips in FY 2023 and a ratio in FY 2024.
	for (const id of ['bus-001', 'rail-MNE']) {
		const first = chart.locator(`[data-line="${id}"] circle[r="5"]`).first();
		await expect(first).toHaveAttribute('cy', (await base.getAttribute('y'))!);
	}
	await expect(page.locator('.chip .base')).toHaveText(['FY 2018 = 100%', 'FY 2023 = 100%']);
	await expect(page.locator('.chip b')).toHaveText(['95.2%', '115.0%']);
	await expect(chart).toHaveAccessibleName(/FY 2026 Bus 001 4,043,155, index 95\.2%, −4\.8%/);
	await expect(page.locator('.chip').first()).toHaveAccessibleName(/index 95\.2%, −4\.8%/);
	await expect(changes).toHaveText(['−4.8%', '+15.0%']);
	await expect(latest).toHaveText(['4,043,155', '10,234,097']);
	await page.getByRole('button', { name: /FY 2023 / }).focus();
	await expect(changes).toHaveText(['−4.3%', '0.0%']);
	await page.getByRole('button', { name: 'Fare recovery', exact: true }).click();
	await expect(page.locator('.chip .base')).toHaveText(['FY 2018 = 100%', 'FY 2024 = 100%']);
	await expect(changes).toHaveText(['−52.1%', '−13.6%']);
	await expect(latest).toHaveText(['20.4%', '32.9%']);
});

test('keeps reported zero fare recovery distinct from a missing ratio when indexing', async ({
	page
}) => {
	await page.setViewportSize({ width: 320, height: 760 });
	await page.goto('/chart?lines=bus-611,bus-810');
	await page.getByRole('button', { name: 'Fare recovery', exact: true }).click();
	await page.getByRole('button', { name: 'Indexed chart' }).click();
	await page.getByRole('button', { name: /^FY 2021 / }).focus();
	await expect(page.locator('.chip .delta')).toHaveText('−100.0%');
	await expect(page.locator('.chip b')).toHaveText('0.0%');
	await expect(page.locator('[data-line="bus-810"] circle')).toHaveCount(0);
	expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
	await page.getByRole('button', { name: 'Remove Bus 611' }).click();
	await expect(page.getByText('No annual fare recovery figures')).toBeVisible();
	await expect(page.getByRole('img')).toHaveCount(0);
});

test('labels and exports the six Hudson bus estimates for FY 2021 and FY 2022', async ({
	page
}) => {
	const estimates = [
		{ code: '002', 2021: 507865, 2022: 514496 },
		{ code: '010', 2021: 882950, 2022: 1040515 },
		{ code: '022', 2021: 412042, 2022: 374174 },
		{ code: '023', 2021: 15629, 2022: 9067 },
		{ code: '088', 2021: 724615, 2022: 677969 },
		{ code: '119', 2021: 886046, 2022: 1325934 }
	];
	await page.goto('/chart?lines=' + estimates.map(({ code }) => 'bus-' + code).join(','));
	await expect(page.getByRole('img')).toHaveAccessibleDescription(busEstimateNote);
	await expect(page.getByText(busEstimateNote)).toBeVisible();
	const pending = page.waitForEvent('download');
	await page.getByText('Download CSV').click();
	const download = await pending;
	const csv = await readFile(await download.path(), 'utf8');
	for (const { code } of estimates) {
		await expect(page.locator(`[data-line="bus-${code}"] line[stroke-dasharray]`)).toHaveCount(2);
	}
	// The FY 2023 comparison supplies actual annual counts for both routes.
	expect(csv).toMatch(/^"bus","022",.*"2023","537424",,"reported","12",,,"line"$/m);
	expect(csv).toMatch(/^"bus","023",.*"2023","16369",,"reported","12",,,"line"$/m);
	for (const year of [2021, 2022] as const) {
		const labels = estimates.map(
			(route) => `Bus ${route.code} estimated ${route[year].toLocaleString('en-US')}`
		);
		await page
			.getByRole('button', { name: `FY ${year} ${labels.join(', ')}`, exact: true })
			.focus();
		await expect(page.locator('.summary strong')).toHaveText(
			year === 2021 ? '3,429,147' : '3,942,155'
		);
		for (const route of estimates) {
			expect(csv).toMatch(
				new RegExp(
					`^"bus","${route.code}",.*"${year}","${route[year]}",,"estimated","12",,,"line"$`,
					'm'
				)
			);
		}
	}
});

test('includes the Hudson estimates in the Northern and Central bus totals', async ({ page }) => {
	await page.goto('/chart?lines=bus-NORTHERN,bus-CENTRAL');
	await expect(page.getByText(busEstimateNote)).toBeVisible();
	await expect(page.getByRole('img')).toHaveAccessibleName(
		/FY 2021 Northern Division estimated 32,863,626, Central Division estimated 31,750,079, FY 2022 Northern Division estimated 50,098,461, Central Division estimated 41,168,281/
	);
});

test('uses published counts and marks full-year estimates for bus 463', async ({ page }) => {
	await page.goto('/chart?lines=bus-001');
	await expect(page.getByText(busEstimateNote)).toHaveCount(0);
	await expect(page.getByRole('img')).toHaveAccessibleName(/FY 2018 4,247,493, FY 2019 4,283,907/);
	await expect(page.getByRole('heading', { name: 'Newark', exact: true })).toHaveCount(0);
	const newark = page.locator('[data-line="bus-001"]');
	await expect(newark.locator('line')).toHaveCount(8);
	await expect(newark.locator('line[stroke-dasharray]')).toHaveCount(0);
	await expect(newark.locator('circle[r="5"][fill="#1162ce"]')).toHaveCount(9);
	await page.getByRole('button', { name: /FY 2021 2,762,300/ }).hover();
	await expect(page.getByText('2,762,300 trips')).toBeVisible();
	await page.getByRole('button', { name: 'Clear all' }).click();
	await page.getByRole('searchbox').fill('463');
	await page.getByRole('searchbox').press('Enter');
	await expect(page.getByRole('img')).toHaveAccessibleName(
		/FY 2018 47,805, FY 2019 48,433, FY 2020 38,522, FY 2021 estimated 18,253, FY 2022 estimated 24,998/
	);
	await expect(page.locator('[data-line="bus-463"] line[stroke-dasharray]')).toHaveCount(2);
	await expect(page.getByText(busEstimateNote)).toBeVisible();
	await expect(
		page
			.getByRole('row', { name: /FY 2021/ })
			.getByRole('cell')
			.first()
	).toHaveText(/Est\.\s*18,253/);
	await expect(page.getByRole('row', { name: /FY 2018/ }).getByRole('cell')).toHaveText([
		'47,805',
		'—',
		'8.2%'
	]);
});

test('keeps residual partial years in the table and out of the chart', async ({ page }) => {
	await page.goto('/chart?lines=bus-084');
	await expect(page.getByRole('img')).toHaveAccessibleName(
		/FY 2023 unavailable, FY 2024 unavailable/
	);
	await expect(page.locator('[data-line="bus-084"] line')).toHaveCount(5);
	const partial = page.getByRole('row', { name: /FY 2023/ }).locator('summary');
	await expect(partial).toHaveText('4 mo. only');
	await partial.click();
	await expect(page.getByText('417,486 est. trips', { exact: false })).toBeVisible();
});

test('shows the reported FY 2020 ridership for bus 082 in the chart, table, and CSV', async ({
	page
}) => {
	await page.goto('/chart?lines=bus-082');
	await expect(page.getByRole('img')).toHaveAccessibleName(/FY 2020 43,918/);
	const row = page.getByRole('row', { name: /FY 2020/ });
	await expect(row.getByRole('cell').first()).toHaveText('43,918');
	const pending = page.waitForEvent('download');
	await page.getByText('Download CSV').click();
	const download = await pending;
	const csv = await readFile(await download.path(), 'utf8');
	expect(csv).toMatch(/^"bus","082",.*"2020","43918","0.147","reported","12",,,"line"$/m);
});

test('searches and downloads a route, preserving recovery ratios above 100%', async ({ page }) => {
	await page.goto('/chart');
	await page.getByRole('searchbox').fill('American Dream');
	await page.getByRole('button', { name: /355 American/ }).click();
	await page.getByRole('button', { name: 'Fare recovery', exact: true }).click();
	await expect(page.getByRole('img')).toHaveAccessibleName(/FY 2026 169.7%/);
	await page.getByRole('button', { name: 'Indexed chart' }).click();
	await expect(page.locator('.chip b')).toHaveText('169.7%');
	await expect(page.locator('.summary .delta')).toHaveText(/^\+1,?001\.9%$/);
	await page.getByRole('button', { name: 'Ridership', exact: true }).click();
	// FY 2020 is the first year with annual ridership.
	await expect(page.locator('.summary strong')).toHaveText('609.5%');
	await expect(page.locator('.summary .delta')).toHaveText('+509.5%');
	const pending = page.waitForEvent('download');
	await page.getByText('Download CSV').click();
	const download = await pending;
	expect(download.suggestedFilename()).toBe('njtransit-bus-355.csv');
	const rows = (await readFile(await download.path(), 'utf8')).split('\r\n');
	expect(rows).toHaveLength(10);
	expect(rows[9]).toContain('"2026","164842","1.697","reported"');
});

test('shows the selected lines and compares their combined trips with the previous FY', async ({
	page
}) => {
	await page.goto('/chart?lines=bus-001');
	const summary = page.locator('.summary');
	const lines = page.getByRole('group', { name: 'Selected lines' });
	const changes = lines.locator('.delta');
	const first = lines.getByRole('button', { name: 'Remove Bus 001' });
	const second = lines.getByRole('button', { name: 'Remove Bus 002' });
	async function expectReading(year: number, trips: string, change: string) {
		await expect(summary).toContainText('Passenger trips in FY ' + year);
		await expect(summary.locator('strong')).toHaveText(trips);
		await expect(summary.locator('.delta')).toHaveText(change);
		await expect(summary.locator('.vs')).toHaveText('vs FY ' + (year - 1));
	}

	await expect(first).toContainText('4,043,155');
	await expect(changes).toHaveCount(0);
	await expectReading(2026, '4,043,155', '−9.2%');
	await page.getByRole('button', { name: /002 Jersey City/ }).click();
	await expect(second).toContainText('509,822');
	await expect(changes).toHaveText(['−9.2%', '−12.4%']);
	await expectReading(2026, '4,552,977', '−9.6%');

	const previous = page.getByRole('button', { name: /FY 2025 Bus 001/ });
	await previous.focus();
	await expectReading(2025, '5,034,660', '−12.4%');
	await expect(first).toContainText('4,452,460');
	await expect(second).toContainText('582,200');
	await expect(changes).toHaveText(['+1.4%', '−57.1%']);
	await previous.press('Escape');
	await expect(changes).toHaveText(['−9.2%', '−12.4%']);
	await expectReading(2026, '4,552,977', '−9.6%');

	await first.click();
	await expect(changes).toHaveCount(0);
	await expectReading(2026, '509,822', '−12.4%');
	await second.click();
	await expect(page).toHaveURL('/chart');
	await expect(lines).toHaveCount(0);
	await expect(summary).toHaveCount(0);
});

test('leaves gaps before the first trip counts and skips changes across different coverage', async ({
	page
}) => {
	await page.goto('/chart?lines=bus-008,bus-009,bus-012,bus-086');
	const summary = page.locator('.summary');
	await expect(summary.locator('strong')).toHaveText('732,179');
	await expect(summary.locator('.delta')).toHaveText('—');
	await expect(page.locator('.chip .delta')).toHaveText(['−18.2%', '+21.6%', '—', '−13.7%']);
	for (const [code, count] of [
		['008', 3],
		['009', 3],
		['012', 1],
		['086', 9]
	] as const) {
		await expect(page.locator(`[data-line="bus-${code}"] circle[r="5"]`)).toHaveCount(count);
	}
	await expect(page.getByRole('row', { name: /FY 2023/ }).getByRole('cell')).toHaveText([
		'—',
		'—',
		'—',
		'191,210'
	]);
	await expect(page.getByRole('row', { name: /FY 2025/ }).getByRole('cell')).toHaveText([
		'399,620',
		'145,889',
		'—',
		'169,334'
	]);
	const pending = page.waitForEvent('download');
	await page.getByText('Download CSV').click();
	const download = await pending;
	const csv = await readFile(await download.path(), 'utf8');
	expect(csv).toMatch(/^"bus","012",.*"2025",,[^,]*,"missing","0",,/m);
});

test('compares only matching sets of reporting lines when changing years on a phone', async ({
	page
}) => {
	await page.setViewportSize({ width: 320, height: 800 });
	await page.goto('/');
	await page.getByRole('button', { name: 'Select lines', exact: true }).click();
	await page.getByRole('button', { name: '001 Newark – Jersey City', exact: true }).click();
	await page.getByRole('button', { name: /012 Bayonne – Broadway/ }).click();
	await page.getByRole('button', { name: 'Done' }).click();
	const summary = page.locator('.summary');
	const second = page.getByRole('button', { name: 'Remove Bus 012' });
	await page.getByRole('button', { name: /FY 2025 Bus 001/ }).focus();
	await expect(summary).toContainText('1 of 2 lines');
	await expect(summary.locator('strong')).toHaveText('4,452,460');
	await expect(second.locator('b')).toHaveText('—');
	await expect(page.locator('.chip .delta')).toHaveText(['+1.4%', '—']);
	await expect(summary.locator('.delta')).toHaveText('+1.4%');

	await page.getByRole('button', { name: /FY 2024 Bus 001/ }).focus();
	await expect(summary).toContainText('1 of 2 lines');
	await expect(summary.locator('strong')).toHaveText('4,390,060');
	await expect(second.locator('b')).toHaveText('—');
	await expect(page.locator('.chip .delta')).toHaveText(['+8.1%', '—']);
	await expect(summary.locator('.delta')).toHaveText('+8.1%');
	await second.click();
	await expect(second).toHaveCount(0);
	await expect(summary.locator('strong')).toHaveText('4,043,155');
});

test('compares routes across newly reported years and clears the whole selection', async ({
	page
}) => {
	await page.goto('/chart?lines=bus-001');
	const route = page.getByRole('button', { name: /010 Bayonne/ });
	await route.click();
	await expect(route).toHaveAttribute('aria-pressed', 'true');
	await page.getByRole('searchbox').fill('153');
	await page.getByRole('button', { name: /153 Fairview/ }).click();
	const chart = page.getByRole('img');
	await expect(chart).toHaveAccessibleName(
		/FY 2026 Bus 001 4,043,155, Bus 010 1,782,398, Bus 153 19,675/
	);
	await expect(chart.locator('[data-line="bus-153"] line')).toHaveCount(8);
	const first = page.getByRole('button', { name: 'Remove Bus 001' });
	const second = page.getByRole('button', { name: 'Remove Bus 010' });
	const color = await chart.locator('[data-line="bus-010"] line').first().getAttribute('stroke');
	await page.getByRole('button', { name: /FY 2020 Bus 001/ }).hover();
	await expect(first).toContainText('3,601,712');
	await expect(page.getByRole('button', { name: 'Remove Bus 153' })).toContainText('19,533');
	await first.click();
	await expect(chart.locator('[data-line="bus-010"] line').first()).toHaveAttribute(
		'stroke',
		color!
	);
	await second.click();
	await expect(chart).toHaveAccessibleName(/FY 2026 19,675/);
	await expect(page.locator('.chip-name')).toHaveText(['Bus 153']);
	await expect(page.getByRole('heading', { name: /^Fairview/ })).toHaveCount(0);
	await page.getByRole('button', { name: /153 Fairview/ }).click();
	await expect(chart).toHaveCount(0);
	await expect(page).toHaveURL('/chart');
	await expect(page.getByRole('button', { name: 'Clear all' })).toBeHidden();
	await page.getByRole('searchbox').fill('001');
	await page.getByRole('searchbox').press('Enter');
	await expect(chart).toHaveAccessibleName(/FY 2026 4,043,155/);
	await expect(page.getByRole('button', { name: 'Clear all' })).toBeVisible();
});

test('stacks trips across modes and exports every selected line', async ({ page }) => {
	await page.goto('/chart?lines=bus-001');
	await page.getByRole('button', { name: 'Rail', exact: true }).click();
	await page.getByRole('button', { name: 'Northeast Corridor' }).click();
	await page.getByRole('button', { name: 'Light rail', exact: true }).click();
	await page.getByRole('button', { name: 'Hudson-Bergen Light Rail' }).click();
	const chart = page.getByRole('img');
	await expect(chart).toHaveAccessibleName(
		/FY 2026 Bus 001 4,043,155, Northeast Corridor 23,094,226, Hudson-Bergen Light Rail 15,992,819/
	);
	const colors = ['#1162ce', '#14813d', '#d13232'];
	const series = chart.locator('g[data-line]');
	for (const [i, color] of colors.entries()) {
		await expect(series.nth(i).locator('line').first()).toHaveAttribute('stroke', color);
	}
	await page.getByRole('button', { name: 'Stacked chart' }).click();
	await expect(page.locator('.summary strong')).toHaveText('43,130,200');
	await expect(page.locator('.summary .delta')).toHaveText('+1.7%');
	await expect(page.locator('.chip .delta')).toHaveText(['−9.2%', '+4.2%', '+1.2%']);
	const zero = Number(await chart.getByText('0', { exact: true }).getAttribute('y'));
	const heights = [];
	for (const [i, color] of colors.entries()) {
		await expect(series.nth(i).locator('path').first()).toHaveAttribute('fill', color);
		const point = series.nth(i).locator('circle[r="5"]').last();
		heights.push(zero - Number(await point.getAttribute('cy')));
	}
	// The three FY 2026 boundaries must represent cumulative trips on the same scale.
	expect(heights[0] / heights[2]).toBeCloseTo(4043155 / 43130200);
	expect(heights[1] / heights[2]).toBeCloseTo((4043155 + 23094226) / 43130200);
	await page.getByRole('button', { name: 'Fare recovery', exact: true }).click();
	await expect(chart.locator('g[data-line] path')).toHaveCount(0);
	await expect(page.getByRole('row', { name: /FY 2018/ }).getByRole('cell')).toHaveText([
		'42.6%',
		'83.5%',
		'33.5%'
	]);
	// The detailed comparison already reported the FY 2024 Northeast Corridor ratio.
	await expect(
		page
			.getByRole('row', { name: /FY 2024/ })
			.getByRole('cell')
			.nth(1)
	).toHaveText('56.9%');
	await expect(page.locator('.summary strong')).toHaveCount(0);
	await expect(page.locator('.chip .delta')).toHaveCount(0);
	await expect(page.getByRole('button', { name: 'Remove Bus 001' })).toContainText('20.4%');
	await expect(page.getByRole('row', { name: /FY 2026/ })).toHaveText(/20.4%.*51.5%.*10.5%/);
	const pending = page.waitForEvent('download');
	await page.getByText('Download CSV').click();
	const download = await pending;
	expect(download.suggestedFilename()).toBe('njtransit-comparison.csv');
	const rows = (await readFile(await download.path(), 'utf8')).split('\r\n');
	expect(rows).toHaveLength(28);
	expect(rows[9]).toContain('"2026","4043155","0.204"');
	expect(rows[18]).toContain('"2026","23094226","0.515"');
	expect(rows[27]).toContain('"2026","15992819","0.105"');
	await page.getByRole('button', { name: 'Clear all' }).click();
	await expect(page.getByRole('heading', { name: 'Select a line to start' })).toBeVisible();
	await expect(page.getByRole('table')).toHaveCount(0);
	await expect(chart).toHaveCount(0);
	await expect(page.getByText('Download CSV')).toHaveCount(0);
});

test('a direct PATH link shows the preview in the mobile selector', async ({ page }) => {
	await page.setViewportSize({ width: 320, height: 760 });
	await page.goto('/chart/path');
	const selector = page.getByRole('dialog', { name: 'Select lines' });
	await expect(selector.getByRole('button', { name: 'PATH', pressed: true })).toBeInViewport({
		ratio: 1
	});
	await expect(selector.getByRole('heading', { name: 'Coming soon...' })).toBeVisible();
	await expect(selector.locator('img[src$="timetables/path.svg"]')).toBeVisible();
	await expect(selector.getByRole('searchbox')).toBeHidden();
	await expect(selector.locator('.route')).toHaveCount(0);

	await page.setViewportSize({ width: 568, height: 320 });
	await expect(selector.getByRole('img', { name: /PATH train 5584/ })).toBeInViewport({ ratio: 1 });
	await expect(selector.getByRole('heading', { name: 'Coming soon...' })).toBeInViewport({
		ratio: 1
	});
	await selector.getByRole('button', { name: 'Done' }).click();
	await expect(page).toHaveURL('/');
	await expect(selector).toBeHidden();
});

test('mobile mode links show the selector unless a chart is shared', async ({ page }) => {
	await page.setViewportSize({ width: 320, height: 760 });
	await page.goto('/chart/light-rail');
	const selector = page.getByRole('dialog', { name: 'Select lines' });
	await expect(selector).toBeVisible();
	await expect(selector.getByRole('button', { name: 'Light rail', exact: true })).toHaveAttribute(
		'aria-pressed',
		'true'
	);
	await expect(selector.locator('.route[aria-pressed="true"]')).toHaveCount(0);
	await selector.getByRole('button', { name: 'Hudson-Bergen Light Rail' }).click();
	await selector.getByRole('button', { name: 'Done' }).click();
	await expect(page).toHaveURL('/chart?lines=light_rail-HBLR');
	await expect(page.locator('.chip-name')).toHaveText(['Hudson-Bergen Light Rail']);

	const query = '?lines=rail-NEC&metric=fare-recovery&chart=indexed#chart';
	await page.goto('/chart/train' + query);
	const chart = page.getByRole('img');
	await expect(chart).toHaveAccessibleName(/^Fare recovery index by fiscal year/);
	await expect(selector).toBeHidden();
	await page.getByRole('button', { name: 'Select lines', exact: true }).click();
	await expect(selector).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(page).toHaveURL('/chart' + query);
	await expect(chart).toHaveAccessibleName(/^Fare recovery index by fiscal year/);
});

test('closing the unchanged mobile selector leaves one chart entry in history', async ({
	page
}) => {
	await page.setViewportSize({ width: 375, height: 812 });
	await page.goto('/chart?lines=bus-001');
	await page.getByRole('button', { name: 'Indexed chart' }).click();
	await page.getByRole('button', { name: 'Select lines', exact: true }).click();
	const selector = page.getByRole('dialog', { name: 'Select lines' });
	await selector.getByRole('button', { name: 'About', exact: true }).click();
	await expect(page.getByRole('dialog', { name: 'About' })).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(page).toHaveURL('/chart/bus?lines=bus-001&chart=indexed');
	await selector.getByRole('button', { name: 'Done' }).click();
	await expect(page).toHaveURL('/chart?lines=bus-001&chart=indexed');
	await page.goBack();
	await expect(page).toHaveURL('/chart?lines=bus-001');
});

test('edits a shared chart using the menu beside the tabs and Escape', async ({ page }) => {
	await page.setViewportSize({ width: 860, height: 800 });
	await page.goto('/chart?lines=bus-001');
	const header = page.getByRole('banner');
	const toggle = page.getByRole('button', { name: 'Select lines', exact: true });
	const chart = page.getByRole('img');
	const first = page.getByRole('button', { name: '001 Newark – Jersey City', exact: true });
	await expect(chart).toBeVisible();
	await expect(page.getByRole('searchbox')).toBeHidden();
	await toggle.click();
	await expect(chart).toBeHidden();
	await expect(first).toHaveAttribute('aria-pressed', 'true');
	const selector = page.getByRole('dialog', { name: 'Select lines' });
	expect(await selector.boundingBox()).toEqual({ x: 0, y: 0, width: 860, height: 800 });
	const mast = (await header.boundingBox())!;
	expect(await selector.getByRole('complementary').boundingBox()).toEqual({
		x: 0,
		y: mast.y + mast.height,
		width: 860,
		height: 800 - mast.height
	});
	await page.getByRole('button', { name: /002 Jersey City/ }).click();
	await toggle.click();
	await expect(chart).toHaveAccessibleName(/Bus 001 .*Bus 002/);

	await toggle.click();
	await first.click();
	await page.keyboard.press('Escape');
	await expect(toggle).toHaveAttribute('aria-expanded', 'false');
	await expect(page.locator('.chip-name')).toHaveText(['Bus 002']);
	await expect(chart).toBeVisible();
});

test('compares multiple selected lines on a narrow screen', async ({ page }) => {
	await page.setViewportSize({ width: 320, height: 760 });
	await page.goto('/');
	const toggle = page.getByRole('button', { name: 'Select lines', exact: true });
	const clear = page.getByRole('button', { name: 'Clear all' });
	const done = page.getByRole('button', { name: 'Done' });
	const empty = page.getByRole('button', { name: 'Select a line', exact: true });
	const welcomeHeading = page.getByRole('heading', { name: /Select a (line|division) to start/ });
	const art = page.locator('.no-lines img.timetable:visible');
	await expect(empty).toBeVisible();
	await expect(welcomeHeading).toBeHidden();
	await expect(page.getByRole('button', { name: 'Open menu' })).toBeHidden();
	await expect(art).toHaveAttribute('src', /timetables\/(bus|rail|light-rail)\.svg$/);
	const initialArt = (await art.getAttribute('src'))!;
	await expect(toggle).toHaveAttribute('aria-expanded', 'false');
	await expect(clear).toBeHidden();
	await expect(done).toBeHidden();
	await toggle.click();
	await expect(page).toHaveURL('/chart/bus');
	await expect(toggle).toHaveAttribute('aria-expanded', 'true');
	await expect(empty).toBeHidden();
	await expect(page.getByRole('heading', { name: 'Select lines' })).toBeVisible();
	await expect(clear).toBeHidden();
	const donePosition = await done.boundingBox();
	await page.locator('.route').last().scrollIntoViewIfNeeded();
	await expect(done).toBeInViewport({ ratio: 1 });
	await page.getByRole('button', { name: 'Rail', exact: true }).click();
	await page.getByRole('button', { name: 'Northeast Corridor' }).click();
	await expect(clear).toBeVisible();
	expect(await done.boundingBox()).toEqual(donePosition);
	await page.getByRole('button', { name: 'ACRL Atlantic City', exact: true }).click();
	await page.getByRole('button', { name: 'Light rail', exact: true }).click();
	const riverLine = page.getByRole('button', { name: /River LINE/ });
	await expect(riverLine).toBeInViewport({ ratio: 1 });
	await riverLine.click();
	await expect(page.getByRole('img')).toBeHidden();
	await done.click();
	await expect(toggle).toBeFocused();
	await expect(toggle).toHaveAttribute('aria-expanded', 'false');
	await expect(clear).toBeHidden();
	await expect(done).toBeHidden();
	await expect(page.getByRole('img')).toHaveAccessibleName(
		/FY 2026 Northeast Corridor 23,094,226, Atlantic City 500,686, Southern Light Rail \(River LINE\) 1,670,998/
	);
	const chartTypes = page.getByRole('group', { name: 'Chart type' });
	await expect(chartTypes.locator('button svg:visible')).toHaveCount(3);
	expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
	await page.getByRole('button', { name: 'About', exact: true }).click();
	const dialog = page.getByRole('dialog', { name: 'About', exact: true });
	await expect(dialog.getByRole('heading', { name: 'About', exact: true })).toBeVisible();
	expect(await dialog.boundingBox()).toEqual({ x: 0, y: 0, width: 320, height: 760 });
	await page.keyboard.press('Escape');
	await expect(dialog).toBeHidden();
	await toggle.click();
	await clear.click();
	await expect(clear).toBeHidden();
	await done.click();
	await expect(page).toHaveURL('/');
	await expect(empty).toBeVisible();
	await expect(welcomeHeading).toBeHidden();
	await expect(art).toHaveAttribute('src', initialArt);
	await expect(page.getByRole('img')).toHaveCount(0);
});
