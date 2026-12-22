# NJ Ridership Explorer

The homepage starts with neither view selected. On desktop, choose **Overview** or **Go to Overview** to see all lines. Choosing a mode, fiscal year, or division also opens **Overview**, even if you choose the displayed year or **All divisions**. Dismissing either dropdown without choosing an option leaves you on the homepage. Choose **Select a line** to open the chart selector.

On phones and tablets, tap **Overview** or **Select lines** to open the full-screen selector. **Overview** starts with Bus, Rail, and Light rail selected. PATH stays off by default. Tap a selected mode to exclude it, then tap **Done** to see the table. Use the menu button beside the tabs to change your choices. Shared table and chart links open directly to the results.

## Overview

Choose **Overview** or open `/overview` to compare lines for one fiscal year. The table starts with the latest year and the busiest lines first. Toggle Bus, Rail, and Light rail independently to compare modes. For example, `/overview/bus` shows only buses, `/overview/bus,rail` combines bus and rail, and `/overview/rail,light-rail` shows both rail modes. Turn off the last active mode to see all modes. Changing modes clears the division filter. PATH opens its own preview.

Choose a fiscal year and division below the mode bar. **Division** lists all divisions by default and narrows to the modes you select. When the list includes multiple modes, each name starts with its mode so you can distinguish **Rail · Newark Division** from **Light rail · Newark**.

The year, division, and sort order stay in the query string. For example, `/overview/rail?year=2025&division=NEWARK` shows the Newark Division in FY 2025. Select any column heading to sort. Select it again to reverse the order. Follow a line's code or name to open its chart in **Select lines**. Return to **Overview** to see the same filters and sort order, or copy the URL to share the table.

Overview lists each bus route, rail line, and light rail system with at least one annual figure for that year. Combined rail groups can overlap with individual lines. Ridership changes are percentages, and fare recovery changes are percentage points (pp). Both compare with the immediately preceding fiscal year. A dash means the figure or comparison is unavailable. Missing values sort last in either direction.

## Select lines

Open `/chart` to select lines or use `/chart/bus`, `/chart/train`, or `/chart/light-rail` to start on the Bus, Rail, or Light rail tab with no lines selected. On phones and tablets, these links open the selector. Links with selected lines open the chart first, even if you reload while the selector is open. For example, `/chart/bus?lines=bus-119,bus-010,bus-125,bus-088&chart=indexed` opens an indexed comparison of four bus routes. Use `/about` to open About directly.

The PATH tab at `/chart/path` shows “Coming soon...” and has no lines to select yet. Switch back to Bus, Rail, or Light rail to see your previous selections.

Select Bus, Rail, or Light rail. Each list starts with Totals. Bus and Rail also list individual routes and lines. Search by route number, line name, or division. Select an item again to remove it, use the × beside its chart label, or choose Clear all.

Copy the address bar link to share your selection in order. For example, `/chart?lines=bus-001,rail-NEC,light_rail-HBLR` opens Bus 001, the Northeast Corridor, and Hudson-Bergen Light Rail. Clearing all lines or removing the last one removes the `lines` parameter.

Links also preserve the metric and chart type. Ridership and Line are the defaults, so their parameters are optional. Use `metric=fare-recovery` for Fare recovery and `chart=stacked` or `chart=indexed` for the other chart types. For example, `/chart?lines=bus-001,rail-NEC&metric=fare-recovery&chart=indexed` compares fare recovery for Bus 001 and the Northeast Corridor relative to their base years.

Older chart links and Overview links with a `mode` query parameter redirect to the new paths. Use Back and Forward to revisit tabs, selections, and chart settings. If removing a line restores the previous URL, the explorer goes back one step so you can use Forward to restore that line.

Choose ridership or fare recovery, then choose a chart view. Hover, focus, or tap a year to compare the values for that year. Select a partial entry in the table to see its estimated subtotal and covered months.

- **Line** plots each selection’s annual values.
- **Stacked** shows how each selection contributes to total ridership. Each band’s thickness represents its trips. The top edge shows the sum of available trips. Stacking is unavailable for fare recovery because the percentages cannot be added together.
- **Indexed** sets each selection’s first positive annual value to 100%. An index of 85% means a 15% decrease since that year. If base years differ, each label shows its own year. Missing values leave gaps, and a later zero means a 100% decrease. A series with no positive value has no index.

The table and CSV keep the original annual values in every view.

The route picker shows full bus names and lets them wrap. The chart legend and table headers use compact labels such as **Bus 009**. Hover over a number for half a second or focus a legend button with the keyboard to see the full name. Press Escape to dismiss the tooltip.

## Ridership totals

Select a bus or commuter rail division to see its routes or lines above the chart. Choose one to compare it with the division, or use **Select all** to add the entire list in one step. **Deselect all** removes only that division’s individual lines. The division total stays selected.

For long bus lists, choose **Show all** to expand the list. Hover over a number or focus it with the keyboard to see the route name.

The picker and division lists include only routes and lines with at least one full year of published ridership. Shared links skip routes without a full year. For eligible routes, the table and CSV retain partial-year subtotals.

Each division’s pie icon shows its share of passenger trips for that mode in the latest full fiscal year. Hover over the icon for the percentage and year. The [division table](../data/derived/divisions.md#fy2026-ridership-shares) lists the FY2026 figures.

Select the first option in each mode to compare all three totals, or open `/chart?lines=bus-ALL,rail-ALL,light_rail-ALL`. The following IDs also work alongside individual lines in shared links.

| Mode       | Total            | Divisions and reporting groups                       |
| ---------- | ---------------- | ---------------------------------------------------- |
| Bus        | `bus-ALL`        | `bus-NORTHERN`, `bus-CENTRAL`, `bus-SOUTHERN`        |
| Rail       | `rail-ALL`       | `rail-HOBOKEN`, `rail-NEWARK`, `rail-ATLANTIC-CITY`  |
| Light rail | `light_rail-ALL` | `light_rail-HBLR`, `light_rail-NLR`, `light_rail-RL` |

Bus and commuter rail divisions add available annual trips for their [fixed lists of lines](../data/derived/divisions.md). Greenville stays in Northern. Atlantic City appears separately from Newark for ridership reporting. Divisions add up to the total for each mode from FY2018 onward.

**Compare FY2025 and FY2026 with care.** The bus total covers 259 routes in FY2025 and 225 in FY2026, with 223 routes in common. The June FY2026 report omits several contract services. A gap alone cannot establish whether service stopped.

Light rail has three [division totals](../data/derived/divisions.md#light-rail-divisions). Use `HBLR` for Hudson-Bergen, `NLR` for Newark, and `RL` for Southern Light Rail (River LINE) in searches and shared links. Each total covers a whole system. The reports give no separate count for services such as 8th Street–Hoboken.

The headline and stacked chart count overlapping selections once. For example, `/chart?lines=bus-NORTHERN,bus-006` includes Route 006 in Northern’s total. The stacked chart marks Route 006 with a hollow dot and draws only Northern’s band. The other chart views, table, and CSV keep both series. Whole modes and light rail divisions show reported fare recovery when available. Bus and commuter rail divisions have no reported ratio.

## Fare recovery by mode

Choose **All bus routes**, **All rail lines**, or **All light rail**, then **Fare recovery**. The chart and table show NJ Transit’s published board figures excluding overhead for FY2018–25. In Line and Indexed views, a dotted segment connects FY2025 to the FY2026 estimate. **Est.** marks the estimates of 35.4% for bus, 39.2% for rail, and 11.8% for light rail. Individual lines and divisions keep their existing figures.

The estimate adds each mode’s FY2025 percentage-point gap between board and OPRA figures to its FY2026 OPRA figure. For bus, adding 7.3 percentage points to 28.1% gives 35.4%. See [the calculation and source comparison](../data/review/mode-fare-recovery/README.md#fy2026-estimates).

When a download includes a mode total, the `mode_recovery_series` column distinguishes `board_excluding_overhead` from `estimated_board_excluding_overhead`. It stays blank for lines and divisions. The `ridership_status` column describes passenger trips independently.

## Commuter rail links

Use these abbreviations in the rail search box or after `rail-` in a link. They draw on NJ Transit’s [rail schedules](https://www.transit.land/data/feeds/f-dr5-nj~transit~rail), [service alerts](https://www.njtransit.com/travel-alerts-to?line=BNTN&tab=Rail), and [service notices](https://www.njtransit.com/press-releases/nj-transit-service-plan-afternoon-commute).

Select `MNE-ALL` for Morristown and Gladstone together or `MOBO-ALL` for both Montclair-Boonton terminals. Both graphs cover FY2018–26. NJ Transit reported the combined counts in FY2018–22. From FY2023, the explorer [adds the two individual line counts](../data/derived/README.md#combined-rail-series) in each pair. A change in sources affects comparisons between FY2022 and FY2023. Port Jervis and the four individual services first appear separately in FY2023.

For example, `/chart?lines=rail-MOBO-ALL,rail-MOBO-HOB,rail-MOBO-NYP` shows the combined series alongside both terminals. The headline counts each trip once. The CSV labels combined ridership as `reported` through FY2022 and `sum` from FY2023 onward.

| Abbreviation | Commuter rail line                 |
| ------------ | ---------------------------------- |
| `ACRL`       | Atlantic City                      |
| `MNEG`       | Gladstone Branch                   |
| `MNE-ALL`    | Morris & Essex with Gladstone      |
| `MOBO-ALL`   | Montclair-Boonton (both terminals) |
| `MNBN`       | Main / Bergen County               |
| `MOBO-HOB`   | Montclair-Boonton to Hoboken       |
| `MOBO-NYP`   | Montclair-Boonton to New York      |
| `MNE`        | Morristown / Morris & Essex        |
| `NJCL`       | North Jersey Coast Line            |
| `NEC`        | Northeast Corridor                 |
| `PVL`        | Pascack Valley                     |
| `PJL`        | Port Jervis                        |
| `RVL`        | Raritan Valley                     |

## Line names

The picker and tooltips use the same full name. Search also matches the original report descriptions and the short names from the [All Schedules review](../data/derived/README.md#bus-route-names). For example, searching for “Montgomery St – West Side Ave” finds **009 Montgomery Street – West Side Avenue**, and “Freehold” still finds **131 Sayreville – New York**. From the repository root, run `python3 data/apply_bus_names.py --check` to verify the saved sources and labels offline.

Many bus descriptions in the ridership reports end after 16 characters. The [tooltip names](src/lib/bus-names.json) expand these descriptions using NJ Transit's [FY 2019–22](https://pub.njleg.gov/publications/budget/governors-budget/2023/NJT_response_2023.pdf#page=15) and [FY 2021–24](https://pub.njleg.gov/publications/budget/governors-budget/2025/NJT_response_2025.pdf#page=32) ridership tables, [bus schedules](https://www.njtransit.com/all-schedules-to), and [New York route list](https://www.njtransit.com/getting-new-york-bus). Historical names also draw on the [route 95 notice](https://www.njtransit.com/press-releases/nj-transit-proposes-discontinuation-bus-route-95) and [July 2022 service schedule](https://www.njtransit.com/independence-day-7422).

Names describe the route across the dataset. Service patterns and endpoints can vary by year. Historical records with no verified description keep their route number. CSV downloads retain the original database names.

## How to read the series

In Line and Stacked, the ridership headline shows the sum of full-year trips for the selected lines. The percentage change compares that sum with the previous fiscal year. When comparing lines, each label also shows the change in that line’s trips from the previous fiscal year. A dash means the comparison lacks a full-year figure or the previous value was zero. If some lines lack data, the summary shows how many contributed and omits the combined change when the two years cover different lines. Fare recovery ratios stay separate for each line.

Indexed compares each value with its base year. For example, if fare recovery rises from 20% in the base year to 25%, the index is 125% and the change is +25%.

[NJ Transit’s budget responses](../data/derived/README.md#annual-counts-from-budget-responses) supply bus ridership for FY2018–25, including contracted routes, and rail and light rail ridership for FY2018–22. The detailed comparison and June reports supply rail and light rail ridership from FY2023 onward. The explorer skips projections. For example, Route 082 in FY2020 shows the published 43,918 trips even though the monthly averages omit April.

The database treats [zero bus trip counts](../data/derived/README.md#zero-bus-trip-counts) as unavailable and checks for positive counts in other reports. The chart leaves gaps when no annual figure is available. Partial-year estimates stay separate in the table and CSV. A reported 0% fare recovery ratio remains valid.

Dotted lines lead into FY2021 and FY2022 estimates for [Routes 2, 10, 22, 23, 88, and 119](../data/review/hudson-bus-ridership-2026-12-14/README.md) and [Route 463](../data/derived/README.md#zero-bus-trip-counts). Each estimate uses 12 months of daily averages. All three bus divisions and the all-bus series include estimates in both years. Routes 22 and 23 use [reported FY2023 counts](../data/review/hudson-bus-ridership-2026-12-14/README.md#fy2023-reported-counts) from the FY2023–24 comparison.

[Reported fare recovery](../data/derived/README.md#fare-recovery) for lines and light rail divisions runs from FY2018 through FY2026 where available. The comparison and June reports take priority over budget figures. Contract service with no percentage remains blank. NJ Transit published combined ratios for `MNE-ALL` and `MOBO-ALL` through FY2025. The explorer excludes the FY2026 projections. The [comparison CSV](../data/derived/fare_recovery_comparison.csv) lists each budget ratio, its source page, and the figure used.

## Timetable artwork

The homepage starts with a random NJ Transit illustration. The empty chart screen follows the active mode. Once you make a selection, the chart shows one illustration for each selected mode, in bus, rail, and light rail order. The [local SVGs](static/timetables) share the explorer’s blue palette.

- **Bus** — The [April 15, 2000 Route 40 timetable](https://web.archive.org/web/20000829090041id_/http://www.njtransit.state.nj.us/docs/Pdffiles/T0040.pdf) contains the same illustration as the [October 16, 1999 cover](https://i.ebayimg.com/images/g/HzkAAOSwUllk64Qq/s-l1600.jpg). The SVG uses the PDF’s original bus, NJ emblems, and side lettering, with slightly heavier linework for small screens. The destination sign and front “TRANSIT” use regular Helvetica converted to outlines with the PDF’s spacing and angles.
- **Commuter rail** — Passenger cab car from the [April 27, 2003 Northeast Corridor timetable](https://web.archive.org/web/20030806194501id_/http://www.njtransit.com/pdf/rail/r0070.pdf). The SVG retains the train and a short section of track, with thicker outlines for small screens.
- **Light rail** — The three-quarter view of car 2010A adapts the side windows, doors, and lettering from the [May 22, 2000 Hudson-Bergen Light Rail timetable](https://web.archive.org/web/20000823011035id_/http://www.njtransit.state.nj.us/docs/pdffiles/r0100.pdf). The car and track share a perspective based on [Kinkisharyo’s drawings of the three-section vehicle](https://www.kinkisharyo.com/wp-content/uploads/2015/08/NJT3.pdf#page=2). The tapered cab, curved roof, and raised pantograph follow [the manufacturer’s photos](https://www.kinkisharyo.com/projects/jersey-city-nj-new-jersey-transit-njt-5-section-lrv/jersey-city-nj-new-jersey-transit-njt-3-section-lrv/).
- **PATH** — The [original illustration](static/timetables/path.svg) shows Newark-bound PA-5 car 5584 with the interior lights on. The car proportions and window spacing follow [Khalis Ward’s Harrison photograph](https://images.cf.nycsubway.org/images/i120000/img_120303.jpg). The cab and markings draw on [Trevor Logan’s front view](https://upload.wikimedia.org/wikipedia/commons/b/b8/PATH_Kawasaki_5602c.jpg) and [the Port Authority’s photograph](https://s7d9.scene7.com/is/image/panynjaviation/2_PATH%3Aphoto-4x3).

## Data source

At build time, [the data loader](src/lib/server/readLines.ts) reads `line_series`, `rail_group_members`, `line_divisions`, and `ridership_summaries` from [the SQLite database](../data/derived/njtransit.sqlite). Vite bundles the same public series for the Worker and the browser. The Worker reads the URL and renders the selected lines, metric, and chart in the first HTML response. After the page loads, the browser handles changes locally.

Download CSV includes both metrics for all selections and a `level` column with `mode`, `division`, or `line`. The [totals CSV](../data/derived/ridership_summaries.csv) contains all 12 series. Rebuild after refreshing SQLite to update a production preview.

## Run locally

Use Node.js 24 and Bun from this directory.

```sh
bun install --frozen-lockfile
bun run dev
```

## Validate and preview

```sh
bun run check
bunx playwright install chromium
bunx playwright test
bun run build
bun run preview
```

## Deploy to Cloudflare Workers

Run these commands from `explorer/` in a checkout that includes `../data/derived/njtransit.sqlite`. Sign in with `bunx wrangler login` if you haven’t already.

```sh
bun install --frozen-lockfile
bun run preview:worker
```

Stop the local preview with Ctrl+C. Run `bun run deploy` to rebuild and publish the `njtransit-ridership` Worker using [wrangler.jsonc](wrangler.jsonc).

Open [`/version`](https://njridership.jimmybot.com/version) to see the deployed build’s full Git commit hash as plain text. The build reads `git rev-parse HEAD` from the checkout. Commit changes before deploying so the hash identifies the code you publish.

The [SvelteKit Cloudflare adapter](https://svelte.dev/docs/kit/adapter-cloudflare) builds the Worker and its static assets in `.svelte-kit/cloudflare/`. The raw reports, review archives, and database stay outside the deployment. Rebuild and redeploy after updating the data.

See [coverage, source selection, and database rebuild instructions](../data/derived/README.md) for the fiscal year definitions, historical estimation method, and known gaps.
