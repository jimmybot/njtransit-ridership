# NJ Transit bus, rail, and light rail divisions

The December 2026 classification applies to every fiscal year. **Greenville and Meadowlands both belong to Northern.** A route shared by multiple garages counts once. The groups below follow the [NJ Transit ridership report, p. 13](https://content.njtransit.com/sites/default/files/board/Committee%20Agendas/Administration/NJT-12-02-2026-Administration-Committee-Meeting-Agenda.pdf#page=13).

[CSV lookup](divisions.csv) · [FY2026 ridership shares](#fy2026-ridership-shares) · [Bus divisions](#bus-divisions) · [Rail divisions](#rail-divisions) · [Light rail divisions](#light-rail-divisions) · [Historical codes](#historical-codes)

Join `divisions.csv` to the `annual` table in [njtransit.sqlite](njtransit.sqlite) on **`(mode, code)`**. Read both columns as text to preserve leading zeros and slashes. Each key appears once, with no date field. The lookup covers all 333 bus codes, 11 detailed commuter rail codes, and two combined rail groups. For light rail, use the system figures directly in `division_totals`.

## FY2026 ridership shares

Each share is the division’s passenger trips divided by all trips on the same mode in [FY2026](ridership_summaries.csv), rounded to one decimal place. Atlantic City counts as its own rail division here, so Newark excludes the Atlantic City Line. Light rail is separate from commuter rail.

| Mode | Division | Passenger trips | Share of mode |
| --- | --- | ---: | ---: |
| Bus | Northern | 64,703,882 | 49.7% |
| Bus | Central | 53,034,425 | 40.7% |
| Bus | Southern | 12,486,963 | 9.6% |
| **Bus** | **Total** | **130,225,270** | **100.0%** |
| Rail | Newark | 38,127,327 | 60.4% |
| Rail | Hoboken | 24,485,715 | 38.8% |
| Rail | Atlantic City | 500,686 | 0.8% |
| **Rail** | **Total** | **63,113,728** | **100.0%** |
| Light rail | Hudson-Bergen Light Rail | 15,992,819 | 70.4% |
| Light rail | Newark Light Rail | 5,052,624 | 22.2% |
| Light rail | Southern Light Rail (River LINE) | 1,670,998 | 7.4% |
| **Light rail** | **Total** | **22,716,441** | **100.0%** |

## Bus divisions

| Division | Routes with annual figures | No annual figure | All codes |
| --- | ---: | ---: | ---: |
| [Northern](#northern) | 96 | 8 | 104 |
| [Central](#central) | 100 | 17 | 117 |
| [Southern](#southern) | 70 | 38 | 108 |
| [Unidentified](#unidentified-codes) | 0 | 4 | 4 |
| **Total** | **266** | **67** | **333** |

Routes 307, 318, 460, 655, and 879 have only [zeros or gaps in the annual reports](README.md#zero-bus-trip-counts). Their assignments remain in the lookup. None contributes to an annual total.

The [December 2026 garage report, p. 15](https://content.njtransit.com/sites/default/files/board/edreport/edreport-December-20261.pdf#page=15) sets the division for each listed garage. The [public garage roster](https://en.wikipedia.org/wiki/NJ_Transit_Bus_Operations#Divisions_and_facilities) supplies route numbers. Where the two disagree on Greenville, this lookup uses NJ Transit’s classification. The tables list a representative garage or service area for each route. The CSV uses [the explorer’s route names](../../explorer/src/lib/bus-names.json) where available. The [All Schedules update](README.md#bus-route-names) changed 19 bus names without affecting division assignments or ridership shares.

In the `basis` column, `garage` means the listed garages fall in one division. A `shared` route has garages in multiple divisions. Assigning all its trips to one group can produce different totals from NJ Transit's reports. The [historical codes](#historical-codes) section explains the other labels and lists 35 codes grouped by number alone.

### Northern

| Garage or service | Bus codes | Basis |
| --- | --- | --- |
| Greenville | 006, 012, 016, 080, 081, 087, 120 | garage |
| Greenville and Meadowlands | 010, 119, 126 | shared |
| Meadowlands | 022, 023, 082, 083, 084, 085, 086, 088, 089, 121, 122, 123, 124, 125, 129, 181, 188, 190, 320, 329 | garage |
| Meadowlands and other divisions | 128, 158, 321, 353, 355 | shared |
| Fairview and other Northern garages | 153, 154, 156, 159 | garage |
| Market Street | 072, 074, 171, 175, 178, 182, 186, 703, 704, 712, 770 | garage |
| Oradell | 127, 144, 162, 163, 164, 166 | garage |
| Westwood | 155, 157, 165, 167, 168, 177 | garage |
| Wayne | 101, 105, 145, 148, 151, 160, 161, 191, 192, 193, 194, 195, 196, 197, 198, 199, 324 | garage |
| Passaic County contracts | 702, 705, 707, 709, 722, 744, 746, 748, 758 | area |
| Bergen County contracts | 751, 752, 753, 755, 756, 762, 772, 780 | area |
| Former Greenville and Wayne services | 043, 075 | historical |
| Mountain Creek and Meadowlands events | 304, 351 | historical |
| Main Line substitute bus | 337 | historical |
| Passaic County minibuses | 970, 971 | historical |

Routes **010, 119, and 126** stay together in Northern because Greenville and Meadowlands both run them. The other shared routes in this table follow their Hudson or Bergen County service. See the [local](https://en.wikipedia.org/wiki/List_of_NJ_Transit_bus_routes_%281%E2%80%9399%29), [New York](https://en.wikipedia.org/wiki/List_of_NJ_Transit_bus_routes_%28100%E2%80%93199%29), and [300-series](https://en.wikipedia.org/wiki/List_of_NJ_Transit_bus_routes_%28300%E2%80%93399%29) route lists.

### Central

| Garage or service | Bus codes | Basis |
| --- | --- | --- |
| Big Tree | 030, 040, 044, 076, 078, 099, 378 | garage |
| Hilton | 025, 026, 037, 039, 052, 070, 090, 107, 108, 250, 361, 375 | garage |
| Orange | 005, 011, 021, 028, 029, 031, 034, 041, 071, 073, 079, 092, 094, 096, 097, 258 | garage |
| Multiple Central garages | 001, 013, 024, 027 | garage |
| Ironbound | 048, 056, 057, 058, 059, 062, 065, 066, 102, 109, 111, 112, 113, 114, 115, 116, 117 | garage |
| Kearny Point | 002, 008, 009, 014, 986 | garage |
| Howell | 063, 064, 067, 068, 130, 131, 132, 133, 135, 136, 137, 138, 139 | garage |
| Morris | 871, 872, 873, 874, 875, 878, 880 | garage |
| Great Adventure from New York and Newark | 308 | shared |
| Middlesex County contract | 801, 802, 803, 804, 805, 810, 811, 813, 814, 815, 817, 818, 819, 822 | area |
| Warren County minibuses | 890, 891 | area |
| Morris County minibus | 879 | historical |
| Newark and Essex County services | 042, 093, 095 | historical |
| Newark City Subway corridor | 007, 347 | historical |
| Browntown and Great Adventure services | 134, 307, 309, 311 | historical |
| Rail substitute buses | 332, 333, 334, 335 | historical |
| Ironbound shuttle to American Dream | 356 | historical |

Routes **002, 008, 009, and 014** follow Kearny Point even though they serve Hudson County. Route **308** follows its [historical Howell assignment](https://www.nycsubway.org/articles/talks/bustalk-199904.html). The Howell commuter routes remain in Central, including those serving Monmouth County.

### Southern

| Garage or service | Bus codes | Basis |
| --- | --- | --- |
| Newton Avenue | 317, 404, 405, 407, 409, 413, 414, 417, 418, 419, 450, 451, 452, 453, 455, 457 | garage |
| Washington Township | 400, 401, 402, 403, 406, 408, 410, 412, 459, 463, 551, 554, 555 | garage |
| Multiple Southern garages | 313, 315, 316 | garage |
| Egg Harbor | 501, 502, 504, 505, 507, 508, 509, 510, 552, 553, 559 | garage |
| Egg Harbor and other divisions | 319 | shared |
| Hamilton | 346, 600, 601, 603, 605, 606, 607, 608, 609, 610, 611, 612, 613, 619, 624 | garage |
| Neptune (Monmouth County locals) | 830, 831, 832, 834, 836, 837, 838 | garage |
| Salem County contract | 423, 468 | area |
| Philadelphia, Camden, and Atlantic City services | 318, 340, 343, 460, 503 | historical |
| Mercer County services | 602, 604, 655 | historical |
| Former Monmouth County locals | 833, 835 | historical |

Route **319** follows Egg Harbor, where [most runs are based](https://en.wikipedia.org/wiki/List_of_NJ_Transit_bus_routes_%28300%E2%80%93399%29#Northern_Division). [Washington Township garage operates the 555](https://en.wikipedia.org/wiki/List_of_NJ_Transit_bus_routes_%28550%E2%80%93599%29). The Monmouth locals follow Neptune. [NJ Transit confirms the garage](https://content.njtransit.com/sites/default/files/marketing/website/pdf/2024NJ_TRANSIT_AnnualReport.pdf#page=19) and [the public roster places it in Southern](https://en.wikipedia.org/wiki/NJ_Transit_Bus_Operations#Southern_Division). The December garage report does not list Neptune separately.

## Rail divisions

The [Commuter Rail Fleet Strategy, p. 51](https://content.njtransit.com/sites/default/files/pdfs/njt_commuter_rail_fleet2014.pdf#page=51) defines two operating divisions. The lookup uses the [three ridership groups](https://content.njtransit.com/sites/default/files/board/Committee%20Agendas/Administration/NJT-12-02-2026-Administration-Committee-Meeting-Agenda.pdf#page=13) in `division` and records the operating division in `detail`. **Atlantic City** is a separate ridership group within Newark operations.

| Ridership group | Operating division | Code | Line |
| --- | --- | --- | --- |
| Hoboken | Hoboken | `16500` | Morristown (Morris & Essex) |
| Hoboken | Hoboken | `16510/16530` | Montclair-Boonton to Hoboken |
| Hoboken | Hoboken | `16520` | Gladstone Branch |
| Hoboken | Hoboken | `16550` | Montclair-Boonton to New York |
| Hoboken | Hoboken | `17500` | Pascack Valley Line |
| Hoboken | Hoboken | `17510/20` | Main Line and Bergen County Line |
| Hoboken | Hoboken | `17800` | Port Jervis Line |
| Hoboken | Hoboken | `MNE-ALL` | Morris & Essex with Gladstone |
| Hoboken | Hoboken | `MOBO-ALL` | Montclair-Boonton, both destinations |
| Newark | Newark | `11000` | Northeast Corridor |
| Newark | Newark | `13000` | North Jersey Coast Line |
| Newark | Newark | `15000` | Raritan Valley Line |
| Atlantic City | Newark | `18000` | Atlantic City Line |

In FY2018–22, the [budget responses](README.md#rail-and-light-rail) give a single Morris & Essex count for Morristown and Gladstone and one Montclair-Boonton count for both terminals. Neither group is split across lines. Port Jervis has no separate figure in those years. From FY2023, the detailed reports give all five individual counts. The [combined graphs](README.md#combined-rail-series) continue through FY2026 by summing each pair. The Hoboken total uses only one breakdown per year. NJ Transit also published fare recovery for both groups in FY2018–25. Neither group has a reported FY2026 ratio.

Each slash-separated code is one database key. The Princeton Branch appears with the Northeast Corridor in the [FY2023–24 comparison](../raw/rail-lightrail-bus-ridership-fare-recovery-ratio-FY23-FY24.pdf). Its substitute bus, 346, belongs to Southern.

## Light rail divisions

Each light rail system counts as a division for ridership and fare recovery. The reports give figures for the whole system. For example, the Hudson-Bergen total covers all its services, and the records do not identify how many trips were on the 8th Street–Hoboken service.

| Division code | System | FY2026 fare recovery |
| --- | --- | ---: |
| `HBLR` | Hudson-Bergen Light Rail | 10.5% |
| `NLR` | Newark Light Rail | 20.7% |
| `RIVER` | Southern Light Rail (River LINE) | 2.0% |

Use `division_code` in the [summary CSV](ridership_summaries.csv) or the `division_totals` table to look up these systems. The same identifiers appear as `code` in the source records. Because there are no individual light rail records to assign, the [line lookup](divisions.csv) covers only bus and commuter rail.

## Historical codes

All 62 bus codes without a full year of ridership remain in the lookup. A division applies to the code throughout the dataset. It does not establish that the service operated in a particular year.

**Contract routes** (`area`, 35 codes) follow their service area in [NJ Transit’s contract list](https://www.njtransit.com/private-carriers). This lookup groups Bergen and Passaic with Northern, Middlesex and Warren with Central, and Salem with Southern. The [Salem County transportation plan, p. 9](https://www.sjtpo.org/wp-content/uploads/2022/11/2007-salem-county-human-services-transportation-plan.pdf#page=9) places 423 and 468 under the same contract.

[NJ Transit’s minibus contracts, pp. 48–49](https://content.njtransit.com/sites/default/files/board/meeting_minutes/2015_12_14_OpenSess.pdf#page=48) list Warren routes 890 and 891 alongside Morris and Union services. We group them with 878 and 986 in Central for analysis. The contract identifies 879 as Convent Station–FDU, which places it with Morris. The [budget table, p. 34](../raw/NJT_response_2025.pdf#page=34) calls it Liberty State Park and reports zero trips. The database retains that original label and the explorer uses the contract name.

**Former routes and substitute buses** (`historical`, 32 codes) follow a former garage or service corridor. The [1999 garage checklist](https://www.nycsubway.org/articles/talks/bustalk-199904.html) and [2000 route list](https://www.nycsubway.org/articles/talks/bustalk-200009.html) identify older services. The labels for 307, 602, and 604 refer to former [Great Adventure](https://www.njtransit.com/press-releases/nj-transit-resumes-bus-routes-serving-six-flags-great-adventure) and [Hamilton](https://www.njtransit.com/press-releases/nj-transit-pilots-real-time-service-information-bus-customers) services.

- [Passaic minibuses](https://content.njtransit.com/sites/default/files/board/meeting_minutes/Apr%2014%202008.pdf#page=58) 970 and 971 follow the Northern service area. Former [Monmouth County routes](https://www.visitmonmouth.com/page.aspx?Id=2906) 833 and 835 follow the other Monmouth locals.
- Codes 007 and 343 also appear as [internal light rail numbers](https://services6.arcgis.com/M0t0HPE53pFK525U/arcgis/rest/services/Bus_Lines_of_NJ_Transit/FeatureServer/1). The lookup retains their bus records under the original mode.

**Number series only** (`series`, 35 codes) uses the [route numbering pattern](https://en.wikipedia.org/wiki/NJ_Transit_Bus_Operations#Routes) for the codes below. These records contain only zeros or blanks. Their assignments are provisional because the sources do not establish a garage or route name.

| Division | Number series | Bus codes |
| --- | --- | --- |
| Northern | 700 series | 740 |
| Central | Middlesex route numbers | 812, 816, 820, 821 |
| Southern | 600 series | 660, 661, 662, 663, 664, 665, 666, 667, 669, 670, 671, 673, 674, 675, 676, 677, 678, 679, 680, 681, 682, 683, 684, 685, 688, 689, 692, 695, 696, 698 |

### Unidentified codes

**216, 344, 348, and 386** appear only in blank or zero records. Their numbers do not identify a single region. The CSV retains these four keys with `basis=unknown` and an empty `division`. Every code with positive ridership, including partial years, has a division.
