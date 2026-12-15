"""Build the NJ Transit fiscal year database from the local public records."""
from collections import defaultdict
import csv
from pathlib import Path
import sqlite3
import tempfile

import annual_reports
import historical_bus
import other_history

BASE = Path(__file__).resolve().parent
RAW = BASE / "raw"
OUTPUT = BASE / "derived" / "njtransit.sqlite"
DIVISIONS = OUTPUT.with_name("divisions.csv")
SUMMARIES = OUTPUT.with_name("ridership_summaries.csv")
RECOVERY = OUTPUT.with_name("fare_recovery_comparison.csv")
MODE_RECOVERY = BASE / "review" / "mode-fare-recovery" / "comparison.csv"
HUDSON_REVIEW = BASE / "review" / "hudson-bus-ridership-2026-12-14"
YEARS = range(2018, 2027)

# See review/hudson-bus-ridership-2026-12-14. Limit the exception to the
# reviewed budget editions so a future corrected annual count can supersede it.
HUDSON_MONTHLY = {
    (code, fy) for code in ("002", "010", "022", "023", "088", "119") for fy in (2021, 2022)
}

# Stable display names across reports. The original labels are in annual_reports.
NAMES = {
    "11000": "Northeast Corridor",
    "13000": "North Jersey Coast Line",
    "15000": "Raritan Valley",
    "16500": "Morristown / Morris & Essex",
    "16510/16530": "Montclair-Boonton to Hoboken",
    "16520": "Gladstone Branch",
    "16550": "Montclair-Boonton to New York",
    "17500": "Pascack Valley",
    "17510/20": "Main / Bergen County",
    "17800": "Port Jervis",
    "18000": "Atlantic City",
    "MNE-ALL": "Morris & Essex with Gladstone",
    "MOBO-ALL": "Montclair-Boonton (both terminals)",
    "HBLR": "Hudson-Bergen Light Rail",
    "NLR": "Newark Light Rail",
    "RIVER": "Southern Light Rail (River LINE)",
}


def select_one(rows, keys, priority):
    """Mark the preferred observation and keep all versions for auditing."""
    groups = defaultdict(list)
    for row in rows:
        groups[tuple(row[k] for k in keys)].append(row)
    for key, versions in groups.items():
        preferred = max(versions, key=priority)
        for row in versions:
            row["selected"] = int(row is preferred)
        yield key, preferred


def insert(db, table, records):
    columns = list(records[0])
    parameters = ", ".join(":" + k for k in columns)
    db.executemany(f"INSERT INTO {table} ({', '.join(columns)}) VALUES ({parameters})", records)


def month_keys(fy):
    return [f"{fy - (m >= 7)}-{m:02}" for m in (7, 8, 9, 10, 11, 12, 1, 2, 3, 4, 5, 6)]


def summarize(mode, code, fy, reports, periods):
    trips = reports.get((mode, code, fy, "ridership"))
    ratio = reports.get((mode, code, fy, "fare_recovery_ratio"))
    result = dict(
        mode=mode, fiscal_year=fy, ridership=None,
        fare_recovery_ratio=ratio["value"] if ratio else None,
        ridership_status="missing", months_covered=0, partial_ridership=None,
        missing_months=None, ridership_source=None, recovery_source=ratio["source"] if ratio else None,
    )
    if trips and trips["value"] is not None:
        result.update(ridership=trips["value"], ridership_status="reported",
                      months_covered=12, ridership_source=trips["source"])
        return result

    if mode == "bus" and (code, fy) in HUDSON_MONTHLY:
        if len(periods) != 12 or any(
            r["source"] != other_history.PRIVATE_CARRIER_WORKBOOK or r["months"] != 1
            or not r["ridership"] for r in periods
        ):
            raise ValueError(f"Expected 12 private-carrier months for bus {code} FY{fy}")

    # No extrapolation. Keep any observed subtotal outside the annual field.
    months = set()
    sources = set()
    subtotal = 0
    for row in periods:
        if row["ridership"] is None:
            continue
        for month in range(row["month"], row["month"] + row["months"]):
            key = f"{row['year']}-{month:02}"
            if key in months or key not in month_keys(fy):
                raise ValueError(f"Unexpected period {mode} {code} {key}")
            months.add(key)
        subtotal += row["ridership"]
        sources.add(row["source"])
    # A run of accounting dashes can also produce a zero subtotal. Keep the
    # individual months for review, including zero months in a positive year.
    if mode == "bus" and code != "TOTAL" and subtotal == 0:
        result["missing_months"] = ",".join(month_keys(fy))
        return result
    result.update(months_covered=len(months), ridership_source=" | ".join(sorted(sources)) or None)
    if len(months) == 12:
        result.update(ridership=subtotal, ridership_status="estimated")
    else:
        result["missing_months"] = ",".join(k for k in month_keys(fy) if k not in months)
        if months:
            result.update(partial_ridership=subtotal, ridership_status="partial")
    return result


def build_line_divisions(db, annual):
    """Use one assignment per line for all dates, even when garages share trips."""
    with DIVISIONS.open(encoding="utf-8", newline="") as source:
        db.executemany("""
            INSERT INTO line_divisions (mode, code, division)
            VALUES (:mode, :code, nullif(:division, ''))
        """, csv.DictReader(source))
    mapping = {(m, c): d for m, c, d in db.execute("SELECT mode, code, division FROM line_divisions")}
    expected = {(r["mode"], r["code"]) for r in annual}
    if mapping.keys() != expected:
        raise ValueError(f"Check division lookup for {sorted(mapping.keys() ^ expected)}")
    groups = defaultdict(list)
    for row in annual:
        mode, code = row["mode"], row["code"]
        division = mapping[mode, code]
        if division is None:
            # Four unidentified historical IDs have no usable trip counts.
            if row["ridership"] is not None or row["partial_ridership"]:
                raise ValueError(f"Unassigned line with ridership: {mode} {code}")
            continue
        groups[mode, division, row["fiscal_year"]].append(row)

    totals = []
    for (mode, division, fy), rows in groups.items():
        full = [r for r in rows if r["ridership"] is not None]
        total = dict(mode=mode, division=division, fiscal_year=fy,
                     lines_with_ridership=len(full), ridership=None, partial_ridership=None,
                     months_covered=12, missing_months=None, ridership_status="missing")
        if full:
            estimated = any(r["ridership_status"] == "estimated" for r in full)
            total.update(ridership=sum(r["ridership"] for r in full),
                         ridership_status="estimated" if estimated else "sum")
        else:
            # Keep the observed subtotal separate. A month is missing for the
            # division only if no member line has an observation that month.
            missing = set(month_keys(fy))
            for r in rows:
                missing.intersection_update(r["missing_months"].split(","))
            total.update(months_covered=12 - len(missing), missing_months=",".join(sorted(missing)) or None)
            if total["months_covered"]:
                total.update(ridership_status="partial",
                             partial_ridership=sum(r["partial_ridership"] or 0 for r in rows))
        totals.append(total)
    insert(db, "division_totals", totals)


def bus_count_exclusion(row):
    """Explain why a bus count is ineligible before ranking annual sources."""
    if row["mode"] != "bus" or row["metric"] != "ridership" or row["code"] == "TOTAL":
        return None
    # A zero can precede service or conflict with a positive count elsewhere.
    if row["value"] == 0:
        return "Zero bus trips excluded from annual counts. Service or coverage uncertain."
    if ((row["code"], row["fiscal_year"]) in HUDSON_MONTHLY
            and row["source"] in {"NJT_response_2023.pdf", "NJT_response_2025.pdf",
                                  "NJT_response_2026.pdf"}):
        return "Budget count conflicts with 12 months of private-carrier averages."
    if (row["fiscal_year"] == 2023 and row["code"] in ("022", "023")
            and row["source"] in {"NJT_response_2025.pdf", "NJT_response_2026.pdf",
                                  "NJT_response_2027.pdf"}):
        return "FY2023–24 comparison used after reviewing the FY2023 budget discrepancy."
    return None


def select_annual_reports(reports):
    """Keep the two rail ridership breakdowns separate. Select ratios independently."""
    detailed_rail = {
        r["fiscal_year"] for r in reports
        if r["mode"] == "rail" and r["metric"] == "ridership" and r["code"] != "TOTAL"
        and not r["source"].startswith("NJT_response_") and r["value"] is not None
    }
    candidates = []
    for row in reports:
        if reason := bus_count_exclusion(row):
            row["selected"] = 0
            row["note"] = reason
        elif (row["mode"] == "rail" and row["metric"] == "ridership"
                and row["fiscal_year"] in detailed_rail
                and row["source"].startswith("NJT_response_")):
            row["selected"] = 0
            row["note"] = "Detailed rail report used for this year."
        else:
            candidates.append(row)

    def priority(row):
        # Only bus trips favor the broader coverage of the budget responses.
        # For every ratio, fill gaps after the June and comparison reports.
        source = row["source"]
        prefer_budget = row["mode"] == "bus" and row["metric"] == "ridership"
        return (row["value"] is not None, source.startswith("NJT_response_") == prefer_budget,
                source.startswith("FY26"), source.startswith("FY25"), source)

    return dict(select_one(candidates, ("mode", "code", "fiscal_year", "metric"), priority))


def build(db):
    reports = list(annual_reports.annual(RAW))
    history = [*historical_bus.periods(RAW), *other_history.periods(RAW)]
    files = {r["source"] for r in reports + history}
    unused = {p.name for p in RAW.iterdir() if p.suffix.lower() in (".pdf", ".xlsx")} - files
    if unused:
        raise ValueError(f"Unprocessed sources: {sorted(unused)}")

    chosen = select_annual_reports(reports)
    periods = defaultdict(list)
    for (mode, code, year, month), row in select_one(
        history, ("mode", "code", "year", "month"),
        lambda r: (r["ridership"] is not None, r["source"].endswith(".xlsx"))
    ):
        periods[mode, code, year + (month >= 7)].append(row)

    db.executescript((BASE / "schema.sql").read_text())
    insert(db, "annual_reports", reports)
    insert(db, "periods", history)

    labels = {(r["mode"], r["code"]): r["name"] for r in history + reports}
    annual = []
    light_rail = []
    totals = []
    for mode, code in sorted(labels):
        if code == "TOTAL":
            continue
        name = NAMES.get(code) or labels[mode, code] or f"Route {code}"
        for fy in YEARS:
            values = summarize(mode, code, fy, chosen, periods[mode, code, fy])
            if mode == "light_rail":
                # Each source code represents a whole system, including its fare ratio.
                light_rail.append(dict(division_code=code, division=name, **values))
            else:
                annual.append(dict(code=code, name=name, **values))
    insert(db, "annual", annual)
    insert(db, "division_totals", light_rail)
    build_line_divisions(db, annual)

    bus_years = {r["fiscal_year"] for r in reports
                 if r["mode"] == "bus" and r["source"].startswith("NJT_response_")}
    for mode in ("bus", "rail", "light_rail"):
        observations = light_rail if mode == "light_rail" else annual
        for fy in YEARS:
            total = summarize(mode, "TOTAL", fy, chosen, periods[mode, "TOTAL", fy])
            # Include contract routes in bus totals for years the appendices
            # cover. Never add a route to a published total or combine ratios.
            if (mode == "bus" and fy in bus_years) or total["ridership"] is None:
                rows = [r for r in observations if r["mode"] == mode and r["fiscal_year"] == fy
                        and r["ridership"] is not None]
                if rows:
                    estimated = any(r["ridership_status"] == "estimated" for r in rows)
                    total.update(ridership=sum(r["ridership"] for r in rows),
                                 ridership_status="estimated" if estimated else "sum",
                                 months_covered=12, partial_ridership=None, missing_months=None,
                                 ridership_source="Sum of light rail divisions" if mode == "light_rail"
                                 else "Sum of available line values")
            totals.append(total)
    insert(db, "mode_totals", totals)
    for record in annual_reports.board_actuals(RAW, MODE_RECOVERY.with_name("board_actuals.csv")):
        updated = db.execute("""
            UPDATE mode_totals
            SET board_ratio_excluding_overhead=:ratio, board_pdf=:board_pdf, pdf_page=:pdf_page
            WHERE mode=:mode AND fiscal_year=:fiscal_year AND board_pdf IS NULL
        """, record)
        if updated.rowcount != 1:
            raise ValueError(f"Duplicate or unexpected board observation: {record}")
    db.commit()


def main():
    OUTPUT.parent.mkdir(exist_ok=True)
    with sqlite3.connect(":memory:") as db:
        build(db)
        if db.execute("PRAGMA integrity_check").fetchone() != ("ok",):
            raise ValueError("Database integrity check failed")
        with tempfile.TemporaryDirectory(dir=OUTPUT.parent) as folder:
            temp = Path(folder) / OUTPUT.name
            target = sqlite3.connect(temp)
            db.backup(target)
            target.close()
            exports = {
                SUMMARIES: "SELECT * FROM ridership_summaries ORDER BY mode, division, fiscal_year",
                RECOVERY: "SELECT * FROM fare_recovery_comparison ORDER BY comparison, fiscal_year, mode, code",
                MODE_RECOVERY: "SELECT * FROM mode_fare_recovery ORDER BY fiscal_year, mode",
                HUDSON_REVIEW / "months.csv": (HUDSON_REVIEW / "months.sql").read_text(),
            }
            for path, query in exports.items():
                with (Path(folder) / path.name).open("w", encoding="utf-8", newline="") as dest:
                    writer = csv.writer(dest, lineterminator="\n")
                    rows = db.execute(query)
                    writer.writerow([col[0] for col in rows.description])
                    writer.writerows(rows)
            temp.replace(OUTPUT)
            for path in exports:
                (Path(folder) / path.name).replace(path)
        print(OUTPUT)
        print(SUMMARIES)
        print(RECOVERY)
        print(MODE_RECOVERY)
        print(HUDSON_REVIEW / "months.csv")
        print("mode, fiscal year, full years, reported, estimated, partial, missing, ratios")
        for row in db.execute("SELECT * FROM coverage ORDER BY mode, fiscal_year"):
            print(*row)


if __name__ == "__main__":
    main()
