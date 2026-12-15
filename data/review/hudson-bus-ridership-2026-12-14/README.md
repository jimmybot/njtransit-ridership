# Hudson County bus ridership review

For FY2021 and FY2022 the explorer uses 12 months of NJ Transit daily averages for each of six bus routes. These are estimates. For [FY2023](#fy2023-reported-counts) it uses published totals for 022 and 023 from NJ Transit's annual comparison. The original budget counts remain in `annual_reports` with `selected = 0` and an explanation in `note`. Fare recovery is unchanged.

| Route | FY2021 budget | FY2021 estimate | FY2022 budget | FY2022 estimate |
| --- | ---: | ---: | ---: | ---: |
| 002 | 43,347 | 507,865 | 1,290,570 | 514,496 |
| 010 | 70,966 | 882,950 | 26,282 | 1,040,515 |
| 022 | 31,920 | 412,042 | 7,620 | 374,174 |
| 023 | 797 | 15,629 | 23,729 | 9,067 |
| 088 | 53,117 | 724,615 | 1,581,452 | 677,969 |
| 119 | 63,895 | 886,046 | 33,400 | 1,325,934 |
| **Six routes** | **264,042** | **3,429,147** | **2,963,053** | **3,942,155** |

## Why these counts changed

[Appendix A of the FY2025 budget response, p. 32](../../raw/NJT_response_2025.pdf#page=32) prints all 12 budget figures. The [FY2023 response, pp. 15–16](../../raw/NJT_response_2023.pdf#page=15) repeats the FY2021 counts, and the [FY2026 response, p. 35](../../raw/NJT_response_2026.pdf#page=35) repeats the FY2022 counts. The build excludes projections.

- **FY2021.** The annual figures for 010, 022, and 119 differ from the July 2020 estimates by just 30, zero, and four trips, respectively. For 002 and 088, the annual figures are within 2.1% of July alone. The 797 trips on 023 fall below even its smallest monthly estimate of 883.
- **FY2022.** The annual counts for 010, 022, and 119 each fall below every monthly estimate for that route. For 002, 023, and 088, the annual counts run 2.3 to 2.6 times the estimates. The budget lists exactly the same 2,877.3% increase for all three.
- **Operator change.** NJ Transit [took over 10, 22, 23, and 119 from contract operators in June 2022](../../raw/hudson-bus-ridership-2026-12-14/operations-committee-2023-02-28.pdf#page=47). The sources do not establish the cause of the discrepancies or which operators and dates the budget counts include.

## How to reproduce the estimates

The [OPRA private-carrier workbook](../../raw/Bus-by-month-private-carrier-2018-2022.xlsx) supplies weekday, Saturday, and Sunday averages. Rows 3–8 on the `Bus by Month` sheets for 2020, 2021, and 2022 correspond to the six routes in table order. FY2021 covers July 2020 through June 2021. FY2022 covers July 2021 through June 2022.

1. [Weight each average](../../other_history.py) by the number of those days in the calendar month, add the three products, and round the month to a whole trip. A recorded weekend zero counts as zero. A blank average makes the month incomplete.
2. [Exclude the conflicting budget observations](../../build.py) for these routes and years. Require 12 distinct, positive monthly estimates from the workbook for each replacement. Sum the rounded months once. Do not add the published annual figure or any overlapping PDF estimates.
3. Run the [offline build and checks](../../derived/README.md#rebuild-and-check). The build runs [months.sql](months.sql) to export [all 144 route-months](months.csv), including the original workbook cells and the PDF pages for overlapping observations.

The [2020](../../raw/Average%20by%20Month%202020.pdf) and [2021](../../raw/Average%20by%20Month%202021.pdf) monthly PDFs overlap in 32 cases. Of those, 29 agree within 10 trips. For the other three the workbook is higher by 42 trips on 002 and 105 on 022 in October 2021 and by 26 on 023 in November 2021.

For FY2019 and FY2020 the same calculation comes within 4.6% of all 12 annual counts and within 1.8% for 010 and 119. Those years retain the published counts. Rounding and differences between calendar days and holiday service can affect these estimates.

## Effect on totals

The [fixed division assignments](../../derived/divisions.md) put 002 in Central and the other five routes in Northern. The [summary series](../../derived/ridership_summaries.csv) count each route once. Southern already includes separate Route 463 estimates and is unchanged.

| All bus trips | FY2021 | FY2022 |
| --- | ---: | ---: |
| Before the review | 71,551,072 | 101,676,073 |
| With the six estimates | 74,716,177 | 102,655,175 |
| Change | +3,165,105 | +979,102 |
| [NJ Transit annual report, Table A-3a, PDF p. 83](../../raw/hudson-bus-ridership-2026-12-14/annual-report-2022.pdf#page=83) | 77.1 million | 102.6 million |

The revised sum comes close to the rounded FY2022 benchmark. The FY2021 sum still falls about 2.4 million short. We have no basis to distribute that gap across routes. A records request should ask for monthly passenger trips by route and operator from July 2020 through June 2022, including NJ Transit and contractor counts across the June 2022 handover, and a reconciliation to the budget tables.

## FY2023 reported counts

The [FY2023–24 comparison, p. 1](../../raw/rail-lightrail-bus-ridership-fare-recovery-ratio-FY23-FY24.pdf#page=1) reports 537,424 trips on 022 and 16,369 on 023. The [budget, p. 33](../../raw/NJT_response_2027.pdf#page=33) gives 6,589 and 20,518. Both budget counts reflect the same 13.5% decline from disputed FY2022 values as 002 and 088.

The workbook covers only July–November 2022 in FY2023 (`Bus by Month 2022`, rows 5 and 6, columns AE–BB). Those months total 221,444 trips on 022 and 7,338 on 023. Every month on 022 exceeds the budget's full-year count. For 023, the five months account for 44.8% of the comparison count and 35.8% of the budget count. The evidence for 023 is less conclusive.

Use the comparison's FY2023 passenger trips column for both routes. The changes printed beside those figures reconcile with the report's FY2024 counts. For 022, 537,424 − 41,790 = 495,634. For 023, 16,369 + 1,512 = 17,881. The database marks both FY2023 counts as `reported`. Neither uses an extrapolation. The net increase of 526,686 trips brings Northern to 62,373,252 and all bus routes to 123,673,854. Other FY2023 counts and all later years retain their prior sources.
