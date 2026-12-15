# Route 131 and school service numbers

The [All Schedules snapshot](../../raw/bus-names-2026-12-13/all-schedules.html.gz) supports the five existing [full names](../../../explorer/src/lib/bus-names.json). This review checks their meaning. It changes no labels, route IDs, or counts.

## Why Freehold appears on 131

NJ Transit calls 131 **Sayreville – New York** in its [New York bus list](../../raw/route-references-2026-12-14/new-york-bus.html.gz), [budget response, p. 33](../../raw/NJT_response_2027.pdf#page=33), and [131/135 timetable map, p. 2](../../raw/bus-route-check-2026-12-14/T1131.pdf#page=2). The same map labels 135 **Freehold – Matawan – New York**. Both numbers point to one timetable in [NJ Transit’s GIS lookup](../../raw/route-references-2026-12-14/bus-lines.json), records 201 and 204.

On [p. 1 of the July 1, 2026 timetable](../../raw/bus-route-check-2026-12-14/T1131.pdf#page=1), count only the rows numbered 131 in the weekday departures from New York. Five of 12 have an asterisk indicating combined 131/135 routing. Those trips continue through Sayreville to Route 79 at Hance Boulevard in Freehold. The printed destination sign mentions Freehold Center, but the timetable stops and feed end at Hance Boulevard. All 12 New York-bound 131 trips start in Sayreville. Keep Freehold searchable through the ridership report’s original description.

## Numbers in parentheses

The [FY2026 bus report](../../raw/FY26%20%20FY25%20RIDERSHIP%20-%20BUS.pdf) puts these numbers in the description column. They identify associated services. The report supplies no separate ridership rows for the five numbers and does not explain how the agency counted school trips.

| Report page | Route and full name | Parentheses | Evidence |
| --- | --- | --- | --- |
| 1 | 034 Market Street | 372 | All Schedules lists 372 as Bloomfield seasonal service. The feed has a 34S trip to Bloomfield High School. See the [34 map, p. 1](../../raw/bus-route-check-2026-12-14/T0034.pdf#page=1) for the regular route. |
| 4 | 163 Ridgewood – New York | 364 | All Schedules lists 364 as Ridgewood–Paramus seasonal service. The feed lists 163S trips in Ridgewood. The [weekday S1 and S2 notes, p. 1](../../raw/bus-route-check-2026-12-14/T1162.pdf#page=1) describe trips serving George Washington Middle School. |
| 6 | 704 Paterson – Willowbrook Mall | 365 and 397 | The [704 weekday tables, pp. 1–2](../../raw/bus-route-check-2026-12-14/T0704.pdf) mark school-season trips with S. The feed includes a 704S destination sign. |
| 6 | 712 Hackensack – Paterson – Willowbrook Mall | 366 | The [712 weekday table, p. 1](../../raw/bus-route-check-2026-12-14/T0712.pdf#page=1) uses the same school-season notation. The feed includes 712S destination signs. |

The [archived 300-series route history](../../raw/route-references-2026-12-14/routes-300-399.html.gz) lists 365, 366, and 397 as discontinued school services. These three numbers are absent from the December All Schedules list. The current timetables do not establish when those numbers stopped being used or which current trips correspond to them. The parenthetical numbers are useful search terms. There is no evidence here that the main routes were renumbered.

## Reproduce the schedule check

Use the [December 8 NJ Transit bus feed](../../raw/bus-route-check-2026-12-14/bus_data.zip) and the [source inventory](../../raw/sources.csv). In `calendar_dates.txt`, select `date=20261215` and `exception_type=1` for a regular Tuesday. Join `trips.txt` on `service_id` and `routes.txt` on `route_id`. Use `route_short_name` for the public number. The numeric `route_id` is a key internal to this feed. Join `stop_times.txt` on `trip_id` and `stops.txt` on `stop_id`. Order by numeric `stop_sequence` to verify each terminal.

- 131 trips 5683–5694 go to New York. Trips 5695–5701 terminate in Sayreville, and 5702–5706 continue to Freehold.
- 34S and 163S appear in `route_short_name` for trip 16747 and trips 8701–8704, respectively. Use the route field for the Bloomfield High School trip. The regular 34 also has 66 trips with a `34S NEWARK SOUTH STREET` destination sign that day.
- 704S and 712S appear in `trip_headsign` for trip 25568 and trips 26143–26144, respectively. Their `route_short_name` values are 704 and 712.
