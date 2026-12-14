# Mode-wide fare recovery, FY2018–26

The explorer shows NJ Transit’s annual board figures for bus, commuter rail, and light rail through FY2025 and estimates for FY2026. **Footnote 2 excludes overhead from the board’s mode calculations.** The June fiscal year-to-date reports obtained through OPRA do not specify how they treat overhead. The [comparison CSV](comparison.csv) and SQLite view `mode_fare_recovery` keep the two published series and the estimates separate across all 27 mode-years.

## FY2026 estimates

For each mode, subtract the OPRA ratio from the board ratio in the latest earlier year with both figures. That year is FY2025 for all three modes. Add the resulting percentage-point gap to the FY2026 OPRA ratio. The database stores ratios as fractions rounded to three decimal places, matching the reports’ precision of one decimal place in percent.

| Mode | FY2026 OPRA | FY2025 board minus OPRA | FY2026 estimated recovery excluding overhead |
| --- | ---: | ---: | ---: |
| Bus | 28.1% | +7.3 pp | 35.4% |
| Rail | 36.0% | +3.2 pp | 39.2% |
| Light rail | 10.4% | +1.4 pp | 11.8% |

This assumes the gap in percentage points held steady for one year. It applies only to FY2026 mode totals. The view records `estimated_board_ratio` and `estimate_base_year` separately. FY2026 board actuals, board citations, and observed differences remain blank. Adding a published board ratio to the transcription and rebuilding automatically replaces the estimate for that mode.

## Differences by mode

The board figures are higher in all five overlapping observations. The relative difference is similar across two years for bus. It varies for light rail, and rail has only one paired year. These observations do not establish a constant adjustment or show how much of the gap comes from overhead.

| Mode | Fiscal year | Board | OPRA | Board minus OPRA | Relative to OPRA |
| --- | ---: | ---: | ---: | ---: | ---: |
| Bus | 2024 | 34.6% | 28.0% | +6.6 pp | +23.57% |
| Bus | 2025 | 38.8% | 31.5% | +7.3 pp | +23.17% |
| Rail | 2025 | 41.5% | 38.3% | +3.2 pp | +8.36% |
| Light rail | 2024 | 10.6% | 10.1% | +0.5 pp | +4.95% |
| Light rail | 2025 | 11.9% | 10.5% | +1.4 pp | +13.33% |

The June reports have no mode totals for FY2018–23 or for rail in FY2024. As of December 14, 2026, the latest verified annual board table ends at FY2025. The [December committee packet, PDF pp. 10–11](../../raw/route-references-2026-12-14/committee-2026-12-02.pdf#page=11) plots individual months and gives no overhead definition. Its June point cannot establish annual recovery.

## Board actuals excluding overhead

| Fiscal year | Bus | Commuter rail | Light rail | Source PDF and page |
| --- | ---: | ---: | ---: | --- |
| 2018 | 54.7% | 69.1% | 24.1% | [March 2021, p. 110](../../raw/board-fare-recovery/2021_3_10_OpenSess.pdf#page=110) |
| 2019 | 50.5% | 67.1% | 23.9% | [March 2022, p. 116](../../raw/board-fare-recovery/2022_3_14_OpenSess.pdf#page=116) |
| 2020 | 39.4% | 48.6% | 18.1% | [April 2023, p. 102](../../raw/board-fare-recovery/NJT_04-19-2023_FINAL_BOARD_MEETING_AGENDA.pdf#page=102) |
| 2021 | 20.5% | 13.7% | 8.5% | [April 2023, p. 102](../../raw/board-fare-recovery/NJT_04-19-2023_FINAL_BOARD_MEETING_AGENDA.pdf#page=102) |
| 2022 | 29.5% | 27.3% | 10.7% | [April 2026, p. 30](../../raw/board-fare-recovery/NJT-04-15-2026-FINAL-BOARD-MEETING-AGENDA.pdf#page=30) |
| 2023 | 34.5% | 42.4% | 10.3% | [April 2026, p. 30](../../raw/board-fare-recovery/NJT-04-15-2026-FINAL-BOARD-MEETING-AGENDA.pdf#page=30) |
| 2024 | 34.6% | 37.3% | 10.6% | [April 2026, p. 30](../../raw/board-fare-recovery/NJT-04-15-2026-FINAL-BOARD-MEETING-AGENDA.pdf#page=30) |
| 2025 | 38.8% | 41.5% | 11.9% | [April 2026, p. 30](../../raw/board-fare-recovery/NJT-04-15-2026-FINAL-BOARD-MEETING-AGENDA.pdf#page=30) |

## How to reproduce the comparison

1. Open the archived packets above. The [source inventory](../../raw/sources.csv) links to the public originals. Use the PDF page numbers, which differ from the printed appendix numbers. On each Key Performance Indicators page, read the actual fiscal-year columns for Bus, Rail, and Light Rail under Farebox Recovery. Skip the Systemwide row. The March 2022 and April 2026 tables are images.
2. For repeated years, use the latest of the four packets. The 2022 packet revises FY2019 and FY2020 figures from the 2021 packet. For example, it changes FY2019 rail from 69.2% to 67.1%. Record the printed percentages, filename, and page in the [reviewed transcription](board_actuals.csv).
3. [Rebuild and check](../../derived/README.md#rebuild-and-check). The build checks each cited page, converts the percentages to fractions, and matches by mode and fiscal year in `mode_totals`. The OPRA columns use the original `fare_recovery_ratio` and `recovery_source` from the June reports. The source filenames in the comparison refer to `data/raw/board-fare-recovery/` for board packets and `data/raw/` for OPRA reports.
4. The view and CSV report `100 × (board − OPRA)` in percentage points (pp) and `100 × (board / OPRA − 1)` as a percent relative to OPRA. A missing input leaves both differences blank. A zero OPRA ratio would also leave the relative difference blank.
