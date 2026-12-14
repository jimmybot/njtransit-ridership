"""Check the built SQLite database with python3 data/test_database.py."""

import csv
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

    def test_source_coverage(self):
        raw = Path(__file__).resolve().parent / "raw"
        files = {p.name for p in raw.iterdir() if p.suffix.lower() in (".pdf", ".xlsx")}
        sources = self.db.execute("SELECT source FROM annual_reports UNION SELECT source FROM periods")
        self.assertEqual({source for source, in sources}, files)
        self.assertEqual(self.db.execute("PRAGMA integrity_check").fetchone(), ("ok",))
        self.assertEqual(self.db.execute("""
            SELECT sum(reported), sum(estimated), sum(partial), sum(ratios) FROM coverage
        """).fetchone(), (2147, 2, 355, 721))

    def test_annual_values(self):
        # Include a dash resolved by an annual count, a missing year, and recovery over 100%.
        for mode, code, year, trips, ratio in [
            ("bus", "008", 2023, 0, None),
            ("bus", "810", 2025, 127901, None),
            ("bus", "810", 2026, None, None),
            ("bus", "611", 2022, 10167, None),
            ("bus", "878", 2022, 0, None),
            ("bus", "353", 2023, 75, None),
            ("bus", "353", 2024, 0, 0),
            ("bus", "355", 2026, 164842, 1.697),
            ("rail", "11000", 2019, 32706544, None),
            ("rail", "MNE-ALL", 2022, 7148862, None),
            ("rail", "MOBO-ALL", 2022, 1956346, None),
            ("rail", "17800", 2022, None, None),
            ("rail", "11000", 2023, 19691972, None),
            ("rail", "11000", 2024, 22130380, 0.569),
            ("light_rail", "HBLR", 2019, 15921335, None),
            ("light_rail", "RIVER", 2026, 1670998, 0.020),
        ]:
            with self.subTest(mode=mode, code=code, year=year):
                row = self.db.execute("""
                    SELECT ridership, fare_recovery_ratio FROM annual_observations
                    WHERE mode=? AND code=? AND fiscal_year=?
                """, (mode, code, year)).fetchone()
                self.assertEqual(row, (trips, ratio))
        self.assertIsNone(self.db.execute("""
            SELECT * FROM annual_observations WHERE fiscal_year < 2024 AND fare_recovery_ratio IS NOT NULL
        """).fetchone())

    def test_bus_appendices(self):
        self.assertEqual(self.db.execute("""
            SELECT source, min(fiscal_year), max(fiscal_year), count(*)
            FROM annual_reports WHERE mode='bus' AND source GLOB 'NJT_response_*.pdf'
            GROUP BY source ORDER BY source
        """).fetchall(), [
            ("NJT_response_2023.pdf", 2019, 2021, 251 * 3),
            ("NJT_response_2025.pdf", 2021, 2023, 263 * 3),
            ("NJT_response_2026.pdf", 2022, 2024, 263 * 3),
            ("NJT_response_2027.pdf", 2023, 2025, 263 * 3),
        ])
        self.assertEqual(self.db.execute("""
            SELECT fiscal_year, count(*), sum(value)
            FROM annual_reports WHERE mode='bus' AND source GLOB 'NJT_response_*.pdf' AND selected
            GROUP BY fiscal_year ORDER BY fiscal_year
        """).fetchall(), [
            (2019, 251, 150845265), (2020, 251, 120184562), (2021, 264, 71532819),
            (2022, 263, 101651075), (2023, 264, 123147168), (2024, 264, 138694273),
            (2025, 263, 141025948),
        ])
        self.assertIsNone(self.db.execute("""
            SELECT r.code, r.fiscal_year FROM annual_reports r
            LEFT JOIN annual a USING (mode, code, fiscal_year)
            WHERE r.mode='bus' AND r.source GLOB 'NJT_response_*.pdf' AND
              (r.metric <> 'ridership' OR a.ridership IS NOT r.value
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
            SELECT code, fiscal_year, ridership FROM annual
            WHERE mode='bus' AND ridership_status='estimated' ORDER BY code, fiscal_year
        """).fetchall(), [("463", 2019, 48387), ("463", 2020, 37930)])

    def test_rail_appendices(self):
        # The fourth column in each response is a projection.
        for mode, size in [("rail", 8), ("light_rail", 3)]:
            self.assertEqual(self.db.execute("""
                SELECT source, location, min(fiscal_year), max(fiscal_year), count(*)
                FROM annual_reports WHERE mode=? AND source GLOB 'NJT_response_*.pdf'
                GROUP BY source, location ORDER BY source
            """, (mode,)).fetchall(), [
                ("NJT_response_2023.pdf", "p. 15", 2019, 2021, size * 3),
                ("NJT_response_2025.pdf", "p. 32", 2021, 2023, size * 3),
                ("NJT_response_2026.pdf", "p. 35", 2022, 2024, size * 3),
                ("NJT_response_2027.pdf", "p. 33", 2023, 2025, size * 3),
            ])
        self.assertIsNone(self.db.execute("""
            SELECT mode, code, fiscal_year FROM annual_reports
            WHERE mode <> 'bus' AND source GLOB 'NJT_response_*.pdf'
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
            (2019, 11, 87890051, 24085644), (2020, 11, 66244225, 18616772),
            (2021, 11, 17801993, 11912743), (2022, 11, 36123469, 15994070),
        ])
        # Only the finest available breakdown contributes to division and mode totals.
        self.assertIsNone(self.db.execute("""
            SELECT fiscal_year FROM annual WHERE mode='rail' AND fiscal_year >= 2019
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
        """).fetchall(), [("MNE-ALL", 2019, 2026), ("MOBO-ALL", 2019, 2026)])
        self.assertEqual(self.db.execute("""
            SELECT code, fiscal_year FROM line_series WHERE ridership_status='sum'
            ORDER BY code, fiscal_year
        """).fetchall(), [(code, fy) for code in ("MNE-ALL", "MOBO-ALL")
                          for fy in range(2023, 2027)])
        for group, first, second in [("MNE-ALL", "16500", "16520"),
                                      ("MOBO-ALL", "16510/16530", "16550")]:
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
                    self.assertIsNone(ratio)
                    if year == 2018:
                        self.assertEqual((trips, status, months), (None, "missing", 0))
                    elif year < 2023:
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

    def test_overlapping_reports(self):
        self.assertIsNone(self.db.execute("""
            SELECT mode, code, fiscal_year, metric FROM annual_reports
            GROUP BY mode, code, fiscal_year, metric
            HAVING sum(selected) <> CASE WHEN mode='rail' AND code IN ('MNE-ALL','MOBO-ALL')
                                          AND fiscal_year >= 2023 THEN 0 ELSE 1 END OR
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
        for mode, code, fy, status, trips, partial, covered, gaps in self.db.execute("""
            SELECT mode, code, fiscal_year, ridership_status, ridership,
                   partial_ridership, months_covered, missing_months
            FROM annual_observations WHERE ridership_status <> 'reported'
        """):
            key = mode, code, fy
            expected = {(fy - (m > 6), m) for m in range(1, 13)}
            missing = sorted(expected - months[key])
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
        """).fetchone(), (None, 6, 11911330, "2017-07,2017-08,2017-09,2017-10,2017-11,2017-12"))
        rows = self.db.execute("""
            SELECT mode, fiscal_year, t.ridership, sum(a.ridership)
            FROM mode_totals t JOIN annual_observations a USING (mode, fiscal_year)
            WHERE fiscal_year >= 2019 GROUP BY mode, fiscal_year
        """).fetchall()
        self.assertEqual(len(rows), 24)
        for mode, year, total, line_sum in rows:
            self.assertEqual(total, line_sum, (mode, year))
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
            ("HBLR", "Hudson-Bergen Light Rail", 9, 0, 9, 3, 3),
            ("NLR", "Newark Light Rail", 9, 0, 9, 3, 3),
            ("RIVER", "Southern Light Rail (River LINE)", 9, 0, 9, 3, 3),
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
        self.assertEqual(len(rows), 33)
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
        """).fetchall(), [(2018, None, "partial", 6, 33261199),
                          (2019, 70893162, "sum", 12, None),
                          (2026, 64703882, "sum", 12, None)])
        self.assertEqual(self.db.execute("""
            SELECT count(*) FROM division_totals WHERE mode='rail' AND fiscal_year=2018
            AND ridership IS NULL AND ridership_status='missing' AND months_covered=0
        """).fetchone(), (3,))
        # Contract services contribute once to each annual bus total.
        self.assertIsNone(self.db.execute("""
            SELECT mode, fiscal_year
            FROM division_totals d JOIN mode_totals t USING (mode, fiscal_year)
            WHERE fiscal_year >= 2019
            GROUP BY mode, fiscal_year
            HAVING sum(d.ridership) IS NOT t.ridership
        """).fetchone())

    def test_summary_export(self):
        rows = self.db.execute("""
            SELECT * FROM ridership_summaries ORDER BY mode, division, fiscal_year
        """)
        path = Path(__file__).resolve().parent / "derived" / "ridership_summaries.csv"
        with path.open(encoding="utf-8", newline="") as source:
            reader = csv.reader(source)
            self.assertEqual(next(reader), [col[0] for col in rows.description])
            export = list(reader)
        self.assertEqual(export, [["" if v is None else str(v) for v in row] for row in rows])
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
