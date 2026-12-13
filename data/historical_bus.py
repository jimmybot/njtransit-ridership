"""Read the bus route averages from paginated, calendar-year spreadsheets."""

from bisect import bisect
from collections import defaultdict
from pathlib import Path

import pdfplumber

from other_history import estimate


# Each band of pages is a strip of a single wide worksheet. The first
# column of the strip can be a continuation of a month on a previous strip.
# (pages per vertical strip, zero-based starting columns of the strips)
_LAYOUT = {
    2018: (7, (0, 14, 29, 44)),
    2019: (7, (0, 19, 38, 57)),
    2020: (8, (0, 20, 40)),
    2021: (8, (0, 19, 38, 57)),
    2022: (7, (0, 19, 38)),
}


def _rows(path, year):
    """Reunite each route/month with its day types, including split pages."""
    pages_per_strip, starts = _LAYOUT[year]
    rows = defaultdict(lambda: [""] * 4)
    pages = defaultdict(set)
    with pdfplumber.open(path) as doc:
        for i, page in enumerate(doc.pages):
            strip, sheet_page = divmod(i, pages_per_strip)
            # Narrow rectangles are the gridlines. Use individual glyphs
            # because the original PDF inserts spaces inside some numbers.
            xs = sorted(r["x0"] for r in page.rects if r["width"] < 0.2)
            ys = sorted(r["top"] for r in page.rects if r["height"] < 0.2)
            for char in page.chars:
                value = char["text"].strip()
                if not value:
                    continue
                row = bisect(ys, char["top"])
                if sheet_page == 0 and row < 2:
                    continue  # month and day-type headers
                column = starts[strip] + bisect(xs, char["x0"])
                month, field = divmod(column, 5)  # four cells + a spacer
                if field == 4 or month >= 12:
                    raise ValueError(f"Unexpected cell in {path.name} p. {i + 1}")
                key = month + 1, sheet_page, row
                rows[key][field] += value
                pages[key].add(i + 1)
            page.close()
    for key in sorted(rows):
        yield key[0], rows[key], pages[key]


def _average(value):
    # As in spreadsheet accounting format, a dash indicates zero. A blank
    # is a missing observation and must not contribute to the annual sum.
    if not value:
        return None
    return 0 if value == "-" else float(value.replace(",", ""))


def periods(raw: Path):
    """Yield one row per reported route and month, with estimated trip counts."""
    for year in _LAYOUT:
        path = raw / f"Average by Month {year}.pdf"
        observations = {}
        for month, (route, *cells), pages in _rows(path, year):
            if not route.isdigit() or len(route) > 3:
                raise ValueError(f"Invalid route in {path.name} on pages {pages}")
            key = month, route
            if key in observations:
                # Routes 871–875 and 880 repeat in October 2019 and 2020.
                previous, previous_pages = observations[key]
                if previous != cells:
                    raise ValueError(f"Conflicting bus averages for {route}, {year}-{month}")
                previous_pages.update(pages)
            else:
                observations[key] = cells, pages

        for (month, route), (cells, pages) in observations.items():
            averages = [_average(value) for value in cells]
            location = ("p. " if len(pages) == 1 else "pp. ") + ", ".join(
                map(str, sorted(pages))
            )
            yield {
                "mode": "bus",
                "code": route.zfill(3),
                "name": None,
                "year": year,
                "month": month,
                "months": 1,
                "weekday": averages[0],
                "saturday": averages[1],
                "sunday": averages[2],
                "ridership": estimate(year, month, 1, *averages),
                "source": path.name,
                "location": location,
                "note": "Missing daily averages" if None in averages else None,
            }
