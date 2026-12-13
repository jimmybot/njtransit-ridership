# NJ Transit ridership and fare recovery

Open `njtransit.sqlite` with SQLite. The data cover FY2018 through FY2026, including years with no records. **FY2026 means July 1, 2025 through June 30, 2026.** Ridership counts passenger trips. Fare recovery is stored as a fraction, so 0.204 means 20.4%.

The `annual` table holds individual bus routes and commuter rail lines. Each [light rail system](divisions.md#light-rail-divisions) appears in `division_totals` because the reports cover the whole system. For example, Hudson-Bergen Light Rail has no separate ridership figure for 8th Street–Hoboken.

Use `annual_observations` to query all three modes together. It has one row per mode, code, and fiscal year. The `level` column is `line` for bus and commuter rail and `division` for light rail. The view contains 1,728 full-year trip counts (939 reported and 789 estimated) and 721 annual recovery ratios. Another 561 rows have only partial trip estimates. The database keeps the partial amounts in `partial_ridership` and leaves `ridership` null.

## Ridership summaries

The [summary CSV](ridership_summaries.csv) and SQLite view `ridership_summaries` give 12 series for FY2018–26. A blank `division` in the CSV (SQL `NULL`) selects the whole mode. The totals stay separate from individual lines in `annual`.

| Mode | Whole mode (`mode_totals`) | Groups in `division_totals` |
| --- | --- | --- |
| `bus` | All bus routes | Northern, Central, and Southern |
| `rail` | All rail lines | Hoboken, Newark, and Atlantic City |
| `light_rail` | All light rail | Hudson-Bergen Light Rail, Newark Light Rail, and Southern Light Rail (River LINE) |

The [FY2026 ridership shares](divisions.md#fy2026-ridership-shares) show each division’s percentage of trips on its mode. Atlantic City counts as its own rail division.

**Bus and commuter rail** use the [fixed line assignments](divisions.md) for every year. The build loads [divisions.csv](divisions.csv) into `line_divisions`, keyed by `mode` and `code` as text. Greenville belongs to Northern throughout. Shared routes contribute once. Four unassigned bus codes have only blanks or partial zeros.

Bus and commuter rail division totals add available full-year line counts. `lines_with_ridership` counts those lines, including explicitly reported zeros. A division has status `sum` for reported line counts or `estimated` for estimates. FY2018 bus division subtotals include available January–June trips in `partial_ridership`. A covered month has data for at least one route. Commuter rail has no division values before FY2023.

**Light rail** uses the system figures directly. The `division_code` field identifies `HBLR`, `NLR`, and `RIVER`. Each system retains its FY2018 partial estimate, FY2019–22 estimates, FY2023–26 reported trips, and FY2024–26 reported fare recovery ratios. The `division_totals` table records the sources in `ridership_source` and `recovery_source`. The `lines_with_ridership` field is blank for light rail divisions and whole modes.

The divisions add up to their whole modes from FY2023 onward. Earlier bus totals use a separate quarterly series with different coverage, so summing the available routes can give a different result. Avoid adding a whole mode to its divisions or adding a division to its member lines. The reports supply fare recovery for light rail systems and some whole modes. Bus and commuter rail division ratios cannot be calculated from line percentages alone.

## Coverage and gaps

The table counts bus routes, commuter rail lines, and light rail divisions with a full-year value in `annual_observations`. Mode totals are separate. A blank in the source, a missing year, or an unlisted route does not establish whether a service operated.

| Fiscal year | Bus routes with trips | Rail lines with trips | Light rail divisions with trips | Recovery ratios across all modes | Trip basis |
| --- | ---: | ---: | ---: | ---: | --- |
| 2018 | 0 | 0 | 0 | 0 | Partial only |
| 2019 | 197 | 0 | 3 | 0 | Estimated |
| 2020 | 189 | 0 | 3 | 0 | Estimated |
| 2021 | 194 | 0 | 3 | 0 | Estimated |
| 2022 | 197 | 0 | 3 | 0 | Estimated |
| 2023 | 204 | 11 | 3 | 0 | Reported |
| 2024 | 226 | 11 | 3 | 240 | Reported |
| 2025 | 227 | 11 | 3 | 241 | Reported |
| 2026 | 226 | 11 | 3 | 240 | Reported |

- **FY2018** lacks July–December 2017. Bus and light rail observations start in January 2018. Private carrier figures are zero or unusually low through April 2018.
- **FY2019–22** has monthly bus and quarterly light rail averages. Bus route coverage varies by month, especially around 2020–21. Route 611, for example, lacks a weekday value for August 2021. Its FY2022 subtotal covers 11 months.
- **Commuter rail** starts in FY2023. No mode has fare recovery figures before FY2024.
- **FY2023** has an annual trip comparison for all three modes. The earlier quarterly series ends in September 2022, the monthly bus PDFs in October 2022, and the private carrier sheets in November 2022. Annual figures supersede these overlapping periods. The FY2023 comparison shows dashes for bus routes 008, 009, 014, 024, 031, 044, 101, 102, 105, 109, 830, 831, 832, 834, 836, 837, and 838. Their annual trips remain null.
- **FY2024–26** carries a ratio for each bus route, commuter rail line, and light rail division with reported trips. Of 227 routes with any annual figures, 012 is absent in FY2024 and 308 in FY2026. The FY2024 blank for 353 is resolved by the explicit zero in the next report. Routes 319 and 355 have some ratios over 100%, as published.
- **Historical-only bus IDs** include 95 with partial estimates and seven with no usable day averages (216, 348, 660, 666, 667, 689, and 970). SQLite retains all 329 bus codes. The explorer shows the 227 routes with at least one full year of reported or estimated ridership.

## How figures were combined

All 19 PDFs and the workbook in `data/raw` are included. Source filenames, page numbers or workbook ranges, and original service labels where available are in `annual_reports` and `periods`. Both tables preserve overlapping sources. The `selected` flag picks one record within each metric and fiscal year or historical period.

1. Use the published passenger trips and recovery ratios from the FY2023–24 comparison and the June reports. Each June fiscal year-to-date column covers a full year. Prefer a numeric entry, then the newest report. Overlapping numeric annual figures agree. Keep explicit zeros. Treat blanks and annual comparison dashes as unavailable.
2. For earlier periods multiply the average weekday, Saturday, and Sunday trips by their respective calendar day counts, including leap days. Round the combined month or quarter to a whole trip, then sum the periods. Rounded inputs, holidays, changing schedules, and service suspensions can affect these estimates. Only 12 covered months qualify as an annual estimate. There is no extrapolation or interpolation.
3. In monthly bus PDFs a dash is treated as accounting-format zero. A blank daily average makes the month incomplete. The parser reunites columns split across PDF pages and counts identical repeated rows once. For routes 002, 010, 022, 023, 088, and 119, prefer the private carrier workbook when both sources supply a complete month. It generally has more precise averages. The records can differ, so the two counts are never added.
4. Use three-digit bus codes across reports. Descriptions are often cut short in the source and the explorer expands selected names for readability. Rail services use the later report codes, keeping the two Montclair-Boonton destinations separate. River LINE and Southern Light Rail share the code RIVER.
5. Use published mode totals where supplied. The workbook provides separate quarterly estimates for the entire bus mode. The FY2018–22 light rail totals combine its three systems. The FY2023 totals and FY2024 commuter rail trips are sums of available reported annual figures, flagged as `sum`. They may omit unlisted service. No mode recovery ratio is inferred from line or division percentages. FY2024 commuter rail has line ratios but no published overall ratio.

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

Run these against `data/derived/njtransit.sqlite`. The `lines` view lists bus and commuter rail codes with their first and last full years. Both `coverage` and `missing_dates` use `annual_observations` to cover all three modes. Use `mode_totals` for the three modes, as line coverage varies.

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
