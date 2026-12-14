"""Replay the reviewed NJ Transit All Schedules labels without downloading new data."""

import argparse
import ast
from collections import Counter, defaultdict
import csv
import gzip
import hashlib
import io
import json
from pathlib import Path


DATA = Path(__file__).resolve().parent
REVIEW = DATA / "review" / "bus-names-2026-12-13"
RAW = DATA / "raw" / REVIEW.name
LIB = DATA.parent / "explorer" / "src" / "lib"
DIVISIONS = DATA / "derived" / "divisions.csv"
FULL_NAMES = LIB / "bus-names.json"
PICKER = LIB / "transit.ts"


def snapshot(filename):
    return json.loads((REVIEW / filename).read_text(encoding="utf-8"))


def by_code(records):
    names = defaultdict(list)
    for record in records:
        names[record["id"].zfill(3)].append(record["name"])
    return names


def reviewed_rows():
    proposal = snapshot("proposed-changes.json")
    page = gzip.decompress((RAW / "all-schedules.html.gz").read_bytes())
    if hashlib.sha256(page).hexdigest() != proposal["metadata"]["source_sha256"]:
        raise ValueError("All Schedules snapshot checksum mismatch")

    # Nuxt stores references as indices into one array. Keep duplicate IDs in order.
    payload = page.split(b'id="__NUXT_DATA__">', 1)[1].split(b"</script>", 1)[0]
    values = json.loads(payload)
    (routes,) = (item for item in values if isinstance(item, dict) and "busRoutes" in item)
    embedded = [
        {key: values[index] for key, index in values[ref].items()}
        for ref in values[routes["busRoutes"]]
    ]
    if embedded != snapshot("bus-routes.json"):
        raise ValueError("Embedded bus routes differ from the saved extract")

    # Titles were captured separately. Check the numeric schedule IDs and repeats.
    titles = json.loads((RAW / "timetable-titles.json").read_text(encoding="utf-8"))
    numbers = (values[values[ref]["bus_number"]] for ref in values[routes["busSchedules"]])
    if Counter(n for n in numbers if n.isdigit()) != Counter(t["id"] for t in titles):
        raise ValueError("Numeric timetable IDs differ from the saved page")

    names, headings = by_code(embedded), by_code(titles)
    comparison = snapshot("comparison.json")["rows"]
    for row in comparison:
        code = row["code"]
        if row["busRoutes"] != names[code] or row["timetable_titles"] != headings[code]:
            raise ValueError(f"Unverified schedule match for bus {code}")

    rows = proposal["rows"]
    if rows != [r for r in comparison if r["decision"] in ("rename", "picker")]:
        raise ValueError("Proposed edits differ from the reviewed comparison")
    counts = Counter(r["decision"] for r in rows)
    if counts != {"rename": 19, "picker": 10} or len({r["code"] for r in rows}) != 29:
        raise ValueError("Expected 19 full names and 10 picker-only edits")
    return rows


def update(mapping, key, row, field):
    before, after = row["before"][field], row["after"][field]
    if mapping.get(key) not in (before, after):
        raise ValueError(f"Unexpected {field} for bus {row['code']}. Review it before replacing.")
    mapping[key] = after


def picker_entries(picker):
    entries = ",\n".join(f"\t{code!r}: {name!r}" for code, name in sorted(picker.items()))
    return "{\n" + entries


def render(original):
    reader = csv.DictReader(io.StringIO(original[DIVISIONS]))
    records = list(reader)
    buses = {r["code"]: r for r in records if r["mode"] == "bus"}
    if len(buses) != sum(r["mode"] == "bus" for r in records):
        raise ValueError("Duplicate bus code in divisions.csv")
    full = json.loads(original[FULL_NAMES])

    # Only the simple string lookup is generated. Leave the explorer logic alone.
    prefix, marker, rest = original[PICKER].partition("const names: Record<string, string> = ")
    body, end, suffix = rest.partition("\n};")
    if not marker or not end:
        raise ValueError("Cannot find the picker name lookup")
    picker = ast.literal_eval(body + "}")
    if picker_entries(picker) != body:
        raise ValueError("Cannot safely rewrite the picker lookup in this format")

    for row in reviewed_rows():
        code = row["code"]
        if code not in buses:
            raise ValueError(f"Missing bus {code} in divisions.csv")
        if row["decision"] == "rename":
            update(full, code, row, "tooltip_entry")
            update(buses[code], "name", row, "division_lookup_name")
        elif (full.get(code) != row["after"]["tooltip_entry"]
              or buses[code]["name"] != row["after"]["division_lookup_name"]):
            raise ValueError(f"Full name changed outside the picker review for bus {code}")
        # Without a picker override, the explorer derives a label from the report.
        picker.setdefault(code, row["before"]["picker"])
        update(picker, code, row, "picker")

    output = io.StringIO()
    writer = csv.DictWriter(output, fieldnames=reader.fieldnames, lineterminator="\n")
    writer.writeheader()
    writer.writerows(records)
    return {
        DIVISIONS: output.getvalue(),
        FULL_NAMES: json.dumps(full, ensure_ascii=False, indent="\t", sort_keys=True) + "\n",
        PICKER: prefix + marker + picker_entries(picker) + end + suffix,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="Fail on pending edits without writing")
    args = parser.parse_args()
    original = {p: p.read_text(encoding="utf-8") for p in (DIVISIONS, FULL_NAMES, PICKER)}
    expected = render(original)
    pending = [p for p in expected if expected[p] != original[p]]
    for path in pending:
        if not args.check:
            path.write_text(expected[path], encoding="utf-8")
        print("Would update" if args.check else "Updated", path.relative_to(DATA.parent))
    if args.check and pending:
        return 1
    print("Verified All Schedules and 29 picker labels, including 19 full names.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
