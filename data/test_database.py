"""Check the built SQLite database with python3 data/test_database.py."""

import csv
import hashlib
import sqlite3
import unittest
from collections import defaultdict
from pathlib import Path


class DatabaseTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        path = Path(__file__).resolve().parent / "derived" / "njtransit.sqlite"
        cls.db = sqlite3.connect(path.as_uri() + "?mode=ro", uri=True)
        cls.addClassCleanup(cls.db.close)

    def test_source_archive(self):
        raw = Path(__file__).resolve().parent / "raw"
        with (raw / "sources.csv").open(encoding="utf-8", newline="") as source:
            records = list(csv.DictReader(source))
        files = {p.relative_to(raw).as_posix() for p in raw.rglob("*")
                 if p.is_file() and not p.name.startswith(".")}
        self.assertCountEqual([r["path"] for r in records], files - {"sources.csv", "README.md"})
        for record in records:
            with self.subTest(path=record["path"]):
                self.assertTrue(record["origin"].strip())
                digest = hashlib.sha256()
                with (raw / record["path"]).open("rb") as source:
                    for block in iter(lambda: source.read(1024 * 1024), b""):
                        digest.update(block)
                self.assertEqual(digest.hexdigest(), record["sha256"])

    def test_source_coverage(self):
        raw = Path(__file__).resolve().parent / "raw"
        files = {p.name for p in raw.iterdir() if p.suffix.lower() in (".pdf", ".xlsx")}
        sources = self.db.execute("SELECT source FROM annual_reports UNION SELECT source FROM periods")
        self.assertEqual({source for source, in sources}, files)
        self.assertEqual(self.db.execute("PRAGMA integrity_check").fetchone(), ("ok",))
        self.assertEqual(self.db.execute("""
            SELECT sum(reported), sum(estimated), sum(partial), sum(ratios) FROM coverage
        """).fetchone(), (2318, 14, 32, 2024))

    def test_annual_values(self):
        # Include a dash resolved by an annual count, a missing year, and recovery over 100%.
        for mode, code, year, trips, ratio in [
            ("bus", "008", 2023, None, 0),
            ("bus", "082", 2020, 43918, 0.147),
            ("bus", "356", 2020, 4595, 0.009),
            ("bus", "463", 2019, 48433, 0.080),
            ("bus", "463", 2020, 38522, 0.056),
            ("bus", "463", 2021, 18253, None),
            ("bus", "463", 2022, 24998, None),
            ("bus", "810", 2025, 127901, None),
            ("bus", "810", 2026, None, None),
            ("bus", "611", 2022, 10167, 0.671),
            ("bus", "878", 2022, None, 0.051),
            ("bus", "353", 2023, 75, 0.005),
            ("bus", "353", 2024, None, 0),
            ("bus", "353", 2025, 1, 0),
            ("bus", "355", 2026, 164842, 1.697),
            ("rail", "11000", 2018, 31581675, 0.835),
            ("rail", "11000", 2019, 32706544, 0.848),
            ("rail", "MNE-ALL", 2022, 7148862, 0.191),
            ("rail", "MOBO-ALL", 2022, 1956346, 0.177),
            ("rail", "17800", 2022, None, None),
            ("rail", "11000", 2023, 19691972, 0.440),
            ("rail", "11000", 2024, 22130380, 0.569),
            ("light_rail", "HBLR", 2018, 15526126, 0.335),
            ("light_rail", "HBLR", 2019, 15921335, 0.332),
            ("light_rail", "RIVER", 2026, 1670998, 0.020),
        ]:
            with self.subTest(mode=mode, code=code, year=year):
                row = self.db.execute("""
                    SELECT ridership, fare_recovery_ratio FROM annual_observations
                    WHERE mode=? AND code=? AND fiscal_year=?
                """, (mode, code, year)).fetchone()
                self.assertEqual(row, (trips, ratio))

    def test_budget_columns(self):
        # Only the three actual years belong here. Keep null and contracted cells.
        responses = [(2022, 258, 19), (2023, 251, 15), (2025, 263, 32),
                     (2026, 263, 35), (2027, 263, 33)]
        expected = [
            (f"NJT_response_{budget}.pdf", mode, metric, year, page, size)
            for budget, routes, start in responses
            for mode, size, page in (("bus", routes, None), ("rail", 8, f"p. {start}"),
                                     ("light_rail", 3, f"p. {start}"))
            for metric in ("ridership", "fare_recovery_ratio")
            for year in range(budget - 4, budget - 1)
        ]
        rows = self.db.execute("""
            SELECT source, mode, metric, fiscal_year,
                   CASE WHEN mode <> 'bus' THEN location END AS first_page, count(*)
            FROM annual_reports WHERE source GLOB 'NJT_response_*.pdf'
            GROUP BY source, mode, metric, fiscal_year, first_page
        """)
        self.assertCountEqual(rows, expected)

    def test_bus_appendices(self):
        self.assertEqual(self.db.execute("""
            SELECT fiscal_year, count(*), sum(value)
            FROM annual_reports WHERE mode='bus' AND source GLOB 'NJT_response_*.pdf'
              AND metric='ridership' AND selected
            GROUP BY fiscal_year ORDER BY fiscal_year
        """).fetchall(), [
            (2018, 244, 151444700), (2019, 244, 150893698), (2020, 246, 120227679),
            (2021, 237, 71268777),
            (2022, 242, 98688022), (2023, 248, 123120061), (2024, 260, 138694273),
            (2025, 258, 141025948),
        ])
        self.assertIsNone(self.db.execute("""
            SELECT r.code, r.fiscal_year FROM annual_reports r
            LEFT JOIN annual a USING (mode, code, fiscal_year)
            WHERE r.mode='bus' AND r.source GLOB 'NJT_response_*.pdf'
              AND r.metric='ridership' AND r.value > 0
              AND NOT (r.fiscal_year IN (2021, 2022) AND r.code IN ('002','010','022','023','088','119'))
              AND NOT (r.fiscal_year=2023 AND r.code IN ('022','023')) AND
              (a.ridership IS NOT r.value
               OR a.ridership_status IS NOT 'reported' OR (r.selected AND a.ridership_source <> r.source))
        """).fetchone())
        # The April gap stays visible in the monthly evidence. The annual count comes from NJT.
        self.assertEqual(self.db.execute("""
            SELECT count(ridership), sum(ridership), max(month) FILTER (WHERE ridership IS NULL)
            FROM periods WHERE mode='bus' AND code='082' AND fiscal_year=2020 AND selected
        """).fetchone(), (11, 43135, 4))
        self.assertEqual(self.db.execute("""
            SELECT a.ridership, a.months_covered, a.missing_months, a.partial_ridership,
                   a.ridership_source, r.location
            FROM annual a JOIN annual_reports r USING (mode, code, fiscal_year)
            WHERE a.mode='bus' AND a.code='082' AND a.fiscal_year=2020
              AND r.selected AND r.metric='ridership'
        """).fetchone(), (43918, 12, None, None, "NJT_response_2023.pdf", "p. 15"))
        self.assertEqual(self.db.execute("""
            SELECT fiscal_year, ridership_source, recovery_source FROM annual
            WHERE mode='bus' AND code='463' AND fiscal_year IN (2019, 2020) ORDER BY fiscal_year
        """).fetchall(), [(fy, "NJT_response_2022.pdf", "NJT_response_2022.pdf")
                          for fy in (2019, 2020)])

    def test_bus_zero_counts(self):
        # Retain every source zero for auditing, even when a second report wins.
        self.assertEqual(self.db.execute("""
            SELECT count(*), sum(selected), count(note) FROM annual_reports
            WHERE mode='bus' AND code <> 'TOTAL' AND metric='ridership' AND value=0
        """).fetchone(), (174, 0, 174))
        self.assertIsNone(self.db.execute("""
            SELECT * FROM annual WHERE mode='bus' AND (ridership=0 OR partial_ridership=0)
        """).fetchone())
        self.assertEqual(self.db.execute("""
            SELECT code, min(fiscal_year), count(*) FROM annual
            WHERE mode='bus' AND code IN ('008','009','012','086') AND ridership IS NOT NULL
            GROUP BY code ORDER BY code
        """).fetchall(), [('008', 2024, 3), ('009', 2024, 3), ('012', 2026, 1), ('086', 2018, 9)])
        self.assertEqual(self.db.execute("""
            SELECT source FROM annual_reports WHERE mode='bus' AND code='353' AND fiscal_year=2025
            AND metric='ridership' AND selected
        """).fetchone(), ("FY26  FY25 RIDERSHIP - BUS.pdf",))
        self.assertEqual(self.db.execute("""
            SELECT code, months_covered, partial_ridership FROM annual WHERE mode='bus'
            AND ((code='084' AND fiscal_year=2023) OR (code='878' AND fiscal_year=2022))
            ORDER BY code
        """).fetchall(), [('084', 4, 417486), ('878', 11, 1197)])

    def test_hudson_bus_estimates(self):
        # Both copies of each conflicting figure stay in the audit table.
        workbook = "Bus-by-month-private-carrier-2018-2022.xlsx"
        expected = [
            ("002", 2021, 43347, 507865), ("002", 2022, 1290570, 514496),
            ("010", 2021, 70966, 882950), ("010", 2022, 26282, 1040515),
            ("022", 2021, 31920, 412042), ("022", 2022, 7620, 374174),
            ("023", 2021, 797, 15629), ("023", 2022, 23729, 9067),
            ("088", 2021, 53117, 724615), ("088", 2022, 1581452, 677969),
            ("119", 2021, 63895, 886046), ("119", 2022, 33400, 1325934),
        ]
        self.assertEqual(self.db.execute("""
            SELECT code, fiscal_year, r.value, a.ridership, count(*), sum(r.selected)
            FROM annual_reports r JOIN annual a USING (mode, code, fiscal_year)
            WHERE mode='bus' AND metric='ridership' AND r.note LIKE '%private-carrier%'
              AND a.ridership_status='estimated' AND a.ridership_source=? AND a.months_covered=12
            GROUP BY code, fiscal_year, r.value ORDER BY code, fiscal_year
        """, (workbook,)).fetchall(), [(*row, 2, 0) for row in expected])
        review = "review/hudson-bus-ridership-2026-12-14"
        query = (Path(__file__).parent / review / "months.sql").read_text()
        rows = self.check_export("months.csv", query, review)
        self.assertEqual(len(rows), 144)
        self.assertEqual(len({(r[1], r[2]) for r in rows}), 144)

    def test_hudson_bus_comparison(self):
        comparison = "rail-lightrail-bus-ridership-fare-recovery-ratio-FY23-FY24.pdf"
        for code, budget, reported in [("022", 6589, 537424), ("023", 20518, 16369)]:
            with self.subTest(code=code):
                self.assertEqual(self.db.execute("""
                    SELECT a.ridership, a.ridership_source, a.ridership_status, r.location
                    FROM annual a JOIN annual_reports r USING (mode, code, fiscal_year)
                    WHERE mode='bus' AND code=? AND fiscal_year=2023 AND metric='ridership'
                      AND selected AND r.source=a.ridership_source AND r.value=a.ridership
                """, (code,)).fetchone(), (reported, comparison, "reported", "p. 1"))
                self.assertEqual(self.db.execute("""
                    SELECT count(*), sum(selected), count(note) FROM annual_reports
                    WHERE mode='bus' AND code=? AND fiscal_year=2023 AND metric='ridership'
                      AND source GLOB 'NJT_response_*.pdf' AND value=?
                """, (code, budget)).fetchone(), (3, 0, 3))
        self.assertEqual(self.db.execute("""
            SELECT division, ridership, ridership_status FROM ridership_summaries
            WHERE mode='bus' AND fiscal_year=2023 AND (division IS NULL OR division='Northern')
            ORDER BY division
        """).fetchall(), [(None, 123673854, "sum"), ("Northern", 62373252, "sum")])

    def test_bus_estimated_totals(self):
        self.assertEqual(self.db.execute("""
            SELECT division, fiscal_year, ridership FROM ridership_summaries
            WHERE mode='bus' AND ridership_status='estimated' ORDER BY division, fiscal_year
        """).fetchall(), [(None, 2021, 74716177), (None, 2022, 102655175),
                          ('Central', 2021, 31750079), ('Central', 2022, 41168281),
                          ('Northern', 2021, 32863626), ('Northern', 2022, 50098461),
                          ('Southern', 2021, 10102472), ('Southern', 2022, 11388433)])

    def test_rail_appendices(self):
        self.assertIsNone(self.db.execute("""
            SELECT mode, code, fiscal_year FROM annual_reports
            WHERE mode <> 'bus' AND source GLOB 'NJT_response_*.pdf' AND metric='ridership'
            GROUP BY mode, code, fiscal_year
            HAVING count(DISTINCT value) <> 1 OR sum(selected) <> (fiscal_year < 2023)
        """).fetchone())
        self.assertEqual(self.db.execute("""
            SELECT a.fiscal_year, count(*), sum(a.ridership) FILTER (WHERE a.mode='rail'),
                   sum(a.ridership) FILTER (WHERE a.mode='light_rail')
            FROM annual_observations a JOIN annual_reports r USING (mode, code, fiscal_year)
            WHERE a.mode <> 'bus' AND r.selected AND r.metric='ridership'
              AND r.source GLOB 'NJT_response_*.pdf' AND a.ridership_source=r.source
              AND a.ridership=r.value AND a.ridership_status='reported' AND a.months_covered=12
            GROUP BY a.fiscal_year ORDER BY a.fiscal_year
        """).fetchall(), [
            (2018, 11, 85430176, 23692554),
            (2019, 11, 87890051, 24085644), (2020, 11, 66244225, 18616772),
            (2021, 11, 17801993, 11912743), (2022, 11, 36123469, 15994070),
        ])
        # Only the finest available breakdown contributes to division and mode totals.
        self.assertIsNone(self.db.execute("""
            SELECT fiscal_year FROM annual WHERE mode='rail'
            GROUP BY fiscal_year
            HAVING count(ridership) <> CASE WHEN fiscal_year < 2023 THEN 8 ELSE 11 END
                OR count(ridership) FILTER (WHERE code IN ('MNE-ALL','MOBO-ALL'))
                   <> CASE WHEN fiscal_year < 2023 THEN 2 ELSE 0 END
        """).fetchone())

    def test_combined_rail_series(self):
        # The chart may show a combined group alongside both of its lines.
        self.assertEqual(self.db.execute("""
            SELECT code, first_full_year, last_full_year FROM lines
            WHERE mode='rail' AND code LIKE '%-ALL' ORDER BY code
        """).fetchall(), [("MNE-ALL", 2018, 2026), ("MOBO-ALL", 2018, 2026)])
        self.assertEqual(self.db.execute("""
            SELECT code, fiscal_year FROM line_series WHERE ridership_status='sum'
            ORDER BY code, fiscal_year
        """).fetchall(), [(code, fy) for code in ("MNE-ALL", "MOBO-ALL")
                          for fy in range(2023, 2027)])
        # Even when trips come from a sum, recovery comes directly from the appendix.
        for group, first, second, ratios in [
            ("MNE-ALL", "16500", "16520", [0.536, 0.529, 0.497, 0.229, 0.191, 0.265, 0.286, 0.307, None]),
            ("MOBO-ALL", "16510/16530", "16550", [0.508, 0.465, 0.499, 0.202, 0.177, 0.234, 0.263, 0.301, None]),
        ]:
            rows = self.db.execute("""
                SELECT s.fiscal_year, s.ridership, s.ridership_status, s.months_covered,
                       s.contributors, s.fare_recovery_ratio, g.ridership, a.ridership + b.ridership
                FROM line_series s JOIN annual g USING (mode, code, fiscal_year)
                JOIN annual a USING (mode, fiscal_year) JOIN annual b USING (mode, fiscal_year)
                WHERE s.mode='rail' AND s.code=? AND a.code=? AND b.code=? ORDER BY s.fiscal_year
            """, (group, first, second)).fetchall()
            self.assertEqual([row[0] for row in rows], list(range(2018, 2027)))
            for year, trips, status, months, count, ratio, reported, total in rows:
                with self.subTest(group=group, year=year):
                    self.assertEqual(ratio, ratios[year - 2018])
                    if year < 2023:
                        self.assertEqual((trips, status, months), (reported, "reported", 12))
                    else:
                        self.assertIsNone(reported)
                        self.assertEqual((trips, status, months, count), (total, "sum", 12, 2))

        # A single available terminal is insufficient, even when its count is positive.
        copy = sqlite3.connect(":memory:")
        self.addCleanup(copy.close)
        self.db.backup(copy)
        copy.execute("DELETE FROM annual WHERE mode='rail' AND code='16550' AND fiscal_year=2026")
        self.assertEqual(copy.execute("""
            SELECT ridership, ridership_status FROM line_series
            WHERE mode='rail' AND code='MOBO-ALL' AND fiscal_year=2026
        """).fetchone(), (None, "missing"))

    def test_recovery_sources(self):
        # Each numeric ratio must equal the selected source, including an explicit zero.
        self.assertIsNone(self.db.execute("""
            SELECT a.mode, a.code, a.fiscal_year
            FROM annual_observations a LEFT JOIN annual_reports r
              ON a.mode=r.mode AND a.code=r.code AND a.fiscal_year=r.fiscal_year
             AND r.metric='fare_recovery_ratio' AND r.selected
            WHERE a.fare_recovery_ratio IS NOT r.value
               OR (r.value IS NOT NULL AND a.recovery_source IS NOT r.source)
        """).fetchone())
        self.assertEqual(self.db.execute("""
            SELECT fiscal_year, count(*) FILTER (WHERE mode='bus'),
                   count(*) FILTER (WHERE mode='rail'), count(*) FILTER (WHERE mode='light_rail')
            FROM annual_observations
            WHERE recovery_source GLOB 'NJT_response_*.pdf' AND fare_recovery_ratio IS NOT NULL
            GROUP BY fiscal_year ORDER BY fiscal_year
        """).fetchall(), [
            (2018, 200, 8, 3), (2019, 199, 8, 3), (2020, 201, 8, 3),
            (2021, 210, 8, 3), (2022, 210, 8, 3), (2023, 213, 8, 3),
            (2024, 0, 2, 0), (2025, 0, 2, 0),
        ])
        # Prefer the original comparison and June reports even when the appendix agrees.
        self.assertIsNone(self.db.execute("""
            SELECT mode, code, fiscal_year FROM annual_reports
            WHERE metric='fare_recovery_ratio' AND value IS NOT NULL
            GROUP BY mode, code, fiscal_year
            HAVING sum(selected) <> 1 OR
                   max(selected) FILTER (WHERE source NOT GLOB 'NJT_response_*.pdf') = 0 OR
                   count(DISTINCT value) FILTER (WHERE source GLOB 'NJT_response_*.pdf') > 1
        """).fetchone())
        self.assertEqual(self.db.execute("""
            SELECT DISTINCT a.mode, a.code, a.fiscal_year, r.value, a.fare_recovery_ratio
            FROM annual_observations a JOIN annual_reports r USING (mode, code, fiscal_year)
            WHERE r.metric='fare_recovery_ratio' AND r.value <> a.fare_recovery_ratio
            ORDER BY a.fiscal_year, a.code
        """).fetchall(), [
            ("rail", "11000", 2024, 0.473, 0.569), ("rail", "13000", 2024, 0.334, 0.395),
            ("rail", "15000", 2024, 0.209, 0.238), ("rail", "17500", 2024, 0.304, 0.233),
            ("rail", "17510/20", 2024, 0.430, 0.315), ("rail", "18000", 2024, 0.094, 0.119),
            ("rail", "17510/20", 2025, 0.428, 0.299),
        ])
        # A later numeric zero supersedes a dash. Contracted services stay blank.
        self.assertEqual(self.db.execute("""
            SELECT source, value, selected FROM annual_reports WHERE mode='bus' AND code='353'
              AND metric='fare_recovery_ratio' AND fiscal_year=2021 ORDER BY source
        """).fetchall(), [("NJT_response_2023.pdf", None, 0), ("NJT_response_2025.pdf", 0, 1)])
        self.assertIsNone(self.db.execute("""
            SELECT * FROM annual WHERE mode='bus' AND code IN ('810','811','814','815','818')
              AND fare_recovery_ratio IS NOT NULL
        """).fetchone())

    def test_overlapping_reports(self):
        self.assertIsNone(self.db.execute("""
            SELECT mode, code, fiscal_year, metric FROM annual_reports
            GROUP BY mode, code, fiscal_year, metric
            HAVING sum(selected) <> CASE
                WHEN mode='rail' AND code IN ('MNE-ALL','MOBO-ALL') AND fiscal_year >= 2023
                     AND metric='ridership' THEN 0
                WHEN mode='bus' AND code <> 'TOTAL' AND metric='ridership'
                     AND count(*) FILTER (WHERE value IS NOT 0) = 0 THEN 0
                WHEN mode='bus' AND metric='ridership' AND fiscal_year IN (2021, 2022)
                     AND code IN ('002','010','022','023','088','119') THEN 0
                ELSE 1 END OR
                   count(DISTINCT value) FILTER (
                       WHERE mode='light_rail' OR source NOT GLOB 'NJT_response_*.pdf'
                   ) > 1
        """).fetchone())
        self.assertEqual(self.db.execute("""
            SELECT fiscal_year, count(*) FROM (
                SELECT code, fiscal_year FROM annual_reports
                WHERE mode='bus' AND metric='ridership' GROUP BY code, fiscal_year
                HAVING count(DISTINCT value) > 1
            ) GROUP BY fiscal_year ORDER BY fiscal_year
        """).fetchall(), [(2023, 2), (2024, 11), (2025, 4)])
        self.assertIsNone(self.db.execute("""
            SELECT mode, code, year, month FROM periods
            GROUP BY mode, code, year, month HAVING sum(selected) <> 1
        """).fetchone())
        # The private carrier workbook supplies the more precise observation.
        self.assertEqual(self.db.execute("""
            SELECT selected, ridership FROM periods WHERE mode='bus'
            AND code='010' AND year=2020 AND month=1 ORDER BY selected
        """).fetchall(), [(0, 0), (1, 3358 * 23 + 2312 * 4 + 1774 * 4)])

    def test_estimated_and_partial_years(self):
        # Rebuild coverage from selected calendar months and quarters.
        months = defaultdict(set)
        sums = defaultdict(int)
        for mode, code, year, start, span, trips in self.db.execute("""
            SELECT mode, code, year, month, months, ridership FROM periods
            WHERE selected AND ridership IS NOT NULL
        """):
            key = mode, code, year if start <= 6 else year + 1
            sums[key] += trips
            for m in range(start, start + span):
                self.assertNotIn((year, m), months[key], key)
                months[key].add((year, m))
        self.assertEqual(sums["light_rail", "HBLR", 2019], 16203950)
        self.assertEqual(sums["bus", "001", 2019], 4339051)
        self.assertEqual(sums["bus", "463", 2019], 48387)
        self.assertEqual(sums["bus", "463", 2020], 37930)
        self.assertEqual(sum(v for (m, c, fy), v in sums.items()
                             if m == "light_rail" and fy == 2018), 11911330)
        for mode, code, fy, status, trips, partial, covered, gaps in self.db.execute("""
            SELECT mode, code, fiscal_year, ridership_status, ridership,
                   partial_ridership, months_covered, missing_months
            FROM annual_observations WHERE ridership_status <> 'reported'
        """):
            key = mode, code, fy
            expected = {(fy - (m > 6), m) for m in range(1, 13)}
            covered_months = set() if mode == "bus" and sums[key] == 0 else months[key]
            missing = sorted(expected - covered_months)
            self.assertEqual(covered, 12 - len(missing), key)
            self.assertEqual(gaps, ",".join(f"{y}-{m:02}" for y, m in missing) or None, key)
            expected_status = {0: "missing", 12: "estimated"}.get(covered, "partial")
            self.assertEqual(status, expected_status, key)
            self.assertEqual(trips, sums[key] if covered == 12 else None, key)
            self.assertEqual(partial, sums[key] if 0 < covered < 12 else None, key)

    def test_separate_mode_totals(self):
        self.assertIsNone(self.db.execute("SELECT * FROM annual WHERE code='TOTAL'").fetchone())
        self.assertEqual(self.db.execute("""
            SELECT ridership, months_covered, partial_ridership, missing_months
            FROM mode_totals WHERE mode='light_rail' AND fiscal_year=2018
        """).fetchone(), (23692554, 12, None, None))
        rows = self.db.execute("""
            SELECT mode, fiscal_year, t.ridership, sum(a.ridership)
            FROM mode_totals t JOIN annual_observations a USING (mode, fiscal_year)
            GROUP BY mode, fiscal_year
        """).fetchall()
        self.assertEqual(len(rows), 27)
        for mode, year, total, line_sum in rows:
            self.assertEqual(total, line_sum, (mode, year))
        # Check the independent system totals on p. 23 of the FY2022 response.
        self.assertEqual(self.db.execute("""
            SELECT fiscal_year, sum(ridership) FROM mode_totals
            WHERE fiscal_year BETWEEN 2018 AND 2020 GROUP BY fiscal_year ORDER BY fiscal_year
        """).fetchall(), [(2018, 260567430), (2019, 262869393), (2020, 205088676)])
        self.assertEqual(self.db.execute("""
            SELECT ridership, fare_recovery_ratio FROM mode_totals
            WHERE mode='bus' AND fiscal_year=2026
        """).fetchone(), (130225270, 0.281))

    def test_light_rail_divisions(self):
        # The only detail available for this mode is a whole system.
        for table in ("annual", "lines", "line_divisions"):
            self.assertIsNone(self.db.execute(
                f"SELECT * FROM {table} WHERE mode='light_rail'"
            ).fetchone())
        self.assertEqual(self.db.execute("""
            SELECT division_code, division, count(*), count(lines_with_ridership),
                   count(ridership_source), count(recovery_source), count(fare_recovery_ratio)
            FROM division_totals WHERE mode='light_rail'
            GROUP BY division_code, division ORDER BY division_code
        """).fetchall(), [
            ("HBLR", "Hudson-Bergen Light Rail", 9, 0, 9, 9, 9),
            ("NLR", "Newark Light Rail", 9, 0, 9, 9, 9),
            ("RIVER", "Southern Light Rail (River LINE)", 9, 0, 9, 9, 9),
        ])
        self.assertEqual(self.db.execute("""
            SELECT mode, level, count(*) FROM annual_observations
            WHERE mode='light_rail' OR level <> 'line' GROUP BY mode, level
        """).fetchall(), [("light_rail", "division", 27)])
        self.assertIsNone(self.db.execute("""
            SELECT fiscal_year FROM division_totals d JOIN mode_totals t USING (mode, fiscal_year)
            WHERE mode='light_rail' GROUP BY fiscal_year
            HAVING sum(d.ridership) IS NOT t.ridership
                OR sum(d.partial_ridership) IS NOT t.partial_ridership
        """).fetchone())
        # Compare each directly reported figure and its source with the selected report.
        rows = self.db.execute("""
            SELECT r.metric, r.value, r.source, d.ridership, d.ridership_source,
                   d.fare_recovery_ratio, d.recovery_source, d.ridership_status
            FROM annual_reports r JOIN division_totals d USING (mode, fiscal_year)
            WHERE r.mode='light_rail' AND r.code=d.division_code AND r.selected
        """).fetchall()
        self.assertEqual(len(rows), 54)
        for metric, value, source, trips, trips_source, ratio, ratio_source, status in rows:
            self.assertEqual(status, "reported")
            actual = (trips, trips_source) if metric == "ridership" else (ratio, ratio_source)
            self.assertEqual(actual, (value, source))

    def test_fixed_division_totals(self):
        rows = self.db.execute("SELECT mode, code, division FROM line_divisions")
        mapping = {(m, c): d for m, c, d in rows}
        path = Path(__file__).resolve().parent / "derived" / "divisions.csv"
        with path.open(encoding="utf-8", newline="") as source:
            self.assertEqual(mapping, {(r["mode"], r["code"]): r["division"] or None
                                       for r in csv.DictReader(source)})
        self.assertEqual(set(mapping), set(self.db.execute("""
            SELECT mode, code FROM lines WHERE mode IN ('bus','rail')
        """)))
        self.assertEqual(mapping["bus", "006"], "Northern")  # Greenville
        self.assertEqual(mapping["rail", "16510/16530"], "Hoboken")
        self.assertEqual(mapping["rail", "18000"], "Atlantic City")
        self.assertIsNone(self.db.execute("""
            SELECT d.mode, d.division, fiscal_year
            FROM division_totals d JOIN line_divisions USING (mode, division)
            JOIN annual a USING (mode, code, fiscal_year)
            GROUP BY d.mode, d.division, fiscal_year
            HAVING d.ridership IS NOT sum(a.ridership)
                OR d.lines_with_ridership <> count(a.ridership)
                OR d.fare_recovery_ratio IS NOT NULL
        """).fetchone())
        self.assertEqual(self.db.execute("""
            SELECT fiscal_year, ridership, ridership_status, months_covered, partial_ridership
            FROM division_totals WHERE mode='bus' AND division='Northern'
            AND fiscal_year IN (2018, 2019, 2026) ORDER BY fiscal_year
        """).fetchall(), [(2018, 70158344, "sum", 12, None),
                          (2019, 70893162, "sum", 12, None),
                          (2026, 64703882, "sum", 12, None)])
        self.assertEqual(self.db.execute("""
            SELECT count(*) FROM division_totals WHERE mode='rail' AND fiscal_year=2018
            AND ridership IS NOT NULL AND ridership_status='sum' AND months_covered=12
        """).fetchone(), (3,))
        # Contract services contribute once to each annual bus total.
        self.assertIsNone(self.db.execute("""
            SELECT mode, fiscal_year
            FROM division_totals d JOIN mode_totals t USING (mode, fiscal_year)
            GROUP BY mode, fiscal_year
            HAVING sum(d.ridership) IS NOT t.ridership
        """).fetchone())

    def check_export(self, filename, query, directory="derived"):
        rows = self.db.execute(query)
        path = Path(__file__).resolve().parent / directory / filename
        with path.open(encoding="utf-8", newline="") as source:
            reader = csv.reader(source)
            self.assertEqual(next(reader), [col[0] for col in rows.description])
            export = list(reader)
        self.assertEqual(export, [["" if v is None else str(v) for v in row] for row in rows])
        return export

    def test_mode_recovery(self):
        rows = self.check_export("comparison.csv", """
            SELECT * FROM mode_fare_recovery ORDER BY fiscal_year, mode
        """, "review/mode-fare-recovery")
        self.assertEqual(len(rows), 27)
        self.assertEqual(self.db.execute("""
            SELECT count(board_ratio_excluding_overhead), count(opra_ratio),
                   count(difference_percentage_points), count(relative_difference_percent)
            FROM mode_fare_recovery
        """).fetchone(), (24, 8, 5, 5))
        self.assertEqual(self.db.execute("""
            SELECT mode, fiscal_year, board_ratio_excluding_overhead, opra_ratio,
                   difference_percentage_points, relative_difference_percent
            FROM mode_fare_recovery WHERE opra_ratio IS NOT NULL ORDER BY mode, fiscal_year
        """).fetchall(), [
            ("bus", 2024, .346, .280, 6.6, 23.57),
            ("bus", 2025, .388, .315, 7.3, 23.17),
            ("bus", 2026, None, .281, None, None),
            ("light_rail", 2024, .106, .101, 0.5, 4.95),
            ("light_rail", 2025, .119, .105, 1.4, 13.33),
            ("light_rail", 2026, None, .104, None, None),
            ("rail", 2025, .415, .383, 3.2, 8.36),
            ("rail", 2026, None, .36, None, None),
        ])
        self.assertEqual(self.db.execute("""
            SELECT fiscal_year, board_ratio_excluding_overhead, pdf_page
            FROM mode_fare_recovery WHERE mode='rail' AND fiscal_year <= 2024 ORDER BY fiscal_year
        """).fetchall(), [
            (2018, .691, 110), (2019, .671, 116), (2020, .486, 102), (2021, .137, 102),
            (2022, .273, 30), (2023, .424, 30), (2024, .373, 30),
        ])
        self.assertIsNone(self.db.execute("""
            SELECT * FROM ridership_summaries
            WHERE (board_ratio_excluding_overhead IS NOT NULL)
               <> (division IS NULL AND fiscal_year <= 2025)
        """).fetchone())

    def test_fy2026_mode_recovery_estimates(self):
        expected = {"bus": (.354, 7.3), "rail": (.392, 3.2), "light_rail": (.118, 1.4)}
        estimates = self.db.execute("""
            SELECT mode, fiscal_year, estimate_base_year, estimated_board_ratio, opra_ratio
            FROM mode_fare_recovery WHERE estimated_board_ratio IS NOT NULL
        """).fetchall()
        self.assertCountEqual([row[0] for row in estimates], expected)
        for mode, year, base_year, ratio, opra in estimates:
            self.assertEqual((year, base_year), (2026, 2025))
            value, gap = expected[mode]
            self.assertEqual(ratio, value)
            self.assertAlmostEqual(100 * (ratio - opra), gap)
        self.assertIsNone(self.db.execute("""
            SELECT * FROM ridership_summaries
            WHERE (estimated_board_ratio IS NOT NULL) <> (division IS NULL AND fiscal_year=2026)
        """).fetchone())
        # A newly published board figure must supersede the estimate for that mode only.
        with sqlite3.connect(":memory:") as test_db:
            self.db.backup(test_db)
            test_db.execute("""
                UPDATE mode_totals SET board_ratio_excluding_overhead=.35,
                    board_pdf='test.pdf', pdf_page=1 WHERE mode='bus' AND fiscal_year=2026
            """)
            self.assertEqual(test_db.execute("""
                SELECT board_ratio_excluding_overhead, estimated_board_ratio, estimate_base_year
                FROM mode_fare_recovery WHERE mode='bus' AND fiscal_year=2026
            """).fetchone(), (.35, None, None))
            self.assertEqual(test_db.execute("""
                SELECT count(estimated_board_ratio) FROM mode_fare_recovery
            """).fetchone(), (2,))

    def test_recovery_export(self):
        self.check_export("fare_recovery_comparison.csv", """
            SELECT * FROM fare_recovery_comparison ORDER BY comparison, fiscal_year, mode, code
        """)
        self.assertEqual(self.db.execute("""
            SELECT comparison, count(*) FROM fare_recovery_comparison
            GROUP BY comparison ORDER BY comparison
        """).fetchall(), [("conflict", 7), ("filled", 1303), ("matched", 458)])
        self.assertIsNone(self.db.execute("""
            SELECT * FROM fare_recovery_comparison
            WHERE fare_recovery_ratio IS NOT coalesce(detailed_ratio, budget_ratio)
        """).fetchone())

    def test_summary_export(self):
        export = self.check_export("ridership_summaries.csv", """
            SELECT * FROM ridership_summaries ORDER BY mode, division, fiscal_year
        """)
        groups = {(r[0], r[1]) for r in export}
        self.assertEqual(groups, {
            ("bus", ""), ("bus", "Northern"), ("bus", "Central"), ("bus", "Southern"),
            ("rail", ""), ("rail", "Hoboken"), ("rail", "Newark"), ("rail", "Atlantic City"),
            ("light_rail", ""), ("light_rail", "Hudson-Bergen Light Rail"),
            ("light_rail", "Newark Light Rail"), ("light_rail", "Southern Light Rail (River LINE)"),
        })
        expected = {(m, d, str(fy)) for m, d in groups for fy in range(2018, 2027)}
        self.assertCountEqual([tuple(r[:3]) for r in export], expected)


if __name__ == "__main__":
    unittest.main()
