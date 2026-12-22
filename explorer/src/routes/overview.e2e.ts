import { expect, test } from '@playwright/test';

test('the homepage waits for a choice, including the fiscal year already displayed', async ({
	page
}) => {
	await page.goto('/');
	const year = page.getByRole('combobox', { name: 'Fiscal year' });
	const table = page.getByRole('table');
	const active = page.locator('.view-tabs [aria-current]');
	await expect(year.locator('option:checked')).toHaveText('FY 2026');
	await expect(year.getByRole('option', { name: 'FY 2026' })).toHaveCount(1);
	await year.click();
	await expect(page).toHaveURL('/');
	await expect(table).toBeHidden();
	await expect(active).toHaveCount(0);
	await page.keyboard.press('Escape');
	await expect(page).toHaveURL('/');
	await expect(table).toBeHidden();
	await year.selectOption('2026');
	await expect(page).toHaveURL('/overview');
	await expect(year).toBeFocused();
	await expect(year).toHaveValue('2026');
	await expect(active).toHaveText('Overview');
	await expect(table).toHaveAccessibleName(/FY 2026/);
	await expect(page.getByRole('combobox', { name: 'Division' })).toBeVisible();
	await page.goBack();
	await expect(page).toHaveURL('/');
	await expect(table).toBeHidden();
	await expect(year.locator('option:checked')).toHaveText('FY 2026');
	await year.selectOption('2026');
	await expect(page).toHaveURL('/overview');
	await expect(table).toHaveAccessibleName(/FY 2026/);
});

test('choosing All divisions from home opens the unfiltered table only after selection', async ({
	page
}) => {
	await page.goto('/');
	const division = page.getByRole('combobox', { name: 'Division' });
	const table = page.getByRole('table');
	const all = division.getByRole('option', { name: 'All divisions' });
	await expect(all).toHaveCount(1);
	await expect(all).toHaveJSProperty('selected', false);
	await division.click();
	await expect(table).toBeHidden();
	await page.keyboard.press('Escape');
	await expect(page).toHaveURL('/');
	await expect(table).toBeHidden();

	await division.selectOption({ label: 'All divisions' });
	await expect(page).toHaveURL('/overview');
	await expect(page.locator('.view-tabs [aria-current]')).toHaveText('Overview');
	await expect(division).toHaveValue('');
	await expect(table).toContainText('Newark – Jersey City');
	await expect(table).toContainText('Northeast Corridor');
	await expect(table).toContainText('Hudson-Bergen Light Rail');
	await page.goBack();
	await expect(page).toHaveURL('/');
	await expect(table).toBeHidden();
	await expect(division.locator('option:checked')).toHaveText('All divisions');
	await expect(all).toHaveJSProperty('selected', false);
});

test('opening Fiscal year by keyboard and choosing a year takes one history entry', async ({
	page
}) => {
	await page.goto('/');
	const year = page.getByRole('combobox', { name: 'Fiscal year' });
	await year.press('Space');
	await expect(page).toHaveURL('/');
	await expect(page.getByRole('table')).toBeHidden();
	await year.selectOption('2018');
	await expect(page).toHaveURL('/overview?year=2018');
	await expect(page.getByRole('table')).toHaveAccessibleName(/FY 2018/);
	await page.goBack();
	await expect(page).toHaveURL('/');
	await expect(year.locator('option:checked')).toHaveText('FY 2026');
});

test('each desktop homepage filter opens its filtered Overview immediately', async ({ page }) => {
	await page.goto('/');
	const tabs = page.getByRole('navigation', { name: 'Explorer view' });
	const active = tabs.locator('[aria-current]');
	const overview = page.getByRole('link', { name: 'Go to Overview', exact: true });
	const modes = page.getByRole('group', { name: 'Transit mode' });
	const rail = modes.getByRole('button', { name: 'Rail', exact: true });
	const year = page.getByRole('combobox', { name: 'Fiscal year' });
	const division = page.getByRole('combobox', { name: 'Division' });
	const table = page.getByRole('table');
	const search = page.getByRole('searchbox');

	async function backToHome() {
		await page.goBack();
		await expect(page).toHaveURL('/');
		await expect(active).toHaveCount(0);
		await expect(table).toBeHidden();
		await expect(search).toBeHidden();
		await expect(overview).toHaveAttribute('href', '/overview');
		await expect(modes.getByRole('button', { pressed: true })).toHaveCount(0);
		await expect(year.locator('option:checked')).toHaveText('FY 2026');
		await expect(division.locator('option:checked')).toHaveText('All divisions');
	}

	await rail.click();
	await expect(page).toHaveURL('/overview/rail');
	await expect(active).toHaveText('Overview');
	await expect(modes.getByRole('button', { pressed: true })).toHaveText('Rail');
	await expect(division.locator('option[value="NEWARK"]')).toHaveText('Newark Division');
	await expect(table).toContainText('Northeast Corridor');
	await expect(table).not.toContainText('Hudson-Bergen Light Rail');
	await backToHome();

	await year.selectOption('2018');
	await expect(page).toHaveURL('/overview?year=2018');
	await expect(active).toHaveText('Overview');
	await expect(year).toHaveValue('2018');
	await expect(division).toBeVisible();
	await expect(table).toHaveAccessibleName(/FY 2018/);
	await expect(table.getByRole('row', { name: /Northeast Corridor/ })).toContainText('31,581,675');
	await backToHome();

	await division.selectOption({ label: 'Rail · Newark Division' });
	await expect(page).toHaveURL('/overview?division=NEWARK');
	await expect(active).toHaveText('Overview');
	await expect(modes.getByRole('button', { pressed: true })).toHaveCount(0);
	await expect(division).toHaveValue('NEWARK');
	await expect(table).toContainText('Northeast Corridor');
	await expect(table).not.toContainText('Pascack Valley');
	await expect(table).not.toContainText('Newark Light Rail');
	await expect(table).not.toContainText('Newark – Jersey City');

	await year.selectOption('2018');
	const filtered = '/overview?division=NEWARK&year=2018';
	await expect(page).toHaveURL(filtered);
	await tabs.getByRole('link', { name: 'Select lines' }).click();
	await expect(page).toHaveURL('/chart');
	await expect(active).toHaveText('Select lines');
	await expect(search).toBeVisible();
	await expect(table).toBeHidden();
	await tabs.getByRole('link', { name: 'Overview' }).click();
	await expect(page).toHaveURL(filtered);
	await expect(division).toHaveValue('NEWARK');
	await expect(table).toHaveAccessibleName(/FY 2018/);
	await division.selectOption({ label: 'All divisions' });
	await expect(page).toHaveURL('/overview?year=2018');
	await expect(table).toContainText('Pascack Valley');
});

test('the initial response keeps the homepage and filtered Overview distinct', async ({
	request
}) => {
	const home = await request.get('/');
	expect(await home.text()).not.toContain('<table');
	const overview = await request.get('/overview/bus,rail/');
	expect(new URL(overview.url()).pathname).toBe('/overview/bus,rail');
	const html = await overview.text();
	expect(html).toContain('<table');
	expect(html).toContain('href="/chart?lines=rail-NEC"');
	expect(html).toContain('href="/chart?lines=bus-001"');
	expect(html).not.toContain('href="/chart?lines=light_rail-HBLR"');
	for (const invalid of ['/overview/bus,invalid', '/overview/bus/rail', '/chart/bus/rail']) {
		expect((await request.get(invalid)).status()).toBe(404);
	}
});

test('Overview lists all services independently of the chart and keeps the chart intact', async ({
	page
}) => {
	await page.goto('/chart?lines=bus-001,rail-NEC&chart=indexed');
	await page.getByRole('link', { name: 'Overview' }).click();
	await expect(page).toHaveURL((url) => url.pathname === '/overview');
	await expect(page.getByRole('searchbox')).toBeHidden();
	await expect(page.getByRole('group', { name: 'Selected lines' })).toBeHidden();
	await expect(page.locator('tbody :is(button, input, select)')).toHaveCount(0);
	await expect(page.getByRole('combobox', { name: 'Fiscal year' })).toHaveValue('2026');
	const rows = page.locator('tbody tr');
	await expect(rows.first()).toContainText('Northeast Corridor');
	await expect(rows.filter({ hasText: 'North Jersey Coast Line' }).locator('td')).toHaveText([
		'10,640,050',
		'+2.5%',
		'35.4%',
		'−1.0 pp'
	]);
	await expect(rows.filter({ hasText: 'Hudson-Bergen Light Rail' })).toHaveCount(1);
	await expect(
		rows.filter({ has: page.getByText('012', { exact: true }) }).locator('td')
	).toHaveText(['81,943', '—', '8.0%', '+8.0 pp']);
	const modes = page.getByRole('group', { name: 'Transit mode' });
	await modes.getByRole('button', { name: 'Bus', exact: true }).click();
	await expect(page).toHaveURL('/overview/bus');
	await expect(page.getByRole('button', { name: 'Show all modes' })).toHaveCount(0);
	await page.getByRole('button', { name: 'Line', exact: true }).click();
	const overviewUrl = '/overview/bus?sort=line&order=asc';
	await expect(page).toHaveURL(overviewUrl);
	await page.getByRole('link', { name: 'Select lines' }).click();
	await expect(page.locator('.chip-name')).toHaveText(['Bus 001', 'Northeast Corridor']);
	await expect(page.getByRole('button', { name: 'Indexed chart' })).toHaveAttribute(
		'aria-pressed',
		'true'
	);
	await page.getByRole('link', { name: 'Overview' }).click();
	await expect(page).toHaveURL(overviewUrl);
	await expect(modes.getByRole('button', { pressed: true })).toHaveText('Bus');
	await expect(rows.first()).toContainText('001');
});

test('Overview keeps the sidebar in place beside the table on desktop', async ({ page }) => {
	const sidebar = page.getByRole('complementary');
	const tabs = sidebar.getByRole('navigation', { name: 'Explorer view' }).locator(':scope > *');
	const modes = sidebar.getByRole('group', { name: 'Transit mode' });
	const results = page.locator('.panel').filter({ has: page.getByRole('table') });
	for (const width of [1280, 1140, 900]) {
		await page.setViewportSize({ width, height: 760 });
		await page.goto('/');
		await expect(tabs).toHaveText(['Overview', 'Select lines']);
		await expect(sidebar.getByRole('combobox')).toHaveCount(2);
		await expect(modes.getByRole('button', { pressed: true })).toHaveCount(0);
		const { x, y, width: sidebarWidth } = (await sidebar.boundingBox())!;
		const modeBar = await modes.boundingBox();
		await sidebar.getByRole('link', { name: 'Overview' }).click();
		await expect(page).toHaveURL('/overview');
		await expect(sidebar.getByRole('link', { name: 'Select lines' })).toBeVisible();
		await expect(tabs).toHaveText(['Overview', 'Select lines']);
		await expect(sidebar.getByRole('combobox')).toHaveCount(2);
		await expect(modes.getByRole('button')).toHaveText(['Bus', 'Rail', 'Light rail', 'PATH']);
		await expect(modes.getByRole('button', { pressed: true })).toHaveCount(0);
		expect(await modes.boundingBox()).toEqual(modeBar);
		expect(await sidebar.boundingBox()).toMatchObject({ x, y, width: sidebarWidth });
		expect((await results.boundingBox())!.x).toBeGreaterThan(x + sidebarWidth);
		expect(await results.evaluate((panel) => panel.scrollWidth <= panel.clientWidth)).toBe(true);
		expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
			width
		);
	}
});

test('Overview clears mode and division together and previews PATH without a line picker', async ({
	page
}) => {
	await page.goto('/overview/bus?division=CENTRAL');
	const modes = page.getByRole('group', { name: 'Transit mode' });
	const division = page.getByRole('combobox', { name: 'Division' });
	await expect(division).toHaveValue('CENTRAL');
	await expect(division.locator('option:checked')).toHaveText('Central Division');
	await modes.getByRole('button', { name: 'Bus', pressed: true }).click();
	await expect(page).toHaveURL('/overview');
	await expect(division.locator('option:checked')).toHaveText('All divisions');
	await expect(division.locator('option[value="CENTRAL"]')).toHaveText('Bus · Central Division');
	await expect(page.getByRole('table')).toContainText('Northeast Corridor');
	await modes.getByRole('button', { name: 'PATH' }).click();
	await expect(page).toHaveURL('/overview/path');
	await expect(page.getByRole('heading', { name: 'Coming soon...' })).toBeVisible();
	await expect(page.getByRole('table')).toBeHidden();
	await expect(page.getByRole('searchbox')).toBeHidden();
	await expect(page.locator('.route')).toHaveCount(0);
	await modes.getByRole('button', { name: 'PATH', pressed: true }).click();
	await expect(page).toHaveURL('/overview');
	await expect(page.getByRole('table')).toContainText('Northeast Corridor');
});

test('a shared bus and rail Overview opens both modes and updates their path', async ({ page }) => {
	await page.goto('/overview/bus,rail');
	const modes = page.getByRole('group', { name: 'Transit mode' });
	const table = page.getByRole('table');
	await expect(modes.getByRole('button', { pressed: true })).toHaveText(['Bus', 'Rail']);
	await expect(table).toContainText('Newark – Jersey City');
	await expect(table).toContainText('Northeast Corridor');
	await expect(table).not.toContainText('Hudson-Bergen Light Rail');
	await modes.getByRole('button', { name: 'Rail', exact: true }).click();
	await expect(page).toHaveURL('/overview/bus');
	await expect(table).not.toContainText('Northeast Corridor');
	await modes.getByRole('button', { name: 'Rail', exact: true }).click();
	await expect(page).toHaveURL('/overview/bus,rail');
	await expect(table).toContainText('Northeast Corridor');
});

test('legacy mode links keep filters, sorting, and the fragment after redirect', async ({
	page
}) => {
	const filters = 'division=NEWARK&sort=line&order=asc#results';
	await page.goto('/overview?year=2025&mode=rail,light_rail&' + filters);
	await expect(page).toHaveURL('/overview/rail,light-rail?year=2025&' + filters);
	const modes = page.getByRole('group', { name: 'Transit mode' });
	await expect(modes.getByRole('button', { pressed: true })).toHaveText(['Rail', 'Light rail']);
	await expect(page.getByRole('table')).toHaveAccessibleName(/FY 2025/);
	await expect(page.getByRole('combobox', { name: 'Division' })).toHaveValue('NEWARK');
	await expect(page.getByRole('columnheader', { name: 'Line', exact: true })).toHaveAttribute(
		'aria-sort',
		'ascending'
	);
});

test('combines modes, restores them on reload, and shows all when the last one is off', async ({
	page
}) => {
	await page.goto('/overview');
	const modes = page.getByRole('group', { name: 'Transit mode' });
	const rail = modes.getByRole('button', { name: 'Rail', exact: true });
	const lightRail = modes.getByRole('button', { name: 'Light rail' });
	const division = page.getByRole('combobox', { name: 'Division' });
	const bus = division.locator('option[value="CENTRAL"]');
	const newarkRail = division.locator('option[value="NEWARK"]');
	const newarkLightRail = division.locator('option[value="NLR"]');
	const table = page.getByRole('table');
	await expect(division).toBeVisible();
	await expect(division.locator('option:checked')).toHaveText('All divisions');
	await expect(bus).toHaveText('Bus · Central Division');
	await expect(newarkRail).toHaveText('Rail · Newark Division');
	await expect(newarkLightRail).toHaveText('Light rail · Newark');
	await rail.click();
	await expect(page).toHaveURL('/overview/rail');
	await expect(newarkRail).toHaveText('Newark Division');
	await lightRail.click();
	await expect(page).toHaveURL('/overview/rail,light-rail');
	await expect(division).toBeVisible();
	await expect(modes.getByRole('button', { pressed: true })).toHaveText(['Rail', 'Light rail']);
	await page.reload();
	await expect(modes.getByRole('button', { pressed: true })).toHaveText(['Rail', 'Light rail']);
	await expect(table).toContainText('Northeast Corridor');
	await expect(table).toContainText('Hudson-Bergen Light Rail');
	await expect(table).not.toContainText('Newark – Jersey City');
	await expect(division.locator('option:checked')).toHaveText('All divisions');
	await expect(newarkRail).toHaveText('Rail · Newark Division');
	await expect(newarkLightRail).toHaveText('Light rail · Newark');
	await expect(bus).toHaveCount(0);
	await rail.click();
	await expect(page).toHaveURL('/overview/light-rail');
	await expect(modes.getByRole('button', { pressed: true })).toHaveText('Light rail');
	await expect(newarkLightRail).toHaveText('Newark Light Rail');
	await expect(newarkRail).toHaveCount(0);
	await expect(table).not.toContainText('Northeast Corridor');
	await expect(table).toContainText('Hudson-Bergen Light Rail');
	await lightRail.click();
	await expect(page).toHaveURL('/overview');
	await expect(modes.getByRole('button', { pressed: true })).toHaveCount(0);
	await expect(bus).toHaveText('Bus · Central Division');
	await expect(newarkRail).toHaveText('Rail · Newark Division');
	await expect(newarkLightRail).toHaveText('Light rail · Newark');
	await expect(table).toContainText('Newark – Jersey City');
	await expect(table).toContainText('Northeast Corridor');
});

test('a line code and name link to one chart and preserve the filtered Overview', async ({
	page
}) => {
	for (const [mode, label, code, name] of [
		['rail', 'Rail', 'NEC', 'Northeast Corridor'],
		['bus', 'Bus', '001', 'Newark – Jersey City'],
		['light_rail', 'Light rail', 'RL', 'Southern Light Rail (River LINE)']
	]) {
		const mobile = mode === 'light_rail';
		if (mobile) await page.setViewportSize({ width: 375, height: 812 });
		const url = '/overview/' + mode.replace('_', '-') + '?year=2025';
		await page.goto(url);
		const row = page.getByRole('rowheader').filter({ has: page.getByText(code, { exact: true }) });
		const link = row.getByRole('link');
		await expect(link).toContainText(code);
		await expect(link).toContainText(name);
		const chart = `/chart?lines=${mode}-${code}`;
		await expect(link).toHaveAttribute('href', chart);
		await link.click();
		await expect(page).toHaveURL(chart);
		await expect(page.locator('.chip-name')).toHaveText([mode === 'bus' ? 'Bus 001' : name]);
		if (mobile) await page.getByRole('button', { name: 'Select lines', exact: true }).click();
		const modes = page.getByRole('group', { name: 'Transit mode' });
		await expect(modes.getByRole('button', { pressed: true })).toHaveText(label);
		await page.getByRole('link', { name: 'Overview' }).click();
		await expect(page).toHaveURL(url);
		await expect(page.getByRole('combobox', { name: 'Fiscal year' })).toHaveValue('2025');
	}
});

test('sorts both metrics and both changes numerically, keeping missing values last', async ({
	page
}) => {
	await page.goto('/overview');
	const rows = page.locator('tbody tr');
	const columns = [
		['Ridership', '23,094,226', '530'],
		['Ridership YoY', '+483.8%', '−29.9%'],
		['Fare recovery', '169.7%', '0.0%'],
		['Fare recovery YoY', '+16.2 pp', '−25.5 pp']
	];
	for (const [i, [name, high, low]] of columns.entries()) {
		const button = page.getByRole('button', { name, exact: true });
		const header = page.getByRole('columnheader').filter({ has: button });
		if (i !== 0) await button.click();
		await expect(header).toHaveAttribute('aria-sort', 'descending');
		await expect(rows.first().locator('td').nth(i)).toHaveText(high);
		await expect(rows.last().locator('td').nth(i)).toHaveText('—');
		await button.click();
		await expect(header).toHaveAttribute('aria-sort', 'ascending');
		await expect(rows.first().locator('td').nth(i)).toHaveText(low);
		await expect(rows.last().locator('td').nth(i)).toHaveText('—');
	}
});

const allModes = ['Bus', 'Rail', 'Light rail'];

for (const width of [320, 860]) {
	test(`both pickers keep the menu beside the tabs at ${width}px`, async ({ page }) => {
		const viewport = { width, height: 760 };
		await page.setViewportSize(viewport);
		await page.goto('/chart?lines=bus-001');
		const tabs = page.getByRole('navigation', { name: 'Explorer view' });
		const menu = page.getByRole('button', { name: /^(Select lines|Overview filters)$/ });
		const done = page.getByRole('button', { name: 'Done' });
		const modes = page.getByRole('group', { name: 'Transit mode' });
		const selectedModes = modes.getByRole('button', { pressed: true });
		const picker = page.getByRole('dialog');
		await expect(menu).toBeInViewport({ ratio: 1 });
		const tabRow = (await tabs.boundingBox())!;
		const toggle = (await menu.boundingBox())!;
		expect(toggle.y + toggle.height / 2).toBeCloseTo(tabRow.y + tabRow.height / 2, 0);
		expect(toggle.y).toBeGreaterThanOrEqual((await page.getByRole('banner').boundingBox())!.height);

		await tabs.getByRole('link', { name: 'Select lines' }).click();
		await expect(picker).toHaveAccessibleName('Select lines');
		await expect(selectedModes).toHaveText(['Bus']);
		await expect(done).toBeInViewport({ ratio: 1 });
		const donePosition = await done.boundingBox();
		const modePosition = await modes.boundingBox();
		const menuPosition = await menu.boundingBox();

		await tabs.getByRole('link', { name: 'Overview' }).click();
		await expect(picker).toHaveAccessibleName('Overview filters');
		await expect(page).toHaveURL('/overview');
		await expect(selectedModes).toHaveText(allModes);
		await expect(modes.getByRole('button', { pressed: false })).toHaveText(['PATH']);
		expect(await picker.boundingBox()).toEqual({ x: 0, y: 0, ...viewport });
		expect(await menu.boundingBox()).toEqual(menuPosition);
		expect(await modes.boundingBox()).toEqual(modePosition);
		expect(await done.boundingBox()).toEqual(donePosition);
		await expect(menu).toHaveAttribute('aria-expanded', 'true');
		await expect(page.getByRole('table')).toBeHidden();
		await modes.getByRole('button', { name: 'Bus', exact: true }).click();
		await expect(page).toHaveURL('/overview/rail,light-rail');
		await expect(selectedModes).toHaveText(['Rail', 'Light rail']);
		await done.click();
		await expect(page.getByRole('table')).toContainText('Northeast Corridor');
		await expect(page.getByRole('table')).not.toContainText('Newark – Jersey City');
		await expect(menu).toHaveAttribute('aria-expanded', 'false');
		await expect(menu).toBeFocused();
		expect(await menu.boundingBox()).toEqual(toggle);

		await tabs.getByRole('link', { name: 'Overview' }).click();
		await expect(picker).toHaveAccessibleName('Overview filters');
		await expect(selectedModes).toHaveText(['Rail', 'Light rail']);
		await modes.getByRole('button', { name: 'Light rail' }).click();
		await expect(selectedModes).toHaveText(['Rail']);
		await modes.getByRole('button', { name: 'Rail', exact: true }).click();
		await expect(page).toHaveURL('/overview');
		await expect(selectedModes).toHaveText(allModes);
		await page.keyboard.press('Escape');
		await expect(picker).toBeHidden();
		await expect(page.getByRole('table')).toContainText('Newark – Jersey City');
		await tabs.getByRole('link', { name: 'Select lines' }).click();
		await expect(picker).toHaveAccessibleName('Select lines');
		await done.click();
		await expect(page.locator('.chip-name')).toHaveText('Bus 001');
	});
}

test('mobile Overview keeps a filter edit together in browser history', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto('/overview/rail');
	const menu = page.getByRole('button', { name: 'Overview filters' });
	const table = page.getByRole('table');
	const selectedModes = page
		.getByRole('group', { name: 'Transit mode' })
		.getByRole('button', { pressed: true });
	await expect(table).toBeVisible();
	await menu.click();
	await expect(selectedModes).toHaveText(['Rail']);
	await page.getByRole('button', { name: 'Light rail', exact: true }).click();
	await page.getByRole('combobox', { name: 'Fiscal year' }).selectOption('2025');
	await page.getByRole('button', { name: 'Done' }).click();
	await expect(page).toHaveURL('/overview/rail,light-rail?year=2025');
	await expect(table).toContainText('Hudson-Bergen Light Rail');
	const filtered = page.url();
	await page.goBack();
	await expect(page).toHaveURL('/overview/rail');
	await expect(table).toBeVisible();
	await expect(table).not.toContainText('Hudson-Bergen Light Rail');
	await page.goForward();
	await expect(page).toHaveURL(filtered);
	await expect(table).toHaveAccessibleName(/FY 2025/);
	await menu.click();
	await expect(selectedModes).toHaveText(['Rail', 'Light rail']);
	await page.reload();
	await expect(table).toBeVisible();
	await expect(menu).toHaveAttribute('aria-expanded', 'false');
	await menu.click();
	await expect(selectedModes).toHaveText(['Rail', 'Light rail']);
});

test('the mobile homepage offers both views without preselecting either one', async ({ page }) => {
	await page.setViewportSize({ width: 320, height: 760 });
	await page.goto('/');
	const nav = page.getByRole('navigation', { name: 'Explorer view' });
	const active = nav.locator('[aria-current]');
	await expect(nav.getByRole('link')).toHaveText(['Overview', 'Select lines']);
	await expect(active).toHaveCount(0);
	const overview = page.getByRole('link', { name: 'Go to Overview', exact: true });
	const start = page.getByRole('button', { name: 'Select a line', exact: true });
	await expect(overview).toBeInViewport({ ratio: 1 });
	await expect(start).toBeInViewport({ ratio: 1 });
	await overview.click();
	await expect(page.getByRole('dialog', { name: 'Overview filters' })).toBeVisible();
	await expect(active).toHaveText('Overview');
	await expect(page).toHaveURL('/overview');
	const modes = page.getByRole('group', { name: 'Transit mode' });
	await expect(modes.getByRole('button', { pressed: true })).toHaveText(allModes);
	await page
		.getByRole('combobox', { name: 'Division' })
		.selectOption({ label: 'Light rail · Newark' });
	await page.getByRole('button', { name: 'Done' }).click();
	await expect(page).toHaveURL('/overview?division=NLR');
	await expect(page.getByRole('table')).toContainText('Newark Light Rail');
	await expect(page.getByRole('rowheader')).toHaveCount(1);
	await page.goBack();
	await expect(page).toHaveURL('/');
	await expect(active).toHaveCount(0);
	await nav.getByRole('link', { name: 'Select lines' }).click();
	await expect(page).toHaveURL('/chart/bus');
	await expect(page.getByRole('dialog', { name: 'Select lines' })).toBeVisible();
	await expect(active).toHaveText('Select lines');
});

test('filters the fiscal year, mode, and division on a narrow phone', async ({ page }) => {
	await page.setViewportSize({ width: 320, height: 760 });
	await page.goto('/');
	await page.getByRole('link', { name: 'Overview', exact: true }).click();
	const modes = page.getByRole('group', { name: 'Transit mode' });
	const selectedModes = modes.getByRole('button', { pressed: true });
	const bus = modes.getByRole('button', { name: 'Bus', exact: true });
	const rail = modes.getByRole('button', { name: 'Rail', exact: true });
	const lightRail = modes.getByRole('button', { name: 'Light rail' });
	const menu = page.getByRole('button', { name: 'Overview filters' });
	const done = page.getByRole('button', { name: 'Done' });
	const year = page.getByRole('combobox', { name: 'Fiscal year' });
	const division = page.getByRole('combobox', { name: 'Division' });
	await expect(page).toHaveURL('/overview');
	await expect(selectedModes).toHaveText(allModes);
	await expect(year).toBeInViewport({ ratio: 1 });
	await expect(division).toBeInViewport({ ratio: 1 });
	await done.click();
	await expect(modes).toBeHidden();
	const rows = page.locator('tbody tr');
	await rows.nth(100).scrollIntoViewIfNeeded();
	await page.getByRole('button', { name: 'Fare recovery', exact: true }).click();
	await expect(rows.first()).toContainText('169.7%');
	await expect(rows.first()).toBeInViewport({ ratio: 1 });
	await menu.click();
	await bus.click();
	await lightRail.click();
	await expect(selectedModes).toHaveText(['Rail']);
	await expect(division).toBeInViewport({ ratio: 1 });
	await done.click();
	await expect(rows.filter({ hasText: 'Hudson-Bergen Light Rail' })).toHaveCount(0);
	await expect(rows.filter({ hasText: 'Pascack Valley' })).toHaveCount(1);
	await menu.click();
	await division.selectOption({ label: 'Newark Division' });
	await year.selectOption('2018');
	await done.click();
	await expect(rows.filter({ hasText: 'Pascack Valley' })).toHaveCount(0);
	await expect(rows.filter({ hasText: 'Northeast Corridor' })).toHaveCount(1);
	await expect(rows.filter({ hasText: 'Northeast Corridor' }).locator('td')).toHaveText([
		'31,581,675',
		'—',
		'83.5%',
		'—'
	]);
	await menu.click();
	await expect(division).toHaveValue('NEWARK');
	await expect(year).toHaveValue('2018');
	await rail.click();
	await expect(selectedModes).toHaveText(allModes);
	await expect(division.locator('option:checked')).toHaveText('All divisions');
	await expect(division.locator('option[value="NEWARK"]')).toHaveText('Rail · Newark Division');
	await bus.click();
	await rail.click();
	await expect(selectedModes).toHaveText(['Light rail']);
	await expect(division).toHaveValue('');
	await done.click();
	await expect(
		page.getByRole('columnheader', { name: 'Fare recovery', exact: true })
	).toHaveAttribute('aria-sort', 'descending');
	await expect(rows.filter({ hasText: 'Hudson-Bergen Light Rail' })).toHaveCount(1);
	await expect(rows.filter({ hasText: 'Northeast Corridor' })).toHaveCount(0);
	expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
	await page.getByRole('link', { name: 'Select lines' }).click();
	await expect(page).toHaveURL('/chart/bus');
	await expect(page.getByRole('dialog', { name: 'Select lines' })).toBeVisible();
	await page.getByRole('link', { name: 'Overview' }).click();
	await expect(selectedModes).toHaveText(['Light rail']);
	await done.click();
	await expect(page.getByRole('dialog')).toBeHidden();
	await expect(page.getByRole('table')).toContainText('Hudson-Bergen Light Rail');
});

test('a shared overview restores its filters and sort, ignoring individual chart selections', async ({
	page
}) => {
	const url = '/overview/bus?year=2022&division=CENTRAL&sort=line&order=asc&lines=rail-NEC';
	await page.goto(url);
	const rows = page.locator('tbody tr');
	await expect(rows.first()).toContainText('001');
	await expect(rows.nth(1)).toContainText('Est. 514,496');
	await expect(rows.filter({ hasText: 'Northeast Corridor' })).toHaveCount(0);
	await expect(page.getByRole('combobox', { name: 'Division' })).toHaveValue('CENTRAL');
	await rows.last().scrollIntoViewIfNeeded();
	const year = page.getByRole('combobox', { name: 'Fiscal year' });
	await year.focus();
	await year.selectOption('2026');
	await expect(rows.first()).toContainText('4,043,155');
	await expect(rows.first()).toBeInViewport();
	await expect(year).toBeFocused();
	await page.goBack();
	await expect(page).toHaveURL(url);
	await expect(rows.first()).toContainText('3,534,809');
	await page.getByRole('button', { name: 'About', exact: true }).click();
	await page.getByRole('button', { name: 'Close', exact: true }).click();
	await expect(page).toHaveURL(url);
	await expect(rows.first()).toContainText('3,534,809');
});
