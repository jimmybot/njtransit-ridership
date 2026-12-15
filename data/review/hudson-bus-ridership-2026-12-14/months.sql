-- Fiscal years run from July through June. Each column of estimates uses
-- just one source. The PDF column checks the workbook where both exist.
SELECT w.fiscal_year, w.code AS bus,
       printf('%04d-%02d', w.year, w.month) AS calendar_month,
       w.weekday, w.saturday, w.sunday, w.ridership AS estimated_trips,
       w.location AS workbook_cells, p.ridership AS pdf_estimate,
       p.source AS pdf, p.location AS pdf_page
FROM periods w
LEFT JOIN periods p ON p.mode=w.mode AND p.code=w.code AND p.year=w.year
    AND p.month=w.month AND p.source GLOB 'Average by Month *.pdf'
WHERE w.mode='bus' AND w.code IN ('002','010','022','023','088','119')
    AND w.fiscal_year IN (2021,2022)
    AND w.source='Bus-by-month-private-carrier-2018-2022.xlsx'
ORDER BY w.fiscal_year, w.code, w.year, w.month;
