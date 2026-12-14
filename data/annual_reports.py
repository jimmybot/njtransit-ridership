"""Read the budget responses, FY23–24 comparison, and June fiscal YTD reports.

Return each published observation, including repeated years and mode totals.
No annual fare recovery percentage is calculated from line percentages.
"""

import csv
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
    if cell == "(contracted)":
        value = None
        note = "Contracted service. No ratio reported."
    elif cell in ("-", "- - -", ""):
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


def board_actuals(raw, transcription):
    """Read the reviewed KPI cells separately from the June TOTAL observations."""
    checked = set()
    with transcription.open(encoding="utf-8", newline="") as source:
        for row in csv.DictReader(source):
            name, page = row["board_pdf"], int(row["pdf_page"])
            if (name, page) not in checked:
                # Two of the four tables are scans. Require a readable source page
                # even when the percentages cannot be extracted from its text.
                with pdfplumber.open(raw / "board-fare-recovery" / name, pages=[page]) as pdf:
                    if not pdf.pages or not (pdf.pages[0].images or pdf.pages[0].chars):
                        raise ValueError(f"Missing board KPI table in {name} p. {page}")
                checked.add((name, page))
            for mode in ("bus", "rail", "light_rail"):
                cell = row[mode]
                if not re.fullmatch(r"\d+\.\d%", cell):
                    raise ValueError(f"Invalid {mode} percentage in {name} p. {page}: {cell}")
                yield dict(mode=mode, fiscal_year=int(row["fiscal_year"]),
                           ratio=float(Decimal(cell[:-1]) / 100), board_pdf=name, pdf_page=page)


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


# The budget tables combine Gladstone with Morristown and both Montclair
# terminals. Keep these totals separate from the later line-level codes.
APPENDIX_RAIL = {
    "Northeast Corridor": "11000",
    "Coast Line": "13000",
    "Raritan Valley": "15000",
    "Morris & Essex": "MNE-ALL",
    "Montclair-Boonton": "MOBO-ALL",
    "Main Line Bergen County": "17510/20",
    "Pascack Valley": "17500",
    "Atlantic City": "18000",
}

# Each page range has two sets of column edges in PDF points. The first
# spans service, description, and trips. The second spans recovery ratios.
# Both stop at the left edge of the projection, skipping the change columns.
# The FY2023 table has an empty FY18 heading before its three actuals.
BUDGET_APPENDICES = {
    2022: (19, 23, (80, 155, 316, 354, 395, 435), (599, 635, 669, 702)),
    2023: (15, 18, (63, 130, 280, 315, 355, 395), (592, 632, 671, 711)),
    2025: (32, 34, (37, 90, 218, 244, 275, 305), (457, 487, 517, 547)),
    2026: (35, 37, (68, 119, 202, 227, 255, 284), (428, 457, 485, 514)),
    2027: (33, 34, (68, 114, 218, 242, 269, 296), (431, 458, 485, 512)),
}


def _budget_actuals(raw):
    """Read actual trips and recovery ratios for the three completed years."""
    for budget, (first, last, edges, ratios) in BUDGET_APPENDICES.items():
        path = raw / f"NJT_response_{budget}.pdf"
        with pdfplumber.open(path) as pdf:
            for page in pdf.pages[first - 1:last]:
                for row in pdfplumber.utils.cluster_objects(page.chars, "top", tolerance=2):
                    mode = _text(row, 0, edges[0])
                    if mode.startswith("Bus"):  # Includes contracted service marked Bus ( c ).
                        mode = "bus"
                    elif mode in ("Rail", "Light Rail"):
                        mode = mode.lower().replace(" ", "_")
                    else:
                        continue
                    service, description, *cells = [_text(row, a, b) for a, b in zip(edges, edges[1:])]
                    if mode == "rail":
                        code = APPENDIX_RAIL[service]
                    elif mode == "light_rail":
                        # The FY2026 response clips the final letter of "Rail".
                        label = re.sub(r" RAI$", " RAIL", service.upper())
                        code = LIGHT_RAIL[label]
                    elif service.isdigit():
                        code = service.zfill(3)
                    else:
                        raise ValueError(f"Invalid bus number {service} in {path.name}")
                    name = description if mode == "bus" else service
                    if not name or not all(re.fullmatch(r"[\d,]+", v) for v in cells):
                        raise ValueError(f"Check {path.name} p. {page.page_number}: {_text(row)}")
                    # A spaced dash occupies one cell. Reading by position also
                    # keeps empty ratio cells from shifting the remaining years.
                    recovery = [_text(row, a, b) for a, b in zip(ratios, ratios[1:])]
                    for metric, values in (("ridership", cells), ("fare_recovery_ratio", recovery)):
                        for year, cell in enumerate(values, budget - 4):
                            record = _observation(mode, code, name, year, metric, cell)
                            yield dict(record, source=path.name, location=f"p. {page.page_number}")


def annual(raw: Path):
    """Yield one metric per source, mode, line, and year, including nulls."""
    # Load these first so existing line labels still come from the June reports.
    yield from _budget_actuals(raw)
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
