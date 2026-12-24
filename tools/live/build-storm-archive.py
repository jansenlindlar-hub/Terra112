#!/usr/bin/env python3
"""Baut app/assets/live/storm-2024-05.json – das Archiv-Ereignis "Sonnensturm 10.–11. Mai 2024".

Alle Zahlen stammen aus veröffentlichten Quellen und wurden am 22.12.2026 dort nachgesehen
(Web-Abruf; die Tabellen unten sind die abgeschriebenen Werte). Nichts ist erfunden: Was nicht belegt
ist (z. B. Zeitpunkte einzelner Polarlicht-Sichtungen, Bahnelemente der ISS vom Mai 2024, Erdbeben),
fehlt. Was TERRA daraus ableitet oder zwischen belegten Punkten interpoliert, trägt in der Datei ein
"derived"/"interpolated" und wird in der App so genannt.

Aufruf:  python3 tools/live/build-storm-archive.py        (schreibt die Datei und prüft die Reihen gegeneinander)
"""
import json, os, sys

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'app', 'assets', 'live', 'storm-2024-05.json')

SOURCES = {
    'omni': {
        'short': 'NASA OMNI',
        'name': 'NASA/GSFC Space Physics Data Facility – OMNIWeb (OMNI2, Stundenmittel)',
        'url': 'https://omniweb.gsfc.nasa.gov/form/dx1.html',
        'license': 'gemeinfrei (US-Bundesbehörde); Messungen der Sonden ACE, Wind und DSCOVR',
        'note': 'Stundenmittel, zeitlich auf die Bugstoßwelle der Erde verschoben. Abruf je Größe über nx1.cgi (vars 8, 16, 23, 24, 28), Tage 129–134 des Jahres 2024.',
    },
    'gfz': {
        'short': 'GFZ Potsdam',
        'name': 'GFZ Helmholtz-Zentrum für Geoforschung – Kp-Index (endgültige Werte)',
        'url': 'https://kp.gfz.de/app/json/?start=2024-05-07T00:00:00Z&end=2024-05-14T23:59:59Z&index=Kp&status=def',
        'license': 'CC BY 4.0', 'cite': 'Matzka, J., Stolle, C., Yamazaki, Y., Bronkalla, O. & Morschhauser, A. (2021): The geomagnetic Kp index and derived indices of geomagnetic activity. Space Weather.',
    },
    'donki': {
        'short': 'NASA DONKI',
        'name': 'NASA CCMC / Moon to Mars Space Weather Analysis Office – DONKI',
        'url': 'https://api.nasa.gov/DONKI/ (CMEAnalysis, CME, GST, IPS, MPC für 2024-05-07 … 2024-05-13)',
        'license': 'gemeinfrei (NASA)',
        'note': 'CME-Vermessungen von Analysten aus Koronografenbildern (SOHO/LASCO, STEREO-A/COR2) mit SWPC_CAT; WSA-ENLIL-Rechnungen sind Vorhersagen.',
    },
    'hayakawa': {
        'short': 'Hayakawa et al. 2025',
        'name': 'Hayakawa et al. (2025): The Solar and Geomagnetic Storms in 2024 May: A Flash Data Report. Astrophysical Journal 979, 49',
        'url': 'https://doi.org/10.3847/1538-4357/ad9335', 'preprint': 'https://arxiv.org/abs/2407.07665', 'license': 'CC BY 4.0',
    },
    'igrf': {'name': 'IGRF-14 (IAGA), Dipol-Koeffizienten 2025.0', 'url': 'https://wdc.kugi.kyoto-u.ac.jp/igrf/coef/igrf14coeffs.txt', 'license': 'frei verfügbares Referenzmodell'},
}

# ── Sonnenwind: OMNI2-Stundenmittel, Tag 129 (8. Mai) 0 Uhr bis Tag 134 (13. Mai) 23 Uhr UT ──────────
# Füllwerte der Quelle (9999., 999.9, 99.99) = keine Messung → None
V = """522 516 494 487 487 479 474 478 478 491 484 462 471 459 468 469 478 473 468 469 460 458 457 459
462 460 460 460 461 457 457 447 438 437 435 430 422 421 423 424 415 413 9999 425 422 417 424 417
410 398 425 430 432 430 422 416 412 415 421 423 409 411 446 455 449 571 697 664 702 697 729 740
742 732 738 748 704 700 692 689 709 691 691 759 809 804 770 793 785 796 863 880 896 894 887 882
938 1006 960 935 926 909 886 876 853 855 878 875 874 859 862 852 840 854 900 872 863 834 834 829
809 810 804 799 785 769 748 717 706 698 685 676 633 634 628 623 619 611 609 598 594 587 580 572"""
N = """2.7 2.6 2.8 2.7 2.7 2.7 2.7 2.8 2.7 2.6 2.6 2.7 2.7 2.7 2.8 3.0 2.7 2.7 2.8 2.8 2.9 2.8 2.8 2.9
3.0 3.0 3.0 3.0 3.0 3.1 3.0 3.1 3.0 3.2 3.2 3.1 3.0 3.1 3.2 3.9 3.9 4.0 999.9 7.4 7.8 7.3 5.9 5.5
5.4 5.5 6.6 10.5 12.0 11.3 9.0 9.3 8.5 8.0 4.3 3.5 2.9 3.2 5.1 14.2 15.6 29.1 32.9 35.2 48.1 32.6 20.1 20.2
14.7 25.2 38.4 17.5 8.4 19.9 31.7 33.9 22.6 13.1 32.8 17.8 12.5 8.5 7.9 7.5 5.2 4.5 8.3 8.5 7.0 8.1 7.0 1.7
2.0 2.5 4.5 6.6 9.0 3.1 2.2 1.5 1.3 1.7 3.1 1.4 1.0 0.9 1.0 0.9 1.1 1.4 1.8 2.0 2.3 3.1 4.5 6.9
6.2 6.6 6.8 7.6 8.9 7.6 4.7 7.4 8.9 7.3 6.7 6.8 5.6 4.6 3.2 4.6 3.7 2.9 3.9 4.7 4.5 5.3 4.9 4.1"""
BZ = """2.3 2.1 -0.5 -0.7 0.8 0.4 1.5 0.7 1.2 -0.3 0.7 0.4 0.5 -0.5 1.7 2.3 0.1 1.1 1.7 1.1 1.7 1.5 0.7 1.7
0.8 0.4 -0.0 -1.5 -0.8 0.9 1.0 1.2 1.7 0.2 0.1 -0.0 -0.7 -1.1 -0.7 -0.2 0.7 1.2 1.9 -0.8 1.1 0.5 1.5 -1.0
-3.0 -3.7 0.1 -0.9 -3.4 -0.7 -1.0 -1.2 0.1 -0.2 -3.2 -3.1 -1.9 0.6 -1.0 -0.6 1.9 -5.9 -18.0 -1.2 -26.9 -35.0 -13.7 4.8
-35.3 -34.0 -20.5 -22.8 -18.9 5.9 -9.9 -18.0 -15.5 -35.2 -12.7 -1.3 -16.5 -22.3 -19.8 -14.6 -7.9 -4.6 2.0 0.8 0.2 0.9 8.0 3.5
0.5 -4.9 -3.2 2.2 1.9 3.0 2.8 1.8 1.0 1.0 5.3 4.4 3.5 2.9 0.1 1.0 2.0 1.9 0.9 1.2 -1.5 -4.9 -1.7 3.2
1.2 -2.0 -1.3 -2.4 -4.1 -4.6 -6.2 -2.9 4.3 4.1 5.0 3.0 4.4 3.8 4.3 4.5 4.6 2.0 3.8 4.0 3.3 4.0 4.8 4.7"""
BT = """4.1 4.0 4.0 4.0 3.8 3.6 3.6 3.6 3.6 3.6 3.2 3.3 3.2 3.3 3.3 3.3 3.6 3.7 3.5 3.5 3.1 2.9 2.6 2.6
2.4 3.0 2.7 2.8 3.0 3.1 3.0 3.3 3.4 3.0 3.0 3.3 3.5 3.7 3.5 2.7 3.2 3.7 5.4 6.2 6.3 6.1 5.8 6.6
6.5 6.1 5.9 6.3 4.2 1.6 1.6 2.1 2.3 2.3 3.7 3.8 3.5 3.2 3.7 2.5 2.8 15.5 31.1 31.1 32.7 41.6 59.5 68.9
54.3 49.5 30.7 34.7 39.6 38.5 37.2 38.3 32.7 38.4 19.1 14.8 24.2 27.6 24.6 17.7 12.6 9.7 12.2 14.2 10.3 10.9 13.0 10.4
7.5 7.9 6.9 7.2 6.6 6.0 5.2 4.3 4.5 6.1 10.7 9.9 9.0 8.0 6.7 6.1 5.7 5.7 6.2 6.5 6.8 8.6 9.7 8.0
8.5 7.0 7.3 6.1 5.7 8.0 8.3 8.8 8.8 9.3 8.7 6.6 5.4 4.4 4.9 5.1 5.1 5.0 5.4 5.3 5.2 5.3 5.3 5.2"""
P = """1.48 1.42 1.41 1.33 1.31 1.29 1.26 1.31 1.24 1.26 1.23 1.17 1.20 1.16 1.22 1.30 1.20 1.15 1.18 1.18 1.21 1.17 1.19 1.24
1.31 1.30 1.29 1.28 1.30 1.33 1.29 1.27 1.18 1.26 1.25 1.15 1.07 1.09 1.14 1.40 1.36 1.37 99.99 2.69 2.74 2.48 2.14 1.90
1.85 1.76 2.24 3.53 4.07 3.77 2.87 2.89 2.59 2.46 1.35 1.13 0.95 1.07 1.88 5.26 5.69 17.75 31.18 28.61 55.89 36.50 26.26 27.78
20.76 33.37 48.76 23.68 10.40 23.06 41.47 42.57 30.43 17.55 43.10 24.18 22.57 13.84 10.98 11.00 7.62 7.14 15.90 16.44 13.18 15.65 13.17 2.64
3.52 5.06 8.29 11.54 15.43 5.24 3.58 2.48 1.95 2.57 5.03 2.14 1.53 1.24 1.39 1.31 1.55 2.04 2.80 3.38 3.48 4.59 6.90 10.23
8.46 9.00 9.45 10.50 11.80 9.61 5.55 8.03 9.22 7.34 6.53 6.73 4.80 4.04 2.65 3.76 2.78 2.12 2.73 3.29 3.05 3.61 3.35 2.76"""

def series(text, fills):
    out = [float(x) for x in text.split()]
    assert len(out) == 144, len(out)
    return [None if any(abs(v - f) < 1e-6 for f in fills) else v for v in out]

v, n, bz, bt, p = series(V, [9999]), series(N, [999.9]), series(BZ, [999.9]), series(BT, [999.9]), series(P, [99.99])

# Gegenprobe: der Staudruck der Quelle muss zu Dichte und Tempo passen (p = 1,6726e-6 · n · v² mal 1,0…1,7 für Helium).
# Fängt Abschreibfehler ab, weil die drei Reihen getrennt abgerufen wurden.
bad = []
for i in range(144):
    if None in (v[i], n[i], p[i]): continue
    ratio = p[i] / (1.6726e-6 * n[i] * v[i] ** 2)
    if not 0.9 < ratio < 1.8: bad.append((i, v[i], n[i], p[i], round(ratio, 2)))
for i in range(144):
    if bt[i] is not None and bz[i] is not None and abs(bz[i]) > bt[i] + 0.3: bad.append(('bz>bt', i, bz[i], bt[i]))
if bad:
    print('Unstimmige Werte:', bad); sys.exit(1)

# ── Kp: GFZ, endgültig, 3-Stunden-Werte ab 7. Mai 0 Uhr UT (Zeit = Beginn des Intervalls) ─────────────
KP = """1.333 1.333 1.0 1.333 2.0 2.667 1.333 1.333
1.0 1.667 1.667 1.667 1.667 2.0 0.667 1.0
0.667 1.333 0.667 1.333 1.0 1.0 2.333 2.0
2.667 2.667 2.333 2.0 3.667 7.667 8.667 8.667
9.0 8.333 8.333 9.0 8.667 8.333 7.667 7.667
6.333 7.0 3.667 4.333 2.0 3.0 4.0 6.333
5.333 6.0 3.333 2.667 3.333 2.667 2.333 2.333
1.333 1.333 1.333 2.333 2.333 1.667 2.0 0.667"""
kp = [float(x) for x in KP.split()]
assert len(kp) == 64 and max(kp) == 9.0

DOC = {
    'id': 'storm-2024-05',
    'kind': 'archive',
    'label': {'de': 'Archiv · Mai 2024', 'en': 'Archive · May 2024'},
    'title': {'de': 'Der Sonnensturm vom 10.–11. Mai 2024', 'en': 'The solar storm of 10–11 May 2024'},
    'summary': {
        'de': 'Die Fleckengruppe AR 13664 schleuderte ab dem 8. Mai mehrere Plasmawolken zur Erde. Am 10. Mai um 16:36 UT traf die erste Stoßfront ein; es folgte der stärkste geomagnetische Sturm seit 2003 (Kp 9, G5) mit Polarlichtern bis in die Subtropen.',
        'en': 'From 8 May, sunspot group AR 13664 hurled several plasma clouds at Earth. The first shock arrived on 10 May at 16:36 UT; the strongest geomagnetic storm since 2003 followed (Kp 9, G5), with aurora seen into the subtropics.',
    },
    'built': '2026-12-22',
    'range': ['2024-05-08T00:00Z', '2024-05-13T00:00Z'],
    'start': '2024-05-10T15:00Z',
    'sources': SOURCES,
    'chapters': [  # Sprungmarken der Zeitleiste: view = Ansicht (siehe features/live: VIEWS), rate = Sekunden je Sekunde
        {'t': '2024-05-08T04:30Z', 'view': 'sun', 'rate': 600, 'de': 'Flares', 'en': 'Flares'},
        {'t': '2024-05-08T23:00Z', 'view': 'cme', 'rate': 7200, 'de': 'CMEs unterwegs', 'en': 'CMEs in transit'},
        {'t': '2024-05-10T15:30Z', 'view': 'magnetosphere', 'rate': 1800, 'de': 'Einschlag', 'en': 'Impact'},
        {'t': '2024-05-10T21:00Z', 'view': 'aurora', 'rate': 1800, 'de': 'Polarlichter', 'en': 'Aurora'},
    ],
    'kp': {
        'source': 'gfz', 'quality': 'measured', 'start': '2024-05-07T00:00Z', 'step_h': 3,
        'note': 'Endgültiger Kp (GFZ). Zeit = Beginn des 3-Stunden-Intervalls. NOAA meldete in Echtzeit Kp 9 für 21–03 UT und 09–12 UT (DONKI GST).',
        'values': kp,
    },
    'kp_noaa': {
        'source': 'donki', 'quality': 'measured', 'note': 'Geschätzter Kp von NOAA SWPC, wie in DONKI (GST 2024-05-10T15:00) verzeichnet; nur Werte ab Kp 6. Zeit = ENDE des Intervalls.',
        'values': [['2024-05-10T18:00Z', 7.67], ['2024-05-10T21:00Z', 8.67], ['2024-05-11T00:00Z', 9.0], ['2024-05-11T03:00Z', 9.0], ['2024-05-11T06:00Z', 8.33], ['2024-05-11T09:00Z', 8.67], ['2024-05-11T12:00Z', 9.0],
                   ['2024-05-11T15:00Z', 8.67], ['2024-05-11T18:00Z', 8.33], ['2024-05-11T21:00Z', 7.33], ['2024-05-12T00:00Z', 7.33], ['2024-05-12T03:00Z', 6.67], ['2024-05-12T06:00Z', 7.0],
                   ['2024-05-13T00:00Z', 6.33], ['2024-05-13T03:00Z', 5.67], ['2024-05-13T06:00Z', 6.0]],
    },
    'wind': {
        'source': 'omni', 'quality': 'measured', 'start': '2024-05-08T00:00Z', 'step_h': 1,
        'note': 'Stundenmittel; der Wert gilt für die Stunde ab dem Zeitpunkt. Zeitlich auf die Bugstoßwelle verschoben (also "an der Erde", nicht am L1-Punkt). null = Datenlücke der Quelle. Spitzenwerte in feinerer Auflösung lagen höher: Feldstärke bis 73 nT, Bz bis etwa −50 nT, Tempo bis 1026 km/s (Hayakawa et al. 2025).',
        'v_kms': v, 'n_cm3': n, 'bz_gsm_nT': bz, 'bt_nT': bt, 'p_nPa': p,
    },
    'shocks': {
        'source': 'donki', 'quality': 'measured', 'note': 'Stoßfronten im Sonnenwind (DONKI IPS). Zuordnung zu CMEs laut DONKI; Hayakawa et al. schreiben die erste Front vor allem dem CME vom 8. Mai 22:24 UT zu.',
        'events': [
            {'t': '2024-05-10T14:00Z', 'where': 'STEREO-A', 'by': 'IMPACT, PLASTIC'},
            {'t': '2024-05-10T16:36Z', 'where': 'L1', 'by': 'ACE MAG/SWEPAM', 'cmes': ['2024-05-08T05:36:00-CME-001', '2024-05-08T12:24:00-CME-001', '2024-05-08T19:12:00-CME-001']},
            {'t': '2024-05-11T09:30Z', 'where': 'L1', 'by': 'ACE, DSCOVR', 'cmes': ['2024-05-08T22:24:00-CME-001', '2024-05-09T09:24:00-CME-001']},
            {'t': '2024-05-11T20:30Z', 'where': 'L1', 'by': 'ACE, DSCOVR', 'cmes': ['2024-05-09T18:23:00-CME-001']},
            {'t': '2024-05-12T08:55Z', 'where': 'L1', 'by': 'ACE, DSCOVR', 'cmes': ['2024-05-10T07:12:00-CME-001']},
        ],
    },
    'milestones': [
        {'t': '2024-05-10T16:36Z', 'source': 'hayakawa', 'de': 'Stoßfront am L1-Punkt (ACE): Tempo von etwa 460 auf 660 km/s, Dichte von etwa 10 auf 27 je cm³', 'en': 'Shock at L1 (ACE): speed from about 460 to 660 km/s, density from about 10 to 27 per cm³'},
        {'t': '2024-05-10T17:05Z', 'source': 'hayakawa', 'de': 'Plötzlicher Sturmbeginn an der Erde (Observatorium Kakioka: Sprung um etwa 78 nT)', 'en': 'Storm sudden commencement at Earth (Kakioka observatory: jump of about 78 nT)'},
        {'t': '2024-05-10T19:12Z', 'source': 'hayakawa', 'de': 'Sonde THEMIS-E kreuzt die Magnetopause in nur 5,04 Erdradien Abstand – innerhalb der geostationären Bahn (6,6)', 'en': 'THEMIS-E crosses the magnetopause at only 5.04 Earth radii – inside geostationary orbit (6.6)'},
        {'t': '2024-05-11T02:00Z', 'source': 'hayakawa', 'de': 'Höhepunkt: Dst-Index −412 nT (vorläufig) – sechststärkster Sturm seit 1957', 'en': 'Peak: Dst index −412 nT (provisional) – sixth-largest storm since 1957'},
        {'t': '2024-05-12T01:17Z', 'source': 'hayakawa', 'de': 'Höchstes Windtempo: 1026 km/s', 'en': 'Highest wind speed: 1026 km/s'},
    ],
    'magnetopause': {
        'source': 'hayakawa', 'quality': 'measured',
        'note': 'Durchgänge der THEMIS-Sonden durch die Magnetopause (Abstand vom Erdmittelpunkt). Ruhewert: über 10 Erdradien.',
        'crossings': [
            {'t': '2024-05-10T17:05Z', 'craft': 'THEMIS-E', 'r_re': 8.24}, {'t': '2024-05-10T17:05Z', 'craft': 'THEMIS-A', 'r_re': 8.51},
            {'t': '2024-05-10T19:12Z', 'craft': 'THEMIS-E', 'r_re': 5.04}, {'t': '2024-05-10T19:19Z', 'craft': 'THEMIS-A', 'r_re': 5.37},
        ],
    },
    'regions': [
        {
            'num': 13664, 'source': 'hayakawa', 'quality': 'measured',
            'note': 'Orte der X-Flares (Tabelle 1 der Quelle). Daraus leitet TERRA die Carrington-Länge der Gruppe ab (derived). Fläche: von 113 auf 2761 Millionstel der Sonnenhalbkugel gewachsen; 1312 am 7. Mai.',
            'area_max': 2761,
            'positions': [
                {'t': '2024-05-08T05:09Z', 'loc': 'S22W11'}, {'t': '2024-05-08T21:40Z', 'loc': 'S20W17'}, {'t': '2024-05-09T09:13Z', 'loc': 'S20W24'},
                {'t': '2024-05-09T17:44Z', 'loc': 'S17W28'}, {'t': '2024-05-10T06:54Z', 'loc': 'S17W34'}, {'t': '2024-05-11T01:23Z', 'loc': 'S17W44'},
            ],
        },
        {'num': 13667, 'source': 'donki', 'quality': 'measured', 'note': 'Quellort des CME vom 8. Mai 19:12 UT laut DONKI. Fläche nicht belegt.', 'area_max': None,
         'positions': [{'t': '2024-05-08T19:12Z', 'loc': 'N10E20'}]},
    ],
    'flares': {
        'source': 'hayakawa', 'quality': 'measured',
        'note': 'X-Flares der Region 13664 im Zeitraum (GOES). begin aus Tabelle 2, peak, cls und loc aus Tabelle 1 der Quelle; wo "begin" fehlt, nennt die Quelle keinen Beginn. Das Ende ist nicht belegt. Schwächere (M-)Flares sind weggelassen.',
        'events': [
            {'begin': '2024-05-08T04:37Z', 'peak': '2024-05-08T05:09Z', 'cls': 'X1.0', 'loc': 'S22W11', 'region': 13664},
            {'begin': '2024-05-08T21:08Z', 'peak': '2024-05-08T21:40Z', 'cls': 'X1.0', 'loc': 'S20W17', 'region': 13664},
            {'begin': '2024-05-09T08:45Z', 'peak': '2024-05-09T09:13Z', 'cls': 'X2.2', 'loc': 'S20W24', 'region': 13664},
            {'begin': '2024-05-09T17:23Z', 'peak': '2024-05-09T17:44Z', 'cls': 'X1.1', 'loc': 'S17W28', 'region': 13664},
            {'begin': '2024-05-10T06:27Z', 'peak': '2024-05-10T06:54Z', 'cls': 'X3.9', 'loc': 'S17W34', 'region': 13664},
            {'begin': '2024-05-11T01:10Z', 'peak': '2024-05-11T01:23Z', 'cls': 'X5.8', 'loc': 'S17W44', 'region': 13664},
            {'begin': None, 'peak': '2024-05-11T11:44Z', 'cls': 'X1.5', 'loc': 'S19W60', 'region': 13664},
            {'begin': None, 'peak': '2024-05-12T16:26Z', 'cls': 'X1.0', 'loc': 'S20W75', 'region': 13664},
        ],
    },
    'cmes': {
        'source': 'donki', 'quality': 'measured',
        'note': 'Vermessungen aus DONKI (als "most accurate" markiert). lat/lon: Richtung in HEEQ (Länge 0 = zur Erde, West positiv); t21_5: Durchgang bei 21,5 Sonnenradien; LE = Vorderkante, SH = Stoßfront. arrival_measured: Stoßfront am L1-Punkt, der DONKI diesen CME zuordnet. enlil: Vorhersage von NASA M2M (WSA-ENLIL+Cone), kein Messwert.',
        'events': [
            {'id': '2024-05-08T05:36:00-CME-001', 'start': '2024-05-08T05:36Z', 'loc': 'S22W10', 'region': 13664, 'arrival_measured': '2024-05-10T16:36Z',
             'analyses': [{'f': 'LE', 't21_5': '2024-05-08T09:30Z', 'lat': -7, 'lon': 9, 'half': 43, 'speed': 870, 'type': 'C'}, {'f': 'SH', 't21_5': '2024-05-08T09:47Z', 'lat': -15, 'lon': 15, 'half': 45, 'speed': 729, 'type': 'C'}],
             'enlil': {'completed': '2024-05-09T20:28Z', 'arrival': '2024-05-10T13:03Z', 'kp': [8, 9, 9], 'rmin_re': 4.1, 'cmes': 5}},
            {'id': '2024-05-08T12:24:00-CME-001', 'start': '2024-05-08T12:24Z', 'loc': 'S20W11', 'region': 13664, 'arrival_measured': '2024-05-10T16:36Z',
             'analyses': [{'f': 'LE', 't21_5': '2024-05-08T16:58Z', 'lat': -5, 'lon': 3, 'half': 45, 'speed': 776, 'type': 'C'}, {'f': 'SH', 't21_5': '2024-05-08T15:16Z', 'lat': -15, 'lon': 8, 'half': 43, 'speed': 1156, 'type': 'O'}],
             'enlil': {'completed': '2024-05-09T20:28Z', 'arrival': '2024-05-10T13:03Z', 'kp': [8, 9, 9], 'rmin_re': 4.1, 'cmes': 5}},
            {'id': '2024-05-08T19:12:00-CME-001', 'start': '2024-05-08T19:12Z', 'loc': 'N10E20', 'region': 13667, 'arrival_measured': '2024-05-10T16:36Z',
             'analyses': [{'f': 'LE', 't21_5': '2024-05-08T23:27Z', 'lat': 3, 'lon': -23, 'half': 38, 'speed': 828, 'type': 'C'}],
             'enlil': {'completed': '2024-05-09T20:28Z', 'arrival': '2024-05-10T13:03Z', 'kp': [8, 9, 9], 'rmin_re': 4.1, 'cmes': 5}},
            {'id': '2024-05-08T22:24:00-CME-001', 'start': '2024-05-08T22:24Z', 'loc': 'S20W17', 'region': 13664, 'arrival_measured': '2024-05-11T09:30Z',
             'analyses': [{'f': 'SH', 't21_5': '2024-05-09T00:51Z', 'lat': -6, 'lon': 5, 'half': 45, 'speed': 1257, 'type': 'O'}, {'f': 'LE', 't21_5': '2024-05-09T01:43Z', 'lat': -16, 'lon': 12, 'half': 40, 'speed': 1130, 'type': 'O'}],
             'enlil': {'completed': '2024-05-09T20:28Z', 'arrival': '2024-05-10T13:03Z', 'kp': [8, 9, 9], 'rmin_re': 4.1, 'cmes': 5}},
            {'id': '2024-05-09T09:24:00-CME-001', 'start': '2024-05-09T09:24Z', 'loc': 'S20W25', 'region': 13664, 'arrival_measured': '2024-05-11T09:30Z',
             'analyses': [{'f': 'LE', 't21_5': '2024-05-09T11:56Z', 'lat': -6, 'lon': 19, 'half': 45, 'speed': 1330, 'type': 'O'}, {'f': 'SH', 't21_5': '2024-05-09T11:21Z', 'lat': -12, 'lon': 14, 'half': 45, 'speed': 1561, 'type': 'O'}],
             'enlil': {'completed': '2024-05-09T20:28Z', 'arrival': '2024-05-10T13:03Z', 'kp': [8, 9, 9], 'rmin_re': 4.1, 'cmes': 5}},
            {'id': '2024-05-09T18:23:00-CME-001', 'start': '2024-05-09T18:23Z', 'loc': 'S18W29', 'region': 13664, 'arrival_measured': '2024-05-11T20:30Z',
             'analyses': [{'f': 'LE', 't21_5': '2024-05-09T21:58Z', 'lat': -6, 'lon': 30, 'half': 44, 'speed': 895, 'type': 'C'}, {'f': 'SH', 't21_5': '2024-05-09T20:27Z', 'lat': -5, 'lon': 12, 'half': 45, 'speed': 1236, 'type': 'O'}]},
            {'id': '2024-05-10T02:12:00-CME-001', 'start': '2024-05-10T02:12Z', 'loc': 'N30E90', 'region': None,
             'analyses': [{'f': 'LE', 't21_5': '2024-05-10T22:51Z', 'lat': 44, 'lon': -90, 'half': 41, 'speed': 232, 'type': 'S'}]},
            {'id': '2024-05-10T07:12:00-CME-001', 'start': '2024-05-10T07:12Z', 'loc': 'S18W37', 'region': 13664, 'arrival_measured': '2024-05-12T08:55Z',
             'analyses': [{'f': 'LE', 't21_5': '2024-05-10T10:35Z', 'lat': -2, 'lon': 31, 'half': 41, 'speed': 1018, 'type': 'O'}, {'f': 'SH', 't21_5': '2024-05-10T09:32Z', 'lat': -10, 'lon': 15, 'half': 45, 'speed': 1332, 'type': 'O'}]},
            {'id': '2024-05-10T21:28:00-CME-001', 'start': '2024-05-10T21:28Z', 'loc': 'S35E01', 'region': None,
             'analyses': [{'f': 'LE', 't21_5': '2024-05-11T02:27Z', 'lat': -42, 'lon': 2, 'half': 18, 'speed': 717, 'type': 'C'}]},
            {'id': '2024-05-10T23:13:00-CME-001', 'start': '2024-05-10T23:13Z', 'loc': None, 'region': None,
             'analyses': [{'f': 'LE', 't21_5': '2024-05-11T06:00Z', 'lat': -22, 'lon': 0, 'half': 42, 'speed': 445, 'type': 'S'}]},
            {'id': '2024-05-11T01:36:00-CME-001', 'start': '2024-05-11T01:36Z', 'loc': None, 'region': 13664,
             'analyses': [{'f': 'LE', 't21_5': '2024-05-11T04:22Z', 'lat': 0, 'lon': 51, 'half': 51, 'speed': 1263, 'type': 'O'}, {'f': 'SH', 't21_5': '2024-05-11T03:24Z', 'lat': -2, 'lon': 15, 'half': 48, 'speed': 1820, 'type': 'O'}]},
            {'id': '2024-05-11T03:12:00-CME-002', 'start': '2024-05-11T03:12Z', 'loc': None, 'region': None,
             'analyses': [{'f': 'LE', 't21_5': '2024-05-11T06:45Z', 'lat': 5, 'lon': 50, 'half': 38, 'speed': 1032, 'type': 'O'}]},
            {'id': '2024-05-11T16:24:00-CME-001', 'start': '2024-05-11T16:24Z', 'loc': None, 'region': None,
             'analyses': [{'f': 'LE', 't21_5': '2024-05-11T19:51Z', 'lat': -2, 'lon': 53, 'half': 25, 'speed': 946, 'type': 'C'}]},
            {'id': '2024-05-11T18:00:00-CME-001', 'start': '2024-05-11T18:00Z', 'loc': None, 'region': None,
             'analyses': [{'f': 'LE', 't21_5': '2024-05-12T10:20Z', 'lat': -76, 'lon': 90, 'half': 34, 'speed': 268, 'type': 'S'}]},
        ],
    },
    'aurora': {
        'source': 'hayakawa', 'quality': 'measured',
        'boundary': {
            'north_deg': 35.5, 'south_deg': 29.8,
            'note': 'Äquatorseitige Grenze des sichtbaren Polarlicht-Ovals in invarianter Breite, aus Sichtungen bei angenommener Leuchthöhe von 400 km (Nord: Chirimoyos, Süd: Tivoli Astrofarm). Gilt für die größte Ausdehnung in den Nächten 10.–12. Mai; ein Zeitpunkt ist nicht veröffentlicht.',
            'timing': {
                'quality': 'interpolated',
                'note': 'Zeitlicher Verlauf von TERRA angesetzt: Aufweitung ab dem Sturmbeginn (17:05 UT), größte Ausdehnung zum Dst-Minimum (11. Mai 02 UT), Rückzug bis 11. Mai 18 UT. Dazwischen linear zwischen Kp-Modell und der veröffentlichten Grenze.',
                'rise': '2024-05-10T17:05Z', 'peak': '2024-05-11T02:00Z', 'end': '2024-05-11T18:00Z',
            },
        },
        'sightings_note': 'Orte mit Polarlicht-Sichtung (Auswahl der Quelle, Nächte 10.–12. Mai; Uhrzeiten nicht veröffentlicht). mlat: geomagnetische Breite laut Quelle. eye = mit bloßem Auge, camera = nur mit Kamera.',
        'sightings': [
            {'name': 'Hanle', 'country': 'IN', 'lat': 32.467, 'lon': 78.567, 'mlat': 24.3, 'how': 'eye'},
            {'name': 'El Peyote', 'country': 'MX', 'lat': 22.683, 'lon': -100.6, 'mlat': 30.7, 'how': 'eye'},
            {'name': 'Chirimoyos', 'country': 'MX', 'lat': 23.433, 'lon': -105.8, 'mlat': 31.0, 'how': 'eye'},
            {'name': 'Hiranai', 'country': 'JP', 'lat': 41.017, 'lon': 140.883, 'mlat': 33.2, 'how': 'eye'},
            {'name': 'Koumi', 'country': 'JP', 'lat': 36.067, 'lon': 138.4, 'mlat': 28.1, 'how': 'camera'},
            {'name': 'San Juan Sacatepéquez', 'country': 'GT', 'lat': 14.717, 'lon': -90.65, 'mlat': 23.4, 'how': 'camera'},
            {'name': 'Tivoli Astrofarm', 'country': 'NA', 'lat': -23.467, 'lon': 18.017, 'mlat': -23.2, 'how': 'eye'},
            {'name': 'Chewko Lookout', 'country': 'AU', 'lat': -17.05, 'lon': 145.367, 'mlat': -24.2, 'how': 'eye'},
            {'name': 'Bromfield Swamp', 'country': 'AU', 'lat': -17.367, 'lon': 145.55, 'mlat': -24.5, 'how': 'eye'},
            {'name': 'Boulouparis', 'country': 'NC', 'lat': -21.9, 'lon': 165.983, 'mlat': -26.5, 'how': 'eye'},
        ],
    },
    'not_included': {
        'de': 'Nicht enthalten, weil nicht belegt: Bahnelemente der ISS vom Mai 2024 (darum im Archiv keine ISS), Erdbeben dieser Tage, das OVATION-Raster von damals (das Oval ist ein Kp-Modell), Röntgenfluss als Messreihe (nur die Flare-Maxima).',
        'en': 'Not included because not documented here: ISS orbital elements from May 2024 (hence no ISS in the archive), earthquakes of those days, the OVATION grid of the time (the oval is a Kp model), the X-ray flux as a series (flare peaks only).',
    },
}

def dump(o, indent=0):
    """Kompakt, aber lesbar: Listen aus Zahlen in einer Zeile."""
    pad = ' ' * indent
    if isinstance(o, dict):
        if not o: return '{}'
        flat = json.dumps(o, ensure_ascii=False)
        if len(flat) < 150 and not any(isinstance(x, (dict, list)) and len(json.dumps(x)) > 60 for x in o.values()): return flat
        return '{\n' + ',\n'.join(f'{pad}  {json.dumps(k, ensure_ascii=False)}: {dump(x, indent + 2)}' for k, x in o.items()) + f'\n{pad}}}'
    if isinstance(o, list):
        if all(not isinstance(x, (dict, list)) for x in o): return json.dumps(o, ensure_ascii=False)
        flat = json.dumps(o, ensure_ascii=False)
        if len(flat) < 150: return flat
        return '[\n' + ',\n'.join(f'{pad}  {dump(x, indent + 2)}' for x in o) + f'\n{pad}]'
    return json.dumps(o, ensure_ascii=False)

text = dump(DOC) + '\n'
json.loads(text)
os.makedirs(os.path.dirname(OUT), exist_ok=True)
open(OUT, 'w', encoding='utf-8').write(text)
print(f'{os.path.relpath(OUT)} geschrieben: {len(text.encode())} Bytes; Wind {len(v)} h, Kp {len(kp)} Werte, {len(DOC["cmes"]["events"])} CMEs, {len(DOC["flares"]["events"])} Flares')
