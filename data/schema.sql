-- Fiscal years are named for the year in which June falls. Ratios are fractions.
-- Only bus and commuter rail have individual line observations.
CREATE TABLE annual (
    mode TEXT NOT NULL CHECK (mode IN ('rail', 'bus')),
    code TEXT NOT NULL CHECK (code <> 'TOTAL'),
    name TEXT NOT NULL,
    fiscal_year INTEGER NOT NULL,
    ridership INTEGER CHECK (ridership >= 0),
    fare_recovery_ratio REAL CHECK (fare_recovery_ratio >= 0),
    ridership_status TEXT NOT NULL CHECK (ridership_status IN ('reported','estimated','partial','missing')),
    months_covered INTEGER NOT NULL CHECK (months_covered BETWEEN 0 AND 12),
    partial_ridership INTEGER,
    missing_months TEXT,
    ridership_source TEXT,
    recovery_source TEXT,
    CHECK ((ridership IS NOT NULL) = (months_covered = 12)),
    CHECK ((partial_ridership IS NOT NULL) = (ridership_status = 'partial')),
    CHECK ((missing_months IS NULL) = (months_covered = 12)),
    PRIMARY KEY (mode, code, fiscal_year)
) WITHOUT ROWID;

-- Keep the same group definitions for the chart and its overlap checks.
CREATE VIEW rail_group_members (group_code, member_code) AS VALUES
    ('MNE-ALL', '16500'), ('MNE-ALL', '16520'),
    ('MOBO-ALL', '16510/16530'), ('MOBO-ALL', '16550');

-- Use this view for comparisons. Sum annual instead for additive totals,
-- since a combined series and its component lines can appear together here.
CREATE VIEW line_series AS
WITH sums AS (
    SELECT g.mode, g.code, g.name, g.fiscal_year, sum(a.ridership) AS ridership,
           g.fare_recovery_ratio, 'sum' AS ridership_status, 12 AS months_covered,
           NULL AS partial_ridership, NULL AS missing_months,
           'Sum of ' || group_concat(m.member_code, ' + ') AS ridership_source,
           g.recovery_source, count(*) AS contributors
    FROM rail_group_members m
    JOIN annual g ON g.mode='rail' AND g.code=m.group_code
    LEFT JOIN annual a ON a.mode=g.mode AND a.code=m.member_code AND a.fiscal_year=g.fiscal_year
    WHERE g.ridership_status='missing'
    GROUP BY g.mode, g.code, g.fiscal_year
    HAVING count(a.ridership) = count(*)
)
SELECT a.*, NULL AS contributors FROM annual a
LEFT JOIN sums s USING (mode, code, fiscal_year)
WHERE s.code IS NULL
UNION ALL
SELECT * FROM sums;

-- Separate table so that summing annual never double counts a system total.
CREATE TABLE mode_totals (
    mode TEXT NOT NULL,
    fiscal_year INTEGER NOT NULL,
    ridership INTEGER,
    fare_recovery_ratio REAL,
    ridership_status TEXT NOT NULL,
    months_covered INTEGER NOT NULL,
    partial_ridership INTEGER,
    missing_months TEXT,
    ridership_source TEXT,
    recovery_source TEXT,
    board_ratio_excluding_overhead REAL CHECK (board_ratio_excluding_overhead >= 0),
    board_pdf TEXT,
    pdf_page INTEGER CHECK (pdf_page > 0),
    CHECK ((board_ratio_excluding_overhead IS NULL) = (board_pdf IS NULL)),
    CHECK ((board_pdf IS NULL) = (pdf_page IS NULL)),
    PRIMARY KEY (mode, fiscal_year)
) WITHOUT ROWID;

-- Keep the FY2026 estimate out of both published series and their differences.
-- Carry forward the latest board minus OPRA gap for each mode.
-- Ratios are fractions, so three decimal places preserve tenths of a percentage point.
CREATE VIEW mode_fare_recovery AS
SELECT t.fiscal_year, t.mode, t.board_ratio_excluding_overhead, t.fare_recovery_ratio AS opra_ratio,
       round(100 * (t.board_ratio_excluding_overhead - t.fare_recovery_ratio), 1) AS difference_percentage_points,
       round(100 * (t.board_ratio_excluding_overhead / nullif(t.fare_recovery_ratio, 0) - 1), 2) AS relative_difference_percent,
       t.board_pdf, t.pdf_page, t.recovery_source AS opra_pdf,
       round(t.fare_recovery_ratio + (base.board_ratio_excluding_overhead - base.fare_recovery_ratio), 3) AS estimated_board_ratio,
       base.fiscal_year AS estimate_base_year
FROM mode_totals t
LEFT JOIN mode_totals base ON t.fiscal_year = 2026 AND t.board_ratio_excluding_overhead IS NULL
    AND t.fare_recovery_ratio IS NOT NULL AND base.mode = t.mode
    AND base.fiscal_year = (
        SELECT max(fiscal_year) FROM mode_totals
        WHERE mode = t.mode AND fiscal_year < t.fiscal_year
          AND board_ratio_excluding_overhead IS NOT NULL AND fare_recovery_ratio IS NOT NULL
    );

-- One fixed reporting group for each bus and commuter rail code.
CREATE TABLE line_divisions (
    mode TEXT NOT NULL CHECK (mode IN ('bus','rail')),
    code TEXT NOT NULL,
    division TEXT,
    CHECK ((mode = 'bus' AND division IN ('Northern','Central','Southern'))
        OR (mode = 'rail' AND division IN ('Hoboken','Newark','Atlantic City'))),
    PRIMARY KEY (mode, code)
) WITHOUT ROWID;

-- Light rail observations cover entire systems. Keep their original codes,
-- sources, and reported ratios here without inventing constituent lines.
CREATE TABLE division_totals (
    mode TEXT NOT NULL CHECK (mode IN ('rail', 'bus', 'light_rail')),
    division TEXT NOT NULL,
    fiscal_year INTEGER NOT NULL,
    ridership INTEGER CHECK (ridership >= 0),
    ridership_status TEXT NOT NULL CHECK (ridership_status IN ('reported','sum','estimated','partial','missing')),
    months_covered INTEGER NOT NULL CHECK (months_covered BETWEEN 0 AND 12),
    partial_ridership INTEGER,
    missing_months TEXT,
    lines_with_ridership INTEGER,
    fare_recovery_ratio REAL CHECK (fare_recovery_ratio >= 0),
    division_code TEXT,
    ridership_source TEXT,
    recovery_source TEXT,
    CHECK ((mode = 'light_rail') = (division_code IS NOT NULL)),
    CHECK ((mode = 'light_rail') = (lines_with_ridership IS NULL)),
    CHECK (mode = 'light_rail' OR (ridership IS NOT NULL) = (lines_with_ridership > 0)),
    CHECK ((ridership IS NOT NULL) = (months_covered = 12)),
    CHECK ((missing_months IS NULL) = (months_covered = 12)),
    CHECK ((partial_ridership IS NOT NULL) = (ridership_status = 'partial')),
    PRIMARY KEY (mode, division, fiscal_year)
) WITHOUT ROWID;

-- A NULL division identifies the total for the whole mode.
CREATE VIEW ridership_summaries AS
SELECT mode, NULL AS division, fiscal_year, ridership, ridership_status, months_covered,
       partial_ridership, missing_months, NULL AS lines_with_ridership, fare_recovery_ratio,
       NULL AS division_code, m.board_ratio_excluding_overhead, f.estimated_board_ratio
FROM mode_totals m JOIN mode_fare_recovery f USING (mode, fiscal_year)
UNION ALL
SELECT mode, division, fiscal_year, ridership, ridership_status, months_covered,
       partial_ridership, missing_months, lines_with_ridership, fare_recovery_ratio, division_code, NULL, NULL
FROM division_totals;

-- Each mode at the finest resolution available in the source reports.
CREATE VIEW annual_observations AS
SELECT mode, code, name, fiscal_year, ridership, fare_recovery_ratio, ridership_status,
       months_covered, partial_ridership, missing_months, ridership_source, recovery_source,
       'line' AS level
FROM annual
UNION ALL
SELECT mode, division_code, division, fiscal_year, ridership, fare_recovery_ratio, ridership_status,
       months_covered, partial_ridership, missing_months, ridership_source, recovery_source,
       'division' AS level
FROM division_totals WHERE mode = 'light_rail';

CREATE TABLE annual_reports (
    mode TEXT NOT NULL,
    code TEXT NOT NULL,
    name TEXT NOT NULL,
    fiscal_year INTEGER NOT NULL,
    metric TEXT NOT NULL CHECK (metric IN ('ridership','fare_recovery_ratio')),
    value NUMERIC,
    source TEXT NOT NULL,
    location TEXT NOT NULL,
    note TEXT,
    selected INTEGER NOT NULL CHECK (selected IN (0,1)),
    PRIMARY KEY (mode, code, fiscal_year, metric, source)
) WITHOUT ROWID;

-- Compare one actual budget percentage per service and year with the
-- corresponding June or comparison report. Keep all versions in annual_reports.
CREATE VIEW fare_recovery_comparison AS
WITH budget AS (
    SELECT *, row_number() OVER (
        PARTITION BY mode, code, fiscal_year ORDER BY source DESC
    ) AS priority
    FROM annual_reports
    WHERE metric='fare_recovery_ratio' AND value IS NOT NULL AND source GLOB 'NJT_response_*.pdf'
)
SELECT b.mode, b.code, a.name, b.fiscal_year,
       CASE WHEN d.value IS NULL THEN 'filled'
            WHEN b.value=d.value THEN 'matched' ELSE 'conflict' END AS comparison,
       a.fare_recovery_ratio, b.value AS budget_ratio, b.source AS budget_source,
       b.location AS budget_page, d.value AS detailed_ratio, d.source AS detailed_source,
       d.location AS detailed_page
FROM budget b JOIN annual_observations a USING (mode, code, fiscal_year)
LEFT JOIN annual_reports d ON d.mode=b.mode AND d.code=b.code AND d.fiscal_year=b.fiscal_year
    AND d.metric='fare_recovery_ratio' AND d.selected AND d.source NOT GLOB 'NJT_response_*.pdf'
WHERE b.priority=1;

CREATE TABLE periods (
    mode TEXT NOT NULL,
    code TEXT NOT NULL,
    name TEXT,
    year INTEGER NOT NULL,
    month INTEGER NOT NULL,
    months INTEGER NOT NULL CHECK (months IN (1,3)),
    fiscal_year INTEGER GENERATED ALWAYS AS (year + (month >= 7)) VIRTUAL,
    weekday REAL, saturday REAL, sunday REAL,
    ridership INTEGER,
    source TEXT NOT NULL,
    location TEXT NOT NULL,
    note TEXT,
    selected INTEGER NOT NULL CHECK (selected IN (0,1)),
    PRIMARY KEY (mode, code, year, month, source)
) WITHOUT ROWID;

CREATE VIEW lines AS
SELECT mode, code, name, min(fiscal_year) FILTER (WHERE ridership IS NOT NULL) AS first_full_year,
       max(fiscal_year) FILTER (WHERE ridership IS NOT NULL) AS last_full_year
FROM line_series GROUP BY mode, code, name;

CREATE VIEW missing_dates AS
SELECT mode, code, name, fiscal_year, missing_months, months_covered,
       ridership_status, fare_recovery_ratio IS NULL AS missing_recovery
FROM annual_observations WHERE ridership IS NULL OR fare_recovery_ratio IS NULL;

CREATE VIEW coverage AS
SELECT mode, fiscal_year, count(ridership) AS full_years,
       sum(ridership_status='reported') AS reported,
       sum(ridership_status='estimated') AS estimated,
       sum(ridership_status='partial') AS partial,
       sum(ridership_status='missing') AS missing, count(fare_recovery_ratio) AS ratios
FROM annual_observations GROUP BY mode, fiscal_year;
