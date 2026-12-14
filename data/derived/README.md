# NJ Transit ridership and fare recovery

Open `njtransit.sqlite` with SQLite. The data cover FY2018 through FY2026, including years with no records. **FY2026 means July 1, 2025 through June 30, 2026.** Ridership counts passenger trips. Fare recovery is stored as a fraction, so 0.204 means 20.4%.

The `annual` table holds individual bus routes and commuter rail lines. Each [light rail system](divisions.md#light-rail-divisions) appears in `division_totals` because the reports cover the whole system. For example, Hudson-Bergen Light Rail has no separate ridership figure for 8th Street–Hoboken.

Use `annual_observations` to query all three modes together. It has one row per mode, code, and fiscal year. The `level` column is `line` for bus and commuter rail and `division` for light rail. The view contains 2,149 annual trip counts (2,147 reported and two estimated) and 721 annual recovery ratios. Another 355 rows have only partial trip estimates. The database keeps the partial amounts in `partial_ridership` and leaves `ridership` null.

For the full series shown in the explorer, use `line_series` for bus and commuter rail and `division_totals` for light rail. The [two combined rail series](#combined-rail-series) overlap their individual lines. **Use `annual` for additive line counts** or read the mode and division totals directly.

## Ridership summaries

The [summary CSV](ridership_summaries.csv) and SQLite view `ridership_summaries` give 12 series for FY2018–26. A blank `division` in the CSV (SQL `NULL`) selects the whole mode. The totals stay separate from individual lines in `annual`.

| Mode | Whole mode (`mode_totals`) | Groups in `division_totals` |
| --- | --- | --- |
| `bus` | All bus routes | Northern, Central, and Southern |
| `rail` | All rail lines | Hoboken, Newark, and Atlantic City |
| `light_rail` | All light rail | Hudson-Bergen Light Rail, Newark Light Rail, and Southern Light Rail (River LINE) |

The [FY2026 ridership shares](divisions.md#fy2026-ridership-shares) show each division’s percentage of trips on its mode. Atlantic City counts as its own rail division.

**Bus and commuter rail** use the [fixed line assignments](divisions.md) for every year. The build loads [divisions.csv](divisions.csv) into `line_divisions`, keyed by `mode` and `code` as text. Greenville belongs to Northern throughout. Shared routes contribute once. Four unassigned bus codes have only blanks or partial zeros.

Bus and commuter rail division totals add available full-year line counts. `lines_with_ridership` counts those lines, including explicitly reported zeros. A division has status `sum` for reported line counts or `estimated` for estimates. FY2018 bus division subtotals include available January–June trips in `partial_ridership`. A covered month has data for at least one route. Commuter rail starts in FY2019. Its [source and line breakdown](#rail-and-light-rail) change in FY2023.

**Light rail** uses the system figures directly. The `division_code` field identifies `HBLR`, `NLR`, and `RIVER`. Each system retains its FY2018 partial estimate, FY2019–26 reported trips, and FY2024–26 reported fare recovery ratios. The `division_totals` table records the sources in `ridership_source` and `recovery_source`. The `lines_with_ridership` field is blank for light rail divisions and whole modes.

For all three modes, the divisions sum to the mode total from FY2019 onward. Avoid adding a whole mode to its divisions or a division to its member lines. Bus and commuter rail division recovery ratios cannot be calculated from line percentages alone.

**FY2026 has narrower bus coverage.** The FY2025 total includes 264 routes. The June FY2026 report covers 226. The 38 routes absent in FY2026 accounted for 3,120,960 trips in FY2025. Changes in the totals therefore reflect both ridership and coverage. The FY2026 projection in the FY2027 budget response is excluded.

## Coverage and gaps

The table counts bus routes, commuter rail lines, and light rail divisions with a full-year value in `annual_observations`. Mode totals are separate. A blank in the source, a missing year, or an unlisted route does not establish whether a service operated.

| Fiscal year | Bus routes with trips | Rail lines or groups with trips | Light rail divisions with trips | Recovery ratios across all modes | Trip basis |
| --- | ---: | ---: | ---: | ---: | --- |
| 2018 | 0 | 0 | 0 | 0 | Partial only |
| 2019 | 252 | 8 | 3 | 0 | Reported and estimated |
| 2020 | 252 | 8 | 3 | 0 | Reported and estimated |
| 2021 | 264 | 8 | 3 | 0 | Reported |
| 2022 | 263 | 8 | 3 | 0 | Reported |
| 2023 | 264 | 11 | 3 | 0 | Reported |
| 2024 | 264 | 11 | 3 | 240 | Reported |
| 2025 | 264 | 11 | 3 | 241 | Reported |
| 2026 | 226 | 11 | 3 | 240 | Reported |

- **FY2018** lacks July–December 2017. Bus and light rail observations start in January 2018. Private carrier figures are zero or unusually low through April 2018.
- **FY2019–22** includes eight reported commuter rail groups and all three light rail divisions. Only bus 463 in FY2019 and FY2020 still needs a full-year estimate from monthly averages.
- **FY2023 onward** uses eleven commuter rail lines. Port Jervis first appears separately in FY2023.
- **FY2023** includes published counts for 17 buses with dashes in the FY2023–24 comparison, including six positive Monmouth County figures.
- **FY2024–26** recovery ratios come from the original comparison and June reports. Contract routes can have trips without a ratio. Some published ratios for 319 and 355 exceed 100%.
- **Historical-only bus IDs** include 60 with partial estimates and seven with no usable day averages (216, 348, 660, 666, 667, 689, and 970). SQLite retains all 333 bus codes. The explorer shows 266 routes with at least one annual figure, including explicitly reported zeros.

## Annual counts from budget responses

The [parser](../annual_reports.py) reads the three actual passenger-trip columns from Appendix A of each saved report. It skips the projection column, change percentages, and farebox ratios. The first page in each range lists eight commuter rail groups and three light rail systems. Bus counts include rows marked `Bus ( c )` for contract service.

| NJ Transit budget response | Local copy | Actual years | Bus routes |
| --- | --- | --- | ---: |
| [FY2023](https://pub.njleg.gov/publications/budget/governors-budget/2023/NJT_response_2023.pdf#page=15) | [pp. 15–18](../raw/NJT_response_2023.pdf#page=15) | FY2019–21 | 251 |
| [FY2025](https://pub.njleg.gov/publications/budget/governors-budget/2025/NJT_response_2025.pdf#page=32) | [pp. 32–34](../raw/NJT_response_2025.pdf#page=32) | FY2021–23 | 263 |
| [FY2026](https://pub.njleg.state.nj.us/publications/budget/governors-budget/2026/njt_response_2026.pdf#page=35) | [pp. 35–37](../raw/NJT_response_2026.pdf#page=35) | FY2022–24 | 263 |
| [FY2027](https://pub.njleg.state.nj.us/publications/budget/governors-budget/2027/njt_response_2027.pdf#page=33) | [pp. 33–34](../raw/NJT_response_2027.pdf#page=33) | FY2023–25 | 263 |

### Rail and light rail

The four appendices contain 96 commuter rail and 36 light rail counts. After removing repeated years, there are 56 commuter rail and 21 light rail counts for FY2019–25. The appendices agree wherever they overlap. The database keeps every source row in `annual_reports`.

**Commuter rail** uses all eight appendix rows in FY2019–22. [The FY2023 response, p. 15](../raw/NJT_response_2023.pdf#page=15) combines Morristown with Gladstone (`MNE-ALL`) and both Montclair-Boonton destinations (`MOBO-ALL`). Both combined groups belong to Hoboken. Port Jervis has no separate count. The build leaves the individual lines blank for those years and does not allocate trips between them.

Starting in FY2023, the explorer uses all eleven lines from the [detailed comparison](../raw/rail-lightrail-bus-ridership-fare-recovery-ratio-FY23-FY24.pdf) and June reports. The detailed reports list Port Jervis separately and split both combined groups. Even individual lines such as the Northeast Corridor differ between sources. The build selects one entire breakdown per year to avoid double counting. All appendix rail rows in FY2023–25 have `selected = 0`, including the six combined group-years with no direct counterpart. Take care when comparing FY2022 with FY2023 because the change reflects a switch in sources as well as changes in trips.

| Fiscal year | Sum of eight appendix groups | Sum of eleven detailed lines used in explorer |
| --- | ---: | ---: |
| 2023 | 48,369,212 | 53,774,539 |
| 2024 | 54,260,452 | 60,413,306 |
| 2025 | 54,516,908 | 60,736,652 |

**Light rail** uses the three published annual system counts in FY2019–22. For example, Hudson-Bergen had 15,921,335 reported trips in FY2019. The earlier quarterly estimate of 16,203,950 can still be reconstructed from `periods`. All nine overlapping system counts in FY2023–25 match the detailed reports exactly. The build retains the detailed sources in those years.

#### Combined rail series

The [SQLite views](../schema.sql) extend both combined groups through FY2026. The explorer and CSV use the published totals (`reported`) for FY2019–22. For FY2023–26, `line_series` adds the selected annual counts for the two members in `rail_group_members` and marks the result `sum`. The eight sums supplement the graphs only. The underlying `annual` table, coverage counts, and division and mode totals still use one breakdown per year.

| Combined series | First member | Second member | FY2026 trips |
| --- | --- | --- | ---: |
| `MOBO-ALL` | Montclair-Boonton to Hoboken (`16510/16530`) | Montclair-Boonton to New York (`16550`) | 4,357,919 |
| `MNE-ALL` | Morristown (`16500`) | Gladstone (`16520`) | 11,929,425 |

A sum requires both counts for the same year. A missing count leaves a gap, and a reported zero is valid. The combined series have no calculated fare recovery ratio. The detailed counts can differ from the older budget tables even after regrouping. For example, the FY2023 Montclair-Boonton sum is 1,229,255 + 2,347,342 = 3,576,597 trips. The FY2027 budget response lists 2,691,269 for the same year. The graph follows the same detailed reports as the Hoboken total from FY2023 onward.

**For a future records request**, ask for annual passenger trips by line for each of FY2019, FY2020, FY2021, and FY2022, using the [FY2023–24 comparison](../raw/rail-lightrail-bus-ridership-fare-recovery-ratio-FY23-FY24.pdf) definitions. Request the four services above separately, plus Port Jervis (`17800`). A complete eleven-line report for each year would also let us reconcile the totals and compare all lines on the same basis.

### Annual bus counts

The four appendices agree wherever they overlap. Their 3,120 bus observations supply 1,820 distinct route-year counts. The build prefers the latest appendix with an actual value because these tables cover both direct and contracted service. All versions remain in `annual_reports`. The original comparison and June reports give different numeric counts for 17 entries.

| Fiscal year | Bus codes with conflicting counts |
| --- | --- |
| 2023 | 022, 023 |
| 2024 | 002, 022, 088, 830, 831, 832, 834, 836, 837, 838, 986 |
| 2025 | 002, 088, 353, 986 |

For example, the FY2027 response reports 582,200 trips on 002 for FY2025, while the June comparison lists 505,471. Only the first value enters the totals. Reported zeros can disagree with monthly estimates, including 878 in FY2022. Check `periods` for the underlying averages.

**Route 082 in FY2020** had 43,135 estimated trips across 11 months. April 2020 has blank daily averages. [The FY2023 response, p. 15](../raw/NJT_response_2023.pdf#page=15) reports 43,918 trips for the year. The difference cannot be assigned to April because the other months were estimates. The appendices resolve 15 of the 16 bus records with 11 usable months. Code 007 in FY2022 still lacks July 2021 and has no published annual count. Its 19,028 trips remain a partial estimate.

## How figures were combined

All 23 PDFs and the workbook in `data/raw` are included. Source filenames, page numbers or workbook ranges, and original service labels where available are in `annual_reports` and `periods`. Both tables preserve overlapping sources. The `selected` flag identifies which records feed the derived series. Superseded combined rail groups have no selected record in years with detailed reports.

1. Use the [budget response rules](#annual-counts-from-budget-responses) for published trips. Prefer budget responses for buses and detailed reports for rail and light rail when both are available. Prefer the latest source within each set. Keep explicit zeros. Treat blanks and annual comparison dashes as unavailable. Fare recovery comes from the FY2023–24 comparison and June reports only.
2. For earlier periods multiply the average weekday, Saturday, and Sunday trips by their respective calendar day counts, including leap days. Round the combined month or quarter to a whole trip, then sum the periods. Rounded inputs, holidays, changing schedules, and service suspensions can affect these estimates. Only 12 covered months qualify as an annual estimate. There is no extrapolation or interpolation.
3. In monthly bus PDFs a dash is treated as accounting-format zero. A blank daily average makes the month incomplete. The parser reunites columns split across PDF pages and counts identical repeated rows once. For routes 002, 010, 022, 023, 088, and 119, prefer the private carrier workbook when both sources supply a complete month. It generally has more precise averages. The records can differ, so the two counts are never added.
4. Use three-digit bus codes across reports. Descriptions are often cut short in the source and the explorer expands selected names for readability. Rail services use the detailed report codes where the service matches and two separate codes for earlier combined groups. River LINE and Southern Light Rail share the code RIVER.
5. Sum selected route counts for FY2019–25 bus totals to include contract services once. Keep the original quarterly bus series in `periods` and the narrower June totals in `annual_reports`. Use the June report for FY2026. The FY2018–23 light rail totals combine the three systems. FY2019–24 commuter rail totals sum the selected groups or lines. Later totals come from the June reports. Never infer mode recovery from line percentages.

## Bus route names

On December 13, 2026, we applied the [reviewed All Schedules changes](../review/bus-names-2026-12-13/README.md) across all fiscal years. **29 routes got new picker labels.** For 19 of them, we also updated the explorer’s full name and the `name` column in [divisions.csv](divisions.csv). The other 10 already had the correct full name. For example, 009 now shows **Montgomery St – West Side Ave** in the picker and **Montgomery Street – West Side Avenue** in search and tooltips. SQLite and the explorer’s CSV export retain `MONTGOMERY ST -`.

### Reproduce the update

From the repository root, run the [update script](../apply_bus_names.py) with Python 3.10 or newer. It uses the standard library and the saved files, so it works offline. Run the second command alone for a read-only check.

```sh
python3 data/apply_bus_names.py
python3 data/apply_bus_names.py --check
```

The first command can run on the pre-review files or on an already updated checkout. It skips unchanged files. The check exits nonzero if any edits are pending or the source checks fail. A conflicting value in a reviewed field stops the update before any writes. To refresh a production preview, run `bun run build` from `explorer/`. The database build reads only the route keys and division assignments from the lookup, so these label edits require no SQLite rebuild.

### Source and matching rules

1. Verify the SHA-256 of the decompressed [All Schedules snapshot](../review/bus-names-2026-12-13/all-schedules.html.gz) against `metadata.source_sha256` in the [approved changes](../review/bus-names-2026-12-13/proposed-changes.json). The dated review preserves the original preview wording, pre-update file hashes, reasons, and before and after values.
2. Read `__NUXT_DATA__` from the saved [NJ Transit page](https://www.njtransit.com/all-schedules-to). Resolve the `busRoutes` array and each route’s `id` and `name` by array index. Compare all 280 entries with [the saved extract](../review/bus-names-2026-12-13/bus-routes.json), keeping both entries for 313 and 315. Check the separately captured [timetable headings](../review/bus-names-2026-12-13/timetable-titles.json) against the numeric `busSchedules` IDs, including repeats. Exclude “go 25” and “go 28” from numeric matching.
3. Left-pad each numeric bus ID to three digits and compare by code. The [complete comparison](../review/bus-names-2026-12-13/comparison.json) records the route list, timetable headings, and report descriptions side by side. The approved wording is a human decision for each route. For example, both schedule sources identify West Side for 009. We left 21 unresolved routes, 177 other full-year routes, and 102 historical routes unchanged. We added none of the 20 schedule numbers absent from the ridership data.
4. For both `rename` and `picker` decisions, copy `after.picker` into the `names` lookup in [transit.ts](../../explorer/src/lib/transit.ts). For `rename` only, copy `after.tooltip_entry` into [bus-names.json](../../explorer/src/lib/bus-names.json) and `after.division_lookup_name` into the matching bus row in the division lookup. No codes, division assignments, ridership figures, or fare recovery ratios change.

For a future refresh, save a new dated snapshot, capture the numeric timetable headings separately, and review the new differences before changing the script’s input directory and expected counts. Keep the December files together so the original decisions can be replayed.

## Queries

Run these against `data/derived/njtransit.sqlite`. The `lines` view lists bus and commuter rail codes with their first and last full years in `line_series`. Both `coverage` and `missing_dates` use `annual_observations` to cover all three modes. Use `mode_totals` for the three modes, as line coverage varies.

```sql
SELECT mode, division, division_code, ridership, ridership_status, lines_with_ridership
FROM ridership_summaries
WHERE fiscal_year = 2026
ORDER BY mode, division;

SELECT fiscal_year, division, ridership, ridership_status, partial_ridership,
       round(100 * fare_recovery_ratio, 1) AS recovery_percent
FROM division_totals
WHERE mode = 'light_rail' AND division_code = 'HBLR'
ORDER BY fiscal_year;

SELECT fiscal_year, ridership, ridership_status, partial_ridership,
       round(100 * fare_recovery_ratio, 1) AS recovery_percent
FROM annual
WHERE mode = 'bus' AND code = '001'
ORDER BY fiscal_year;

SELECT fiscal_year, missing_months, months_covered, missing_recovery
FROM missing_dates
WHERE mode = 'bus' AND code = '611'
ORDER BY fiscal_year;

SELECT code, fiscal_year, ridership, ridership_status, ridership_source
FROM line_series
WHERE mode = 'rail' AND code IN ('MNE-ALL', 'MOBO-ALL')
ORDER BY code, fiscal_year;

SELECT fiscal_year, metric, value, source, location, selected, note
FROM annual_reports
WHERE mode = 'rail' AND code = '11000'
ORDER BY fiscal_year, metric;

SELECT year, month, months, weekday, saturday, sunday, ridership, source, location
FROM periods
WHERE mode = 'light_rail' AND code = 'HBLR' AND fiscal_year = 2019 AND selected
ORDER BY year, month;
```

`missing_months` lists calendar months without trip coverage as YYYY-MM. A full-year reported figure counts as 12 months of coverage even when no monthly detail is available. A null list means the year is covered. Recovery gaps are annual.

## Rebuild and check

From the repository root, use Python 3.10 or newer with SQLite 3.31 or newer. The build reads the raw files and the fixed `data/derived/divisions.csv` lookup. It replaces `njtransit.sqlite` and `ridership_summaries.csv` after validation.

```sh
python3 -m venv /tmp/njtransit-venv
/tmp/njtransit-venv/bin/python -m pip install -r data/requirements.txt
/tmp/njtransit-venv/bin/python data/build.py
python3 data/test_database.py
```

The build checks the annual comparisons, published trip totals, and division lookup coverage. The tests check source overlaps, annual sums, partial dates, zero handling, division totals, and the summary export.
