"""Read private bus route averages and quarterly NJT bus and light rail averages."""

import calendar
from functools import cache
from pathlib import Path

import openpyxl
import pdfplumber
from openpyxl.utils import get_column_letter

PRIVATE_CARRIER_WORKBOOK = "Bus-by-month-private-carrier-2018-2022.xlsx"


@cache
def _day_counts(year, month, months):
    """Count actual calendar days. The records give no holiday service calendar."""
    counts = [0, 0, 0]
    for offset in range(months):
        y, m = divmod(month - 1 + offset, 12)
        for day, weekday in calendar.Calendar().itermonthdays2(year + y, m + 1):
            if day:
                counts[max(0, weekday - 4)] += 1
    return counts


def estimate(year, month, months, weekday, saturday, sunday):
    """Convert three daily averages to estimated trips in the given period."""
    averages = (weekday, saturday, sunday)
    if None in averages:
        return None
    counts = _day_counts(year, month, months)
    return round(sum(n * avg for n, avg in zip(counts, averages)))


def _period(mode, code, name, year, month, months, averages, source, location, note=None):
    weekday, saturday, sunday = averages
    return dict(
        mode=mode, code=code, name=name, year=year, month=month, months=months,
        weekday=weekday, saturday=saturday, sunday=sunday,
        ridership=estimate(year, month, months, *averages),
        source=source, location=location, note=note,
    )


def _quarters(rows, source, sheet=None):
    # Both quarterly tables use merged group names over three day-type columns.
    codes = {"HBLR": "HBLR", "Newark": "NLR", "River Line": "RIVER", "NJT Bus": "TOTAL"}
    mode = "bus" if sheet else "light_rail"
    names = rows[0][2::3]
    expected = ["Average Weekday", "Average Sat", "Average Sun"] * len(names)
    if list(rows[1][2:]) != expected:
        raise ValueError(f"Unexpected quarterly headers in {source}")
    for i, (fy, quarter, *values) in enumerate(rows[2:], 3):
        if not fy or fy.startswith("Note"):
            continue
        # Fiscal Q1 begins the previous July, Q3 begins in January.
        q = int(quarter.removesuffix("Q"))
        year = 2000 + int(fy.removeprefix("FY")) - (q <= 2)
        month = (7, 10, 1, 4)[q - 1]
        location = f"{sheet}!A{i}:E{i}" if sheet else f"p. 1, {fy} {quarter}"
        for j, name in enumerate(names):
            # Some thousands separators have a space before the comma in the PDF.
            averages = [int(str(v).replace(",", "").replace(" ", ""))
                        for v in values[j * 3:j * 3 + 3]]
            yield _period(mode, codes[name], name, year, month, 3, averages, source, location)


def _private_routes(sheet, source):
    year = int(sheet.title[-4:])
    rows = list(sheet.values)
    # A spacer column is missing after Sep 2018. Match by header, not stride.
    for col, title in enumerate(rows[0]):
        if not title:
            continue
        month = list(calendar.month_name).index(title.strip())
        if rows[1][col + 1:col + 4] != ("Weekday", "Saturday", "Sunday"):
            raise ValueError(f"Unexpected headers in {sheet.title} {title}")
        first, last = get_column_letter(col + 1), get_column_letter(col + 4)
        for i, row in enumerate(rows[2:], 3):
            route, *averages = row[col:col + 4]
            if route is None:
                continue
            location = f"{sheet.title}!{first}{i}:{last}{i}"
            note = None
            if year == 2018 and month <= 4:
                note = "Private carrier averages are zero or unusually low through April 2018."
            yield _period("bus", f"{route:03d}", None, year, month, 1, averages,
                          source, location, note)


def periods(raw: Path):
    """Yield observed periods only, retaining the original day-type averages."""
    lrt = raw / "LRT-by-Quarter-FY18-FY23.pdf"
    with pdfplumber.open(lrt) as document:
        yield from _quarters(document.pages[0].extract_table(), lrt.name)

    private = raw / PRIVATE_CARRIER_WORKBOOK
    book = openpyxl.load_workbook(private, read_only=True, data_only=True)
    try:
        for sheet in book:
            if sheet.title == "Bus by Quarter":
                yield from _quarters(list(sheet.values), private.name, sheet.title)
            elif sheet.title.startswith("Bus by Month "):
                yield from _private_routes(sheet, private.name)
    finally:
        book.close()
