# NJ Transit ridership and fare recovery

Open `njtransit.sqlite` with SQLite. The data cover FY2018 through FY2026, including years with no records. **FY2026 means July 1, 2025 through June 30, 2026.** Ridership counts passenger trips. Fare recovery is stored as a fraction, so 0.204 means 20.4%.

The `annual` table holds individual bus routes and commuter rail lines. Each [light rail system](divisions.md#light-rail-divisions) appears in `division_totals` because the reports cover the whole system. For example, Hudson-Bergen Light Rail has no separate ridership figure for 8th Street–Hoboken.

Use `annual_observations` to query all three modes together. It has one row per mode, code, and fiscal year. The `level` column is `line` for bus and commuter rail and `division` for light rail. The view contains 2,318 reported annual trip counts, 14 annual estimates, and 2,024 published recovery ratios. Another 32 rows have only partial trip estimates. The database keeps the partial amounts in `partial_ridership` and leaves `ridership` null.

For the full series shown in the explorer, use `line_series` for bus and commuter rail and `division_totals` for light rail. The [two combined rail series](#combined-rail-series) overlap their individual lines. **Use `annual` for additive line counts** or read the mode and division totals directly.

## Ridership summaries

The [summary CSV](ridership_summaries.csv) and SQLite view `ridership_summaries` give 12 series for FY2018–26. A blank `division` in the CSV (SQL `NULL`) selects the whole mode. The totals stay separate from individual lines in `annual`.

| Mode | Whole mode (`mode_totals`) | Groups in `division_totals` |
| --- | --- | --- |
| `bus` | All bus routes | Northern, Central, and Southern |
| `rail` | All rail lines | Hoboken, Newark, and Atlantic City |
| `light_rail` | All light rail | Hudson-Bergen Light Rail, Newark Light Rail, and Southern Light Rail (River LINE) |

The [FY2026 ridership shares](divisions.md#fy2026-ridership-shares) show each division’s percentage of trips on its mode. Atlantic City counts as its own rail division.

**Bus and commuter rail** use the [fixed line assignments](divisions.md) for every year. The build loads [divisions.csv](divisions.csv) into `line_divisions`, keyed by `mode` and `code` as text. Greenville belongs to Northern throughout. Shared routes contribute once. Four unassigned bus codes have no usable trip counts.

Bus and commuter rail division totals sum available annual line counts and estimates. `lines_with_ridership` counts contributing lines. All three bus divisions and the all-bus totals carry the `estimated` label for FY2021 and FY2022. The [six-route review](#hudson-county-bus-counts) affects Central and Northern, and [Route 463](#zero-bus-trip-counts) affects Southern. The commuter rail [source and line breakdown](#rail-and-light-rail) change in FY2023.

**Light rail** uses the system figures directly. The `division_code` field identifies `HBLR`, `NLR`, and `RIVER`. Each system retains reported trips and fare recovery ratios for all nine years. The `division_totals` table records the sources in `ridership_source` and `recovery_source`. The `lines_with_ridership` field is blank for light rail divisions and whole modes.

For all three modes, the divisions sum to the mode total in every year. Avoid adding a whole mode to its divisions or a division to its member lines. Bus and commuter rail division recovery ratios cannot be calculated from line percentages alone.

**FY2026 has narrower bus coverage.** The FY2025 total includes 259 routes and FY2026 includes 225. Only 223 have counts in both years. The 36 routes missing from FY2026 accounted for 3,120,961 trips in FY2025. Routes 012 and 016 first contribute in FY2026. Changes in the totals therefore reflect both ridership and coverage. The FY2026 projection in the FY2027 budget response is excluded.

## Coverage and gaps

The table counts bus routes, commuter rail lines, and light rail divisions with a full-year value in `annual_observations`. Mode totals are separate. A blank in the source, a missing year, or an unlisted route does not establish whether a service operated.

| Fiscal year | Bus routes with trips | Rail lines or groups with trips | Light rail divisions with trips | Bus ratios | Rail ratios | Light rail ratios |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 2018 | 244 | 8 | 3 | 200 | 8 | 3 |
| 2019 | 244 | 8 | 3 | 199 | 8 | 3 |
| 2020 | 246 | 8 | 3 | 201 | 8 | 3 |
| 2021 | 244 | 8 | 3 | 210 | 8 | 3 |
| 2022 | 249 | 8 | 3 | 210 | 8 | 3 |
| 2023 | 250 | 11 | 3 | 213 | 8 | 3 |
| 2024 | 260 | 11 | 3 | 226 | 13 | 3 |
| 2025 | 259 | 11 | 3 | 227 | 13 | 3 |
| 2026 | 225 | 11 | 3 | 226 | 11 | 3 |

- **FY2018** has 260,567,430 trips across the three modes, matching [the FY2022 response, p. 23](../raw/NJT_response_2022.pdf#page=23). The older monthly and quarterly records cover January–June only. They remain in `periods`.
- **Route 463** has [48,433 trips for FY2019 and 38,522 for FY2020](../raw/NJT_response_2022.pdf#page=22). Those counts replace estimates of 48,387 and 37,930. FY2021 and FY2022 use estimates.
- **FY2023 onward** uses eleven commuter rail lines. Port Jervis first appears separately in FY2023.
- **FY2023** has 17 buses with dashes in the FY2023–24 comparison. The budget responses supply six positive Monmouth County counts. The other eleven remain gaps.
- **FY2024–25** has 13 rail ratios covering eleven detailed lines and two combined groups. The combined ratios come directly from NJ Transit. Their FY2026 projections are excluded.
- **Bus routes** include 266 with an annual figure, 12 with only partial estimates, and 55 with no usable trip counts. SQLite retains all 333 bus codes for source and division lookups. The explorer lists the 266 routes with annual figures.

## Annual counts from budget responses

The [parser](../annual_reports.py) reads Appendix A of each saved response. It uses fixed column positions for the three completed years of passenger trips and recovery ratios, skipping change percentages and projections. The first page in each range lists eight commuter rail groups and three light rail systems. Bus counts include rows marked `Bus ( c )` for contract service.

| NJ Transit budget response | Local copy | Actual years | Bus routes |
| --- | --- | --- | ---: |
| [FY2022](https://pub.njleg.gov/publications/budget/governors-budget/2022/NJT_response_2022.pdf#page=19) | [pp. 19–23](../raw/NJT_response_2022.pdf#page=19) | FY2018–20 | 258 |
| [FY2023](https://pub.njleg.gov/publications/budget/governors-budget/2023/NJT_response_2023.pdf#page=15) | [pp. 15–18](../raw/NJT_response_2023.pdf#page=15) | FY2019–21 | 251 |
| [FY2025](https://pub.njleg.gov/publications/budget/governors-budget/2025/NJT_response_2025.pdf#page=32) | [pp. 32–34](../raw/NJT_response_2025.pdf#page=32) | FY2021–23 | 263 |
| [FY2026](https://pub.njleg.state.nj.us/publications/budget/governors-budget/2026/njt_response_2026.pdf#page=35) | [pp. 35–37](../raw/NJT_response_2026.pdf#page=35) | FY2022–24 | 263 |
| [FY2027](https://pub.njleg.state.nj.us/publications/budget/governors-budget/2027/njt_response_2027.pdf#page=33) | [pp. 33–34](../raw/NJT_response_2027.pdf#page=33) | FY2023–25 | 263 |

### Fare recovery

**Whole modes.** The explorer shows `board_ratio_excluding_overhead` for FY2018–25 and `estimated_board_ratio` for FY2026 in `ridership_summaries`. For each mode, the estimate adds the FY2025 percentage-point gap (board minus OPRA) to the FY2026 OPRA ratio. The [methodology](../review/mode-fare-recovery/README.md#fy2026-estimates) explains the assumption and rounding. Estimates never replace published values in `mode_totals`. Its `fare_recovery_ratio` column retains the June OPRA ratios through FY2026, starting in FY2024 for bus and light rail and FY2025 for commuter rail.

Use the [comparison CSV](../review/mode-fare-recovery/comparison.csv) or SQLite view `mode_fare_recovery` for the two published ratios, source files, board page numbers, differences relative to OPRA, estimates, and estimate base years. Only years with both published values contribute to the five comparisons. The June reports do not specify how they treat overhead.

**Lines and light rail divisions.** The [comparison CSV](fare_recovery_comparison.csv) and SQLite view `fare_recovery_comparison` show one row per service and year with a numeric budget ratio. Read the ratios as fractions. The source files and page numbers appear beside the value used in the explorer.

1. Keep numeric ratios from the June reports and the FY2023–24 comparison, including explicit zeros. When a ratio is missing, use the latest budget response with a numeric actual for that service and year. Numeric budget ratios agree across the five responses.
2. Treat an empty cell, a dash, or `(contracted)` as unavailable. A published 0.0% is valid. For example, Route 353 has dashes for FY2021 in the FY2023 response and 0.0% in the FY2025 response. Route 810 has ridership but no published ratio. Some published figures for routes 319 and 355 exceed 100%.
3. Select ratios independently of trip counts. [Question 29A](../raw/NJT_response_2022.pdf#page=16) asks for farebox recovery. The FY2022 appendix calls this column “Revenue Recovery Ratio.” Its overlapping numeric values agree with the later farebox columns. Never add or average individual ratios to obtain a group, division, or mode ratio.

Of 1,768 distinct budget ratios, **1,303 filled gaps** (1,233 bus, 52 commuter rail, and 18 light rail). Another 458 matched the detailed reports. The seven conflicts are all commuter rail figures. In FY2024 they affect Northeast Corridor, Coast Line, Raritan Valley, Main / Bergen County, Pascack Valley, and Atlantic City. In FY2025 only Main / Bergen County differs. For example, FY2024 Northeast Corridor retains [56.9%](../raw/rail-lightrail-bus-ridership-fare-recovery-ratio-FY23-FY24.pdf#page=1) alongside the alternative [47.3%](../raw/NJT_response_2027.pdf#page=33) in the comparison CSV. All versions, including unavailable cells, remain in `annual_reports`.

### Rail and light rail

The five appendices contain 120 commuter rail and 45 light rail counts. After removing repeated years, there are 64 commuter rail and 24 light rail counts for FY2018–25. The appendices agree wherever they overlap. The database keeps every source row in `annual_reports`.

**Commuter rail** uses all eight appendix rows in FY2018–22. [The FY2023 response, p. 15](../raw/NJT_response_2023.pdf#page=15) combines Morristown with Gladstone (`MNE-ALL`) and both Montclair-Boonton destinations (`MOBO-ALL`). Both combined groups belong to Hoboken. Port Jervis has no separate count. The build leaves the individual lines blank for those years and does not allocate trips between them.

Starting in FY2023, the explorer uses all eleven lines from the [detailed comparison](../raw/rail-lightrail-bus-ridership-fare-recovery-ratio-FY23-FY24.pdf) and June reports. The detailed reports list Port Jervis separately and split both combined groups. Even individual lines such as the Northeast Corridor differ between sources. The build selects one entire breakdown per year to avoid double counting. All appendix rail rows in FY2023–25 have `selected = 0`, including the six combined group-years with no direct counterpart. Take care when comparing FY2022 with FY2023 because the change reflects a switch in sources as well as changes in trips.

| Fiscal year | Sum of eight appendix groups | Sum of eleven detailed lines used in explorer |
| --- | ---: | ---: |
| 2023 | 48,369,212 | 53,774,539 |
| 2024 | 54,260,452 | 60,413,306 |
| 2025 | 54,516,908 | 60,736,652 |

**Light rail** uses the three published annual system counts in FY2018–22. For example, Hudson-Bergen had 15,921,335 reported trips in FY2019. The earlier quarterly estimate of 16,203,950 can still be reconstructed from `periods`. All nine overlapping system counts in FY2023–25 match the detailed reports exactly. The build retains the detailed sources in those years.

#### Combined rail series

The [SQLite views](../schema.sql) extend both combined groups through FY2026. The explorer and CSV use the published totals (`reported`) for FY2018–22. For FY2023–26, `line_series` adds the selected annual counts for the two members in `rail_group_members` and marks the result `sum`. The eight sums supplement the graphs only. The underlying `annual` table, coverage counts, and division and mode totals still use one breakdown per year.

| Combined series | First member | Second member | FY2026 trips |
| --- | --- | --- | ---: |
| `MOBO-ALL` | Montclair-Boonton to Hoboken (`16510/16530`) | Montclair-Boonton to New York (`16550`) | 4,357,919 |
| `MNE-ALL` | Morristown (`16500`) | Gladstone (`16520`) | 11,929,425 |

A sum requires both counts for the same year. A missing count leaves a gap, and a reported zero is valid. Both groups use their own published recovery ratios for FY2018–25. Their FY2026 ratios remain blank. The detailed counts can differ from the older budget tables even after regrouping. For example, the FY2023 Montclair-Boonton sum is 1,229,255 + 2,347,342 = 3,576,597 trips. The FY2027 budget response lists 2,691,269 for the same year. The graph follows the same detailed reports as the Hoboken total from FY2023 onward.

**For a future records request**, ask for annual passenger trips and fare recovery by line for FY2018–22, using the [FY2023–24 comparison](../raw/rail-lightrail-bus-ridership-fare-recovery-ratio-FY23-FY24.pdf) definitions. Request the four services above separately, plus Port Jervis (`17800`). Also request FY2023 individual ratios for these five lines and FY2026 combined ratios for both groups. A complete eleven-line report for each year would also let us reconcile the totals and compare all lines on the same basis.

### Annual bus counts

The five appendices agree wherever they overlap. Their 3,894 bus observations cover 2,092 distinct route-years, including 1,993 with positive counts. The build uses 1,979 of these positive counts, preferring the latest appendix because the tables cover both direct and contracted service. The [Hudson County review](#hudson-county-bus-counts) explains the 14 exceptions. All versions remain in `annual_reports`. The original comparison and June reports give different numeric counts for 17 entries.

| Fiscal year | Bus codes with conflicting counts |
| --- | --- |
| 2023 | 022, 023 |
| 2024 | 002, 022, 088, 830, 831, 832, 834, 836, 837, 838, 986 |
| 2025 | 002, 088, 353, 986 |

For example, the FY2027 response reports 582,200 trips on 002 for FY2025, while the June comparison lists 505,471. Only the first value enters the totals.

**Route 082 in FY2020** had 43,135 estimated trips across 11 months. April 2020 has blank daily averages. [The FY2023 response, p. 15](../raw/NJT_response_2023.pdf#page=15) reports 43,918 trips for the year. The difference cannot be assigned to April because the other months were estimates. The appendices resolve 14 of the 16 bus records with 11 usable months. Routes 007 and 878 in FY2022 both lack July 2021. Their 19,028 and 1,197 trips remain partial estimates.

### Hudson County bus counts

For FY2021 and FY2022 the [six-route review](../review/hudson-bus-ridership-2026-12-14/README.md) found substantial discrepancies between the budget figures and [monthly records](../review/hudson-bus-ridership-2026-12-14/months.csv) for 002, 010, 022, 023, 088, and 119. The build excludes those budget counts and requires 12 positive monthly estimates from the [private-carrier workbook](../raw/Bus-by-month-private-carrier-2018-2022.xlsx) for each replacement. The resulting annual sums have status `estimated`. Original figures, sources, and exclusion reasons remain in `annual_reports`.

For FY2023 the [annual comparison, p. 1](../raw/rail-lightrail-bus-ridership-fare-recovery-ratio-FY23-FY24.pdf#page=1) supplies 537,424 trips for 022 and 16,369 for 023. Both have status `reported`. The [five available months](../review/hudson-bus-ridership-2026-12-14/README.md#fy2023-reported-counts) serve as a cross-check only.

### Zero bus trip counts

An annual zero alone cannot establish whether a bus ran or how many passengers it carried. For example, [Appendix A, p. 32](../raw/NJT_response_2025.pdf#page=32) prints zeros for 008 and 009 in FY2021–23. The [A&C stabilization plan](../raw/bus-zero-references-2026-12-14/ac-and-one-2023-09-29.html.gz) identifies them as new NJ Transit routes replacing A&C 33 and 31 on October 28, 2023. Likewise, the [June comparison, p. 1](../raw/FY26%20%20FY25%20RIDERSHIP%20-%20BUS.pdf#page=1) gives 012 zero trips in FY2025. The [Bayonne announcement](../raw/bus-zero-references-2026-12-14/bayonne-2025-11-17.html.gz) dates the start of Route 12 to December 1, 2025. We leave earlier years blank and do not assign predecessor trips to these codes.

The [build](../build.py) excludes zero bus route counts before ranking annual sources. It preserves each zero in `annual_reports` with `selected=0` and a note. If no positive count remains, the build checks the selected monthly records. It keeps individual zero months within a positive subtotal, but treats an entirely zero subtotal as missing. Original periods remain available in `periods`. This rule applies only to bus route ridership. Fare recovery is selected independently.

The previous selection included 101 annual zeros across 33 bus routes. The budget responses supplied 99 and the June FY2026 report supplied two. Three now have annual replacements. The other 98 remain gaps in the annual series, including five with positive partial estimates. Separately, 76 zero-only partial subtotals are now missing.

- **353, FY2025.** The [FY2027 appendix, p. 34](../raw/NJT_response_2027.pdf#page=34) prints zero. Both June reports show one trip ([FY2025, p. 4](../raw/FY25%20%26%20FY24%20RIDERSHIP%20-%20BUS.pdf#page=4), [FY2026, p. 5](../raw/FY26%20%20FY25%20RIDERSHIP%20-%20BUS.pdf#page=5)). The build uses the later report once.
- **463, FY2021 and FY2022.** [Appendix A, p. 33](../raw/NJT_response_2025.pdf#page=33) prints two zeros. All 24 months have positive daily-average estimates in the [2020](../raw/Average%20by%20Month%202020.pdf#page=13), [2021](../raw/Average%20by%20Month%202021.pdf#page=5), and [2022](../raw/Average%20by%20Month%202022.pdf#page=5) monthly reports. The fiscal-year sums are 18,253 and 24,998 estimated trips. See `periods.location` for each month's pages.
- **084, FY2023–24.** NJ Transit [lists 084 under O.N.E. Bus](../raw/route-references-2026-12-14/private-carriers.html.gz) in the Hudson County table. The [084 route history](../raw/route-references-2026-12-14/routes-1-99.html.gz) places both years under contract. [July–October 2022, pp. 9 and 16](../raw/Average%20by%20Month%202022.pdf#page=9) support a partial FY2023 estimate of 417,486 trips. Neither year has a usable annual count.

## How figures were combined

All 24 PDFs and the workbook at the top level of [the source archive](../raw/README.md) feed the database. The [source inventory](../raw/sources.csv) records their origins and checksums. The subdirectories hold source files for separate lookups and reviews. Source filenames, page numbers or workbook ranges, and original service labels where available are in `annual_reports` and `periods`. Both tables preserve overlapping sources. The `selected` flag identifies which records feed the derived series. The combined rail groups have no selected ridership record in years with detailed reports. Their published recovery ratios remain eligible.

1. Use the [budget response rules](#annual-counts-from-budget-responses) for published trips. Apply the [Hudson County exclusions](#hudson-county-bus-counts), then prefer budget responses for buses and detailed reports for rail and light rail. Prefer the latest source within each set. Treat blanks, annual comparison dashes, and [zero bus trip counts](#zero-bus-trip-counts) as unavailable. For [fare recovery](#fare-recovery), use detailed reports first for every mode.
2. For earlier periods multiply the average weekday, Saturday, and Sunday trips by their respective calendar day counts, including leap days. Round the combined month or quarter to a whole trip, then sum the periods. Rounded inputs, holidays, changing schedules, and service suspensions can affect these estimates. Only 12 covered months qualify as an annual estimate. There is no extrapolation or interpolation.
3. In monthly bus PDFs a dash is treated as accounting-format zero. A blank daily average makes the month incomplete. The parser reunites columns split across PDF pages and counts identical repeated rows once. For routes 002, 010, 022, 023, 088, and 119, prefer the private carrier workbook when both sources supply a complete month. It generally has more precise averages. The records can differ, so the two counts are never added.
4. Use three-digit bus codes across reports. Descriptions are often cut short in the source and the explorer expands selected names for readability. Rail services use the detailed report codes where the service matches and two separate codes for earlier combined groups. River LINE and Southern Light Rail share the code RIVER.
5. Sum selected route counts for FY2018–25 bus totals to include contract services once. Keep the original quarterly bus series in `periods` and the narrower June totals in `annual_reports`. Use the June report for FY2026. The FY2018–23 light rail totals combine the three systems. FY2018–24 commuter rail totals sum the selected groups or lines. Later totals come from the June reports. Never infer mode recovery from line percentages.

## Bus route names

The picker displays the full name used in tooltips and wraps it to fit. For example, 009 appears as **Montgomery Street – West Side Avenue**. Search also accepts the short label **Montgomery St – West Side Ave** and the original report description `MONTGOMERY ST -`. SQLite and the explorer’s CSV export retain the report description.

The [December 13, 2026 All Schedules review](../review/bus-names-2026-12-13/README.md) updated 29 short labels across all fiscal years. For 19 of them, it also updated the explorer’s full name and the `name` column in [divisions.csv](divisions.csv). The other 10 already had the correct full name. The reviewed short labels remain available for search and as fallbacks for routes without a separate full name.

### Reproduce the update

From the repository root, run the [update script](../apply_bus_names.py) with Python 3.10 or newer. It uses the standard library and the saved files, so it works offline. Run the second command alone for a read-only check.

```sh
python3 data/apply_bus_names.py
python3 data/apply_bus_names.py --check
```

The first command can run on the pre-review files or on an already updated checkout. It skips unchanged files. The check exits nonzero if any edits are pending or the source checks fail. A conflicting value in a reviewed field stops the update before any writes. To refresh a production preview, run `bun run build` from `explorer/`. The database build reads only the route keys and division assignments from the lookup, so these label edits require no SQLite rebuild.

### Source and matching rules

1. Verify the SHA-256 of the decompressed [All Schedules snapshot](../raw/bus-names-2026-12-13/all-schedules.html.gz) against `metadata.source_sha256` in the [approved changes](../review/bus-names-2026-12-13/proposed-changes.json). The dated review preserves the original preview wording, pre-update file hashes, reasons, and before and after values.
2. Read `__NUXT_DATA__` from the saved [NJ Transit page](https://www.njtransit.com/all-schedules-to). Resolve the `busRoutes` array and each route’s `id` and `name` by array index. Compare all 280 entries with [the saved extract](../review/bus-names-2026-12-13/bus-routes.json), keeping both entries for 313 and 315. Check the separately captured [timetable headings](../raw/bus-names-2026-12-13/timetable-titles.json) against the numeric `busSchedules` IDs, including repeats. Exclude “go 25” and “go 28” from numeric matching.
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

From the repository root, use Python 3.10 or newer with SQLite 3.31 or newer. The build reads the raw files, the fixed `data/derived/divisions.csv` lookup, and the [board transcription](../review/mode-fare-recovery/board_actuals.csv). After validation it replaces `njtransit.sqlite`, `ridership_summaries.csv`, `fare_recovery_comparison.csv`, the [mode comparison](../review/mode-fare-recovery/comparison.csv), and the [six-route monthly review](../review/hudson-bus-ridership-2026-12-14/months.csv).

```sh
python3 -m venv /tmp/njtransit-venv
/tmp/njtransit-venv/bin/python -m pip install -r data/requirements.txt
/tmp/njtransit-venv/bin/python data/build.py
python3 data/test_database.py
```

The build checks the annual comparisons, published trip totals, and division lookup coverage. The tests check source overlaps, annual sums, partial dates, zero handling, division totals, and the summary export.
