"""Read the FY23–24 cross-mode report and the June fiscal YTD reports.

Return each published observation, including repeated years and mode totals.
No annual fare recovery percentage is calculated from line percentages.
"""

import re
from decimal import Decimal
from pathlib import Path

import pdfplumber


# The comparison report uses names where subsequent rail reports use codes.
# Match its exact service labels, including the spelling of CORIDOR.
RAIL = {
    "ATLANTIC CITY": "18000",
    "BOONTON-MONTCLAIR/NEW YORK": "16550",
    "BOONTON-MONTCLAIR-HOBOKEN": "16510/16530",
    "COAST LINE": "13000",
    "GLADSTONE-HOBOKEN/NEW YORK": "16520",
    "MAIN/BERGEN COUNTY": "17510/20",
    "MORRIS & ESSEX": "16500",
    "NORTHEAST CORIDOR": "11000",
    "PASCACK VALLEY": "17500",
    "PORT JERVIS": "17800",
    "RARITAN VALLEY": "15000",
}
LIGHT_RAIL = {
    "HUDSON BERGEN LIGHT RAIL": "HBLR",
    "NEWARK LIGHT RAIL": "NLR",
    "NEWARK LIGHT RAIL/CITY SUBWAY": "NLR",
    "RIVER LINE": "RIVER",
    "SOUTHERN LIGHT RAIL (FORMERLY RIVER LINE)": "RIVER",
}


def _text(row, left=0, right=2000):
    # Keep PDF content order. The ends of some service names overlap the
    # adjacent description on the page, so sorting by x would scramble them.
    return "".join(c["text"] for c in row if left <= c["x0"] < right).strip()


def _observation(mode, code, name, year, metric, cell):
    note = None
    if cell in ("-", ""):
        value = None
        note = "Dash in report." if cell else "Blank in report."
    elif metric == "ridership":
        value = int(cell.replace(",", ""))
    else:
        if not cell.endswith("%") and cell != "0":
            raise ValueError(f"Unexpected recovery ratio {cell!r} for {code}")
        value = float(Decimal(cell.removesuffix("%")) / 100)
    return dict(mode=mode, code=code, name=name, fiscal_year=year, metric=metric,
                value=value, note=note)


def _comparison(rows):
    # Fixed column boundaries (PDF points) keep a blank FY24 cell on bus
    # 353 from shifting FY23 or the signed change into the wrong year.
    for row in rows:
        mode = _text(row, 0, 124).lower().replace(" ", "_")
        if mode not in ("rail", "light_rail", "bus"):
            continue
        if mode == "bus":
            code = _text(row, 124, 218)
            name = _text(row, 218, 345)
        else:
            services = RAIL if mode == "rail" else LIGHT_RAIL
            label = _text(row, 124, 345)
            name = next(s for s in services if label.startswith(s))
            code = services[name]
        current = _observation(mode, code, name, 2024, "ridership", _text(row, 345, 380))
        prior = _observation(mode, code, name, 2023, "ridership", _text(row, 380, 420))
        change = _text(row, 420, 466).replace(",", "").replace("(", "-").rstrip(")")
        # The report treats dashes/blanks as zero for this arithmetic only.
        if (current["value"] or 0) - (prior["value"] or 0) != int(change):
            raise ValueError(f"Yearly change mismatch for {mode} {code}")
        yield prior
        yield current
        yield _observation(mode, code, name, 2024, "fare_recovery_ratio", _text(row, 466))


def _june(rows):
    title = _text(rows[1])
    mode = re.search(r"(LIGHT RAIL|RAIL|BUS) ", title)[1].lower().replace(" ", "_")
    metric = {"RIDERSHIP": "ridership", "RATIO": "fare_recovery_ratio"}[title.split()[-1]]
    header = next(i for i, row in enumerate(rows) if "Jun-" in _text(row))
    years = [2000 + int(y) for y in re.findall(r"Jun-(\d\d)", _text(rows[header]))]
    for row in rows[header + 1:]:
        if _text(row).startswith("Page "):
            continue
        # These spreadsheets were printed with invisible padding characters
        # superimposed on numbers. Remove only whitespace before grouping
        # digits by position, then recover the source label with spaces.
        words = pdfplumber.utils.extract_words([c for c in row if not c["text"].isspace()])
        values = words[-len(years):]
        label = _text(row, 0, values[0]["x0"])
        if label == "TOTALS":
            code, name = "TOTAL", label
        elif mode == "light_rail":
            code, name = LIGHT_RAIL[label.upper()], label
        else:
            code = words[0]["text"]
            name = label.removeprefix(code).strip()
            if mode == "bus":
                name = name.removeprefix(code + " ")
        for year, word in zip(years, values, strict=True):
            yield _observation(mode, code, name, year, metric, word["text"])


def annual(raw: Path):
    """Yield one metric per source, mode, line, and year, including nulls."""
    comparison = raw / "rail-lightrail-bus-ridership-fare-recovery-ratio-FY23-FY24.pdf"
    for path in [comparison, *sorted(raw.glob("FY2[56]*.pdf"))]:
        parse = _comparison if path == comparison else _june
        totals, sums = {}, {}
        with pdfplumber.open(path) as pdf:
            for page in pdf.pages:
                rows = pdfplumber.utils.cluster_objects(page.chars, "top", tolerance=2)
                for record in parse(rows):
                    if parse == _june and record["metric"] == "ridership":
                        year = record["fiscal_year"]
                        if record["code"] == "TOTAL":
                            totals[year] = record["value"]
                        else:
                            sums[year] = sums.get(year, 0) + record["value"]
                    yield dict(record, source=path.name, location=f"p. {page.page_number}")
        if totals != sums:
            raise ValueError(f"{path.name}: line sums {sums} differ from totals {totals}")
