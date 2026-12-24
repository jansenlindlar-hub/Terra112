"""Nachgestellte Live-Daten für Tests – dieselben Formate wie die echten Dienste (Stand 22.12.2026,
siehe die Kopfkommentare in app/src/live/*.js), aber mit erfundenen Werten rund um "jetzt".
NUR für Tests: nichts hiervon wird ausgeliefert, und nichts hiervon ist eine Messung.

Testlage: Vor gut zwei Tagen ein X1.3-Flare mit erdgerichtetem CME, dessen Stoßfront vor 14 Stunden
eintraf; seither geomagnetischer Sturm (Kp bis 7). Vor zwei Stunden ein M5.2-Flare mit neuem CME.

Ausnahmen mit echten Daten (Schnappschüsse vom 22.12.2026, über Web-Abruf gelesen):
  USGS  – die elf Beben M4.5+ des Tages (Zeitstempel für den Test so verschoben, dass das jüngste 10 Minuten alt ist)
  JPL   – die acht Vorbeiflüge innerhalb von 10 Mondabständen in den 30 Tagen ab dem 22.12.2026

Routen (unter /mock/live/…):
  swpc/<Pfad wie beim echten Dienst>   donki/CME | FLR | CMEAnalysis | GST | IPS
  usgs/<egal>.geojson                  celestrak/gp.php        jpl/cad.api
Vorsätze:  /mock/live/old/…  ältere SWPC-Formate (Tabellen mit Kopfzeile, Zahlen als Zeichenketten)
           /mock/live/fail/… HTTP 503      /mock/live/slow/… antwortet erst nach 30 s
"""
import json, math, time, datetime

def iso(t, z=True, sec=True):
    d = datetime.datetime.fromtimestamp(t, datetime.timezone.utc)
    return d.strftime('%Y-%m-%dT%H:%M:%S' if sec else '%Y-%m-%dT%H:%M') + ('Z' if z else '')

def rnd(i, salt=0):
    """Fester Pseudozufall 0…1 (damit Bilder vergleichbar bleiben)."""
    x = math.sin(i * 12.9898 + salt * 78.233) * 43758.5453
    return x - math.floor(x)

def smooth(i, salt, span=20):
    a, b = i // span, i // span + 1
    w = (i % span) / span; w = w * w * (3 - 2 * w)
    return rnd(a, salt) * (1 - w) + rnd(b, salt) * w

SHOCK_AGO = 14 * 3600

def wind_at(t, now):
    """Sonnenwind der Testlage: ruhig, dann Stoßfront vor 14 h, danach Sturm."""
    m = int(t // 60)
    since = t - (now - SHOCK_AGO)
    if since < 0:
        v = 400 + 50 * smooth(m, 1, 240) + 6 * rnd(m, 2); n = 3.5 + 3 * smooth(m, 3, 180); bz = (smooth(m, 4, 45) - 0.5) * 7; bt = 4.5 + 2 * smooth(m, 5, 120); temp = 6e4 + 6e4 * smooth(m, 6, 200)
    else:
        h = since / 3600
        v = 610 + 130 * (1 - math.exp(-h / 3)) - 4 * h + 25 * smooth(m, 1, 60) + 8 * rnd(m, 2)
        n = (26 * math.exp(-h / 4) + 8 + 9 * smooth(m, 3, 40)) * (1 + 0.5 * math.exp(-h * 2))
        bt = 14 + 16 * math.exp(-((h - 6) / 6) ** 2) + 4 * smooth(m, 5, 50)
        bz = -bt * (0.55 + 0.4 * math.sin(h * 0.9 + 1.0)) * (0.6 + 0.6 * smooth(m, 4, 30))
        temp = 3e5 + 3e5 * smooth(m, 6, 90)
    return round(v, 1), round(n, 2), round(bz, 2), round(max(bt, abs(bz) + 0.3), 2), round(temp, 0)

def kp_at(t, now):
    since = t - (now - SHOCK_AGO)
    if since < -3 * 3600: return [1.33, 2.0, 1.67, 2.33, 1.0, 2.67, 0.67, 3.0][int(t // 10800) % 8]
    if since < 0: return 3.33
    h = since / 3600
    return min(7.33, 5.0 + 2.33 * (1 - math.exp(-h / 3))) if h < 12 else 6.67

def third(k): return round(round(k * 3) / 3, 2)

FLARES = [  # (Maximum vor … Sekunden, Dauer Anstieg, Abklingen, Klasse, Fluss)
    (52.5 * 3600, 1500, 2400, 'X1.3', 1.3e-4), (44 * 3600, 600, 900, 'C7.4', 7.4e-6), (30 * 3600, 700, 1300, 'M1.1', 1.1e-5),
    (21 * 3600, 500, 700, 'C3.2', 3.2e-6), (9 * 3600, 600, 800, 'C5.9', 5.9e-6), (130 * 60, 900, 1500, 'M5.2', 5.2e-5),
]

def xray_flux(t, now):
    f = 1.6e-6 * (1 + 0.25 * smooth(int(t // 60), 9, 90))
    for ago, rise, decay, _, peak in FLARES:
        tp = now - ago
        if tp - rise < t <= tp: f += peak * ((t - (tp - rise)) / rise) ** 2
        elif t > tp: f += peak * math.exp(-(t - tp) / decay)
    return f

def flare_class(f):
    for letter, base in (('X', 1e-4), ('M', 1e-5), ('C', 1e-6), ('B', 1e-7)):
        if f >= base: return f'{letter}{f / base:.1f}'
    return f'A{f / 1e-8:.1f}'

def carrington_l0(t):
    """Carrington-Länge des Mittelmeridians; Anker 21.12.2026 0 UT = 306,5° (aus TERRAs eigener Rechnung, deckt sich mit SWPC)."""
    t0 = datetime.datetime(2026, 12, 21, tzinfo=datetime.timezone.utc).timestamp()
    return (306.5 - (t - t0) / 86400 * 360 / 27.2753) % 360

REGIONS = [  # Nummer, Breite, Länge West (jetzt), Fläche, Flecken, Klasse, Magnetklasse, C/M/X-Wahrscheinlichkeit
    (4601, -14, 18, 980, 34, 'Fkc', 'BGD', 95, 60, 20), (4599, 22, -35, 240, 9, 'Dai', 'BG', 45, 10, 1), (4602, 8, 55, 60, 3, 'Cso', 'B', 15, 1, 1),
    (4598, -20, -62, 120, 4, 'Dso', 'B', 20, 5, 1), (4603, 15, -5, 20, 2, 'Bxo', 'B', 5, 1, 1),
]

def loc(lat, lonw): return f"{'N' if lat >= 0 else 'S'}{abs(round(lat)):02d}{'W' if lonw >= 0 else 'E'}{abs(round(lonw)):02d}"

def ovation(now):
    plat, plon = math.radians(80.79), math.radians(-72.76)
    # Sonnenpunkt grob: Länge aus der Uhrzeit, Breite −23° (Dezember)
    sub_lon = math.radians(((12 - (now % 86400) / 3600) * 15 + 180) % 360 - 180); sub_lat = math.radians(-23.0)
    def gm(lat, lon):
        s = math.sin(plat) * math.sin(lat) + math.cos(plat) * math.cos(lat) * math.cos(lon - plon)
        return math.asin(max(-1, min(1, s))), math.atan2(math.cos(lat) * math.sin(lon - plon), math.sin(plat) * math.cos(lat) * math.cos(lon - plon) - math.cos(plat) * math.sin(lat))
    _, noon = gm(sub_lat, sub_lon)
    out = []
    for lon in range(360):
        for lat in range(-90, 91):
            ml, mo = gm(math.radians(lat), math.radians(lon))
            colat = 90 - abs(math.degrees(ml))
            v = 0
            if colat < 45:
                night = 0.5 - 0.5 * math.cos(mo - noon)          # 0 mittags, 1 um Mitternacht
                centre = 19 + 9 * night; width = 3 + 4.5 * night
                v = int(round((35 + 60 * night) * math.exp(-((colat - centre) / width) ** 2)))
            out.append([lon, lat, v])
    return {'Observation Time': iso(now - 300), 'Forecast Time': iso(now + 2400), 'Data Format': '[Longitude, Latitude, Aurora]', 'coordinates': out}

USGS_SNAPSHOT = [  # id, mag, place, time, tsunami, sig, alert, lon, lat, depth  – USGS, M4.5+ vom 22.12.2026 (generated 1797934920000)
    ('us7000u7v7', 5, '111 km SW of Bandar Lampung, Indonesia', 1797931813456, 0, 385, None, 104.4741, -6.0516, 30.82),
    ('us7000u7uc', 4.9, '41 km WSW of Carahue, Chile', 1797918170246, 0, 369, None, -73.5616, -38.9123, 34.867),
    ('us7000u7u1', 4.7, '56 km ESE of Neiafu, Tonga', 1797911210062, 0, 340, None, -173.463, -18.7536, 10),
    ('us7000u7tr', 4.5, '53 km WSW of Carahue, Chile', 1797906041181, 0, 312, None, -73.7341, -38.8972, 32.091),
    ('us7000u7tf', 4.9, '176 km SE of Vilyuchinsk, Russia', 1797902179029, 0, 369, None, 160.2466, 51.8132, 23.278),
    ('us7000u7qu', 5.5, '54 km W of Atka, Alaska', 1797886024311, 1, 465, 'green', -174.9995, 52.2169, 118.503),
    ('us7000u7pn', 5.1, 'Izu Islands, Japan region', 1797879331717, 0, 400, None, 141.4622, 29.1149, 54.115),
    ('us7000u7nf', 4.6, '136 km S of Dampit, Indonesia', 1797872202307, 0, 326, None, 112.8761, -9.4352, 35),
    ('us7000u7n8', 4.9, '28 km W of Liuli, Tanzania', 1797871985186, 0, 369, None, 34.3729, -11.1023, 10),
    ('us7000u7lr', 4.5, '20 km SE of Ōfunato, Japan', 1797858954068, 0, 312, None, 141.9074, 38.9596, 56.682),
    ('us7000u7lg', 5.3, '32 km ESE of Erciş, Turkey', 1797856837432, 0, 432, None, 43.6766, 38.866, 10),
]

JPL_SNAPSHOT = {  # ssd-api.jpl.nasa.gov/cad.api?dist-max=10LD&date-min=now&date-max=%2B30&sort=date&fullname=true&diameter=true – gelesen am 22.12.2026
    'signature': {'version': '1.5', 'source': 'NASA/JPL SBDB Close Approach Data API'}, 'count': 8,
    'fields': ['des', 'orbit_id', 'jd', 'cd', 'dist', 'dist_min', 'dist_max', 'v_rel', 'v_inf', 't_sigma_f', 'h', 'diameter', 'diameter_sigma', 'fullname'],
    'data': [
        ['2026 YO1', '3', '2461398.280824941', '2026-Dec-23 18:44', '0.00640819304211868', '0.00638803550760317', '0.00642834786681097', '5.98549807655872', '5.91562355088844', '< 00:01', '28.168', None, None, '       (2026 YO1)'],
        ['2026 YG', '3', '2461398.443868627', '2026-Dec-23 22:39', '0.0209371159042915', '0.0208155373783526', '0.0210586880894017', '7.43422735269698', '7.41708933700412', '< 00:01', '27.123', None, None, '       (2026 YG)'],
        ['2026 YP', '3', '2461401.920323138', '2026-Dec-27 10:05', '0.00363128811550881', '0.00361581306187975', '0.00364673831420084', '2.32212392172884', '1.98109756583186', '00:08', '29.404', None, None, '       (2026 YP)'],
        ['2026 XO9', '3', '2461404.735997593', '2026-Dec-30 05:40', '0.0192973354635213', '0.0190650494727208', '0.0195296077681067', '10.4650763688662', '10.4518741588642', '00:05', '24.637', None, None, '       (2026 XO9)'],
        ['2026 XP5', '1', '2461409.086896924', '2027-Jan-03 14:05', '0.00558762575218712', '0.00541226180349474', '0.00576336336755681', '7.21485255703362', '7.14845369724857', '06:10', '25.525', None, None, '       (2026 XP5)'],
        ['2014 BP', '6', '2461419.155078974', '2027-Jan-13 15:43', '0.0221688007445832', '0.0221633575133901', '0.24949687882197', '10.4181499474939', '10.4066069071598', '7_17:14', '25.1', None, None, '       (2014 BP)'],
        ['2024 RR14', '12', '2461419.308535264', '2027-Jan-13 19:24', '0.0215595271204134', '0.0215585866401833', '0.0215604676007636', '8.04871385892945', '8.03334429685634', '< 00:01', '22.02', None, None, '       (2024 RR14)'],
        ['2025 AK3', '1', '2461423.155987942', '2027-Jan-17 15:45', '0.0167573325426929', '0.0139881738908769', '0.0397865197971053', '7.02202082895665', '6.99934060807486', '7_14:30', '26.17', None, None, '       (2025 AK3)'],
    ],
}

def swpc(path, now, old=False):
    m0 = int(now // 60) * 60
    if path == 'products/noaa-planetary-k-index.json':
        t0 = (int(now // 10800) - 1) * 10800  # letztes abgeschlossenes Intervall
        rows = [{'time_tag': iso(t0 - i * 10800, z=False), 'Kp': third(kp_at(t0 - i * 10800 + 5400, now)), 'a_running': int(2 + third(kp_at(t0 - i * 10800 + 5400, now)) ** 2 * 3), 'station_count': 8} for i in range(59, -1, -1)]
        if old: return [['time_tag', 'Kp', 'a_running', 'station_count']] + [[r['time_tag'].replace('T', ' ') + '.000', f"{r['Kp']:.2f}", str(r['a_running']), str(r['station_count'])] for r in rows]
        return rows
    if path == 'json/planetary_k_index_1m.json':
        out = []
        for i in range(357, -1, -1):
            t = m0 - 120 - i * 60; k = third(kp_at(t, now) + (smooth(int(t // 60), 7, 25) - 0.5) * 0.9)
            k = max(0, min(9, k)); base = round(k); out.append({'time_tag': iso(t, z=False), 'kp_index': base, 'estimated_kp': k, 'kp': f"{base}{'P' if k > base + 0.1 else 'M' if k < base - 0.1 else 'Z'}"})
        return out
    if path in ('products/geospace/propagated-solar-wind-1-hour.json', 'products/geospace/propagated-solar-wind.json'):
        n = 58 if '1-hour' in path else 7 * 1440
        head = ['time_tag', 'speed', 'density', 'temperature', 'bx', 'by', 'bz', 'bt', 'vx', 'vy', 'vz', 'propagated_time_tag']
        rows = [head]
        for i in range(n - 1, -1, -1):
            t = m0 - 300 - i * 60; v, dn, bz, bt, temp = wind_at(t, now)
            rest = math.sqrt(max(0, bt * bt - bz * bz)); a = smooth(int(t // 60), 11, 70) * 6.283
            rows.append([iso(t), v, dn, temp, round(rest * math.cos(a), 2), round(rest * math.sin(a), 2), bz, bt, -v, round(20 * math.sin(a), 1), round(15 * math.cos(a), 1), iso(t + 1.5e6 / v)])
        return rows
    if path == 'products/summary/solar-wind-speed.json':
        v = wind_at(m0 - 300, now)[0]
        return {'WindSpeed': str(round(v)), 'TimeStamp': iso(m0 - 300, z=False).replace('T', ' ') + '.000'} if old else [{'proton_speed': round(v), 'time_tag': iso(m0 - 300)}]
    if path == 'products/summary/solar-wind-mag-field.json':
        _, _, bz, bt, _ = wind_at(m0 - 300, now)
        return {'Bt': str(round(bt)), 'Bz': str(round(bz)), 'TimeStamp': iso(m0 - 300, z=False).replace('T', ' ') + '.000'} if old else [{'bt': round(bt), 'bz_gsm': round(bz), 'time_tag': iso(m0 - 300)}]
    if path in ('json/rtsw/rtsw_wind_1m.json', 'json/rtsw/rtsw_mag_1m.json'):
        out = []
        for i in range(0, 120):  # neueste zuerst, je Minute drei Sonden
            t = m0 - 120 - i * 60; v, dn, bz, bt, temp = wind_at(t, now)
            for src, active, k in (('SOLAR1', True, 1.0), ('ACE', False, 1.04), ('IMAP', False, 0.97)):
                if 'wind' in path: out.append({'time_tag': iso(t, z=False), 'active': active, 'source': src, 'proton_speed': round(v * k, 2), 'proton_temperature': round(temp * k), 'proton_density': round(dn * k, 2), 'proton_vx_gse': round(-v * k, 1), 'overall_quality': 0})
                else: out.append({'time_tag': iso(t, z=False), 'active': active, 'source': src, 'range': None, 'scale': None, 'bt': round(bt * k, 2), 'bx_gsm': 1.2, 'by_gsm': -2.1, 'bz_gsm': round(bz * k, 2), 'theta_gsm': 0.0, 'phi_gsm': 0.0, 'overall_quality': 0})
        return out
    if path == 'json/goes/primary/xrays-6-hour.json':
        out = []
        for i in range(359, -1, -1):
            t = m0 - 120 - i * 60; f = xray_flux(t, now)
            out.append({'time_tag': iso(t), 'satellite': 18, 'flux': f * 0.08, 'observed_flux': f * 0.082, 'electron_correction': 3.9e-9, 'electron_contaminaton': False, 'energy': '0.05-0.4nm'})
            out.append({'time_tag': iso(t), 'satellite': 18, 'flux': f, 'observed_flux': f * 1.01, 'electron_correction': 3.6e-9, 'electron_contaminaton': False, 'energy': '0.1-0.8nm'})
        return out
    if path in ('json/goes/primary/xray-flares-7-day.json', 'json/goes/primary/xray-flares-latest.json'):
        rows = []
        for ago, rise, decay, cls, peak in FLARES:
            tp = int((now - ago) // 60) * 60
            rows.append({'time_tag': iso(tp - rise), 'begin_time': iso(tp - rise), 'begin_class': flare_class(peak * 0.08), 'max_time': iso(tp), 'max_class': cls, 'max_xrlong': peak, 'max_ratio': None, 'max_ratio_time': None,
                         'current_int_xrlong': peak * 600, 'end_time': iso(tp + int(decay * 0.69 // 60) * 60), 'end_class': flare_class(peak * 0.5), 'satellite': 18})
        if 'latest' in path:
            last = dict(rows[-1]); f = xray_flux(m0 - 120, now)
            return [{'time_tag': iso(m0 - 120), 'satellite': 18, 'current_class': flare_class(f), 'current_ratio': 0.03, 'current_int_xrlong': last['current_int_xrlong'], 'begin_time': last['begin_time'], 'begin_class': last['begin_class'],
                     'max_time': last['max_time'], 'max_class': last['max_class'], 'max_xrlong': last['max_xrlong'], 'end_time': last['end_time'], 'max_ratio_time': 'Unk', 'max_ratio': None, 'end_class': last['end_class']}]
        return rows
    if path == 'json/solar_regions.json':
        out = []
        day0 = int(now // 86400) * 86400 - 86400  # jüngster Bericht: gestern, gültig um 24 UT
        for d in range(0, 3):
            valid = day0 - d * 86400 + 86400
            for num, lat, lonw, area, spots, cls, mag, pc, pm, px in REGIONS:
                w = lonw - (now - valid) / 86400 * 13.2
                out.append({'observed_date': iso(day0 - d * 86400)[:10], 'region': num, 'latitude': lat, 'longitude': -round(w), 'location': loc(lat, w), 'carrington_longitude': round((carrington_l0(valid) + w) % 360),
                            'old_carrington_longitude': round((carrington_l0(valid) + w + 3) % 360), 'area': max(10, area - d * 40), 'spot_class': cls, 'extent': max(1, area // 60), 'number_spots': spots, 'mag_class': mag, 'mag_string': None,
                            'status': 'f', 'c_xray_events': 2 if num == 4601 else 0, 'm_xray_events': 1 if num == 4601 else 0, 'x_xray_events': 0, 'proton_events': None, 's_flares': 0, 'impulse_flares_1': 0, 'impulse_flares_2': 0,
                            'impulse_flares_3': 0, 'impulse_flares_4': 0, 'protons': None, 'c_flare_probability': pc, 'm_flare_probability': pm, 'x_flare_probability': px, 'proton_probability': 5 if num == 4601 else 1,
                            'first_date': iso(day0 - 6 * 86400, z=False)})
        return out
    if path == 'json/ovation_aurora_latest.json': return ovation(now)
    if path == 'products/alerts.json':
        def msg(code, serial, t, body): return f"Space Weather Message Code: {code}\r\nSerial Number: {serial}\r\nIssue Time: {datetime.datetime.fromtimestamp(t, datetime.timezone.utc).strftime('%Y %b %d %H%M UTC')}\r\n\r\n{body}\r\n\r\nNOAA Space Weather Scale descriptions can be found at\nwww.swpc.noaa.gov/noaa-scales-explanation"
        def stamp(t): return datetime.datetime.fromtimestamp(t, datetime.timezone.utc).strftime('%Y-%m-%d %H:%M:%S.') + '543'
        items = [
            ('K07A', now - 2400, msg('ALTK07', 212, now - 2400, 'ALERT: Geomagnetic K-index of 7\r\nThreshold Reached: ' + iso(now - 2500) + '\r\nSynoptic Period: 1200-1500 UTC\r\n\r\nNOAA Scale: G3 - Strong')),
            ('K06W', now - 9000, msg('WARK06', 655, now - 9000, 'EXTENDED WARNING: Geomagnetic K-index of 6 expected\r\nNOAA Scale: G2 - Moderate')),
            ('XM5A', now - 7500, msg('ALTXMF', 388, now - 7500, 'ALERT: X-Ray Flux exceeded M5\r\nThreshold Reached: ' + iso(now - 7800) + '\r\nNOAA Scale: R2 - Moderate')),
            ('K04W', now - 50000, msg('WARK04', 5466, now - 50000, 'CANCEL WARNING: Geomagnetic K-index of 4 expected')),
            ('A30F', now - 90000, msg('WATA30', 301, now - 90000, 'WATCH: Geomagnetic Storm Category G3 Predicted\r\nHighest Storm Level Predicted by Day:\r\nG3 (Strong)')),
            ('XM5S', now - 187000, msg('SUMXM5', 120, now - 187000, 'SUMMARY: X-ray Event exceeded M5\r\nBegin Time: ' + iso(now - 190000) + '\r\nX-ray Class: X1.3\r\nLocation: S14E04')),
        ]
        return [{'product_id': p, 'issue_datetime': stamp(t), 'message': m} for p, t, m in items]
    if path == 'products/noaa-scales.json':
        d = lambda off: iso(now + off * 86400)[:10]
        day = lambda off, live, g: {'DateStamp': d(off), 'TimeStamp': iso(now)[11:19] if live else '00:00:00',
                                    'R': {'Scale': '2' if live else None, 'Text': 'moderate' if live else None, 'MinorProb': None if live else '65', 'MajorProb': None if live else '20'},
                                    'S': {'Scale': '0' if live else None, 'Text': 'none' if live else None, 'Prob': None if live else '10'}, 'G': {'Scale': str(g), 'Text': ['none', 'minor', 'moderate', 'strong', 'severe', 'extreme'][g]}}
        return {'0': day(0, True, 3), '1': day(0, False, 3), '2': day(1, False, 1), '3': day(2, False, 0), '-1': day(-1, True, 1)}
    return None

def donki(service, now):
    a_start = now - 52 * 3600; b_start = now - 110 * 60; c_start = now - 20 * 3600
    def ana(t21, lat, lon, half, speed, typ, feat, enlil=None, most=True):
        return {'isMostAccurate': most, 'time21_5': iso(t21, sec=False), 'latitude': lat, 'longitude': lon, 'halfAngle': half, 'speed': speed, 'type': typ, 'featureCode': feat, 'imageType': 'running difference',
                'measurementTechnique': 'SWPC_CAT', 'note': 'Testdaten', 'levelOfData': 0, 'tilt': None, 'minorHalfWidth': None, 'speedMeasuredAtHeight': 18.5, 'submissionTime': iso(t21 + 7200, sec=False),
                'link': 'https://example.invalid/DONKI/view/CMEAnalysis/1/-1', 'enlilList': enlil}
    enlil = [{'modelCompletionTime': iso(a_start + 9 * 3600, sec=False), 'au': 2.0, 'estimatedShockArrivalTime': iso(now - 16.5 * 3600, sec=False), 'estimatedDuration': 24.1, 'rmin_re': 5.6, 'kp_18': None, 'kp_90': 5, 'kp_135': 7, 'kp_180': 7,
              'isEarthGB': False, 'isEarthMinorImpact': False, 'link': 'https://example.invalid/enlil/1', 'impactList': [{'isGlancingBlow': False, 'isMinorImpact': False, 'location': 'STEREO A', 'arrivalTime': iso(now - 12 * 3600, sec=False)}],
              'cmeIDs': [iso(a_start) [:19] + '-CME-001']}]
    cid = lambda t: iso(t)[:19] + '-CME-001'
    cmes = [
        {'activityID': cid(a_start), 'catalog': 'M2M_CATALOG', 'startTime': iso(a_start, sec=False), 'instruments': [{'displayName': 'SOHO: LASCO/C2'}, {'displayName': 'SOHO: LASCO/C3'}], 'sourceLocation': 'S14E11', 'activeRegionNum': 14601,
         'note': 'Testdaten', 'submissionTime': iso(a_start + 14400, sec=False), 'versionId': 2, 'link': 'https://example.invalid/DONKI/view/CME/1/-1',
         'cmeAnalyses': [ana(a_start + 3.6 * 3600, -8, -4, 42, 1010, 'O', 'LE', enlil), ana(a_start + 2.9 * 3600, -10, -2, 45, 1350, 'O', 'SH', enlil), ana(a_start + 3.2 * 3600, -9, -3, 40, 1180, 'O', 'LE', None, most=False)],
         'linkedEvents': [{'activityID': iso(now - 52.5 * 3600 - 1500)[:19] + '-FLR-001'}]},
        {'activityID': cid(c_start), 'catalog': 'M2M_CATALOG', 'startTime': iso(c_start, sec=False), 'instruments': [{'displayName': 'STEREO A: SECCHI/COR2'}], 'sourceLocation': '', 'activeRegionNum': None, 'note': 'Testdaten',
         'submissionTime': iso(c_start + 20000, sec=False), 'versionId': 1, 'link': 'https://example.invalid/DONKI/view/CME/2/-1', 'cmeAnalyses': [ana(c_start + 6.5 * 3600, 25, 112, 30, 610, 'C', 'LE')], 'linkedEvents': None},
        {'activityID': cid(b_start), 'catalog': 'M2M_CATALOG', 'startTime': iso(b_start, sec=False), 'instruments': [{'displayName': 'SOHO: LASCO/C2'}], 'sourceLocation': 'S14W17', 'activeRegionNum': 14601, 'note': 'Testdaten',
         'submissionTime': iso(now - 1800, sec=False), 'versionId': 1, 'link': 'https://example.invalid/DONKI/view/CME/3/-1', 'cmeAnalyses': [ana(b_start + 4.9 * 3600, -12, 20, 36, 840, 'C', 'LE')],
         'linkedEvents': [{'activityID': iso(now - 130 * 60 - 900)[:19] + '-FLR-001'}]},
    ]
    if service == 'CME': return cmes
    if service == 'CMEAnalysis':
        out = []
        for c in cmes:
            for a in c['cmeAnalyses']:
                if not a['isMostAccurate']: continue
                b = {k: v for k, v in a.items() if k not in ('enlilList', 'levelOfData')}
                b.update({'associatedCMEID': c['activityID'], 'associatedCMEstartTime': c['startTime'], 'catalog': 'M2M_CATALOG', 'dataLevel': '0', 'versionId': 1}); out.append(b)
        return out
    if service == 'FLR':
        mk = lambda tp, rise, decay, cls, where, cme: {'flrID': iso(tp - rise)[:19] + '-FLR-001', 'catalog': 'M2M_CATALOG', 'instruments': [{'displayName': 'GOES-P: EXIS 1.0-8.0'}], 'beginTime': iso(tp - rise, sec=False), 'peakTime': iso(tp, sec=False),
                                                 'endTime': iso(tp + decay, sec=False), 'classType': cls, 'sourceLocation': where, 'activeRegionNum': 14601, 'note': 'Testdaten', 'submissionTime': iso(tp + 7200, sec=False), 'versionId': 1,
                                                 'link': 'https://example.invalid/DONKI/view/FLR/1/-1', 'linkedEvents': [{'activityID': cme}]}
        return [mk(int((now - 52.5 * 3600) // 60) * 60, 1500, 1680, 'X1.3', 'S14E11', cid(a_start)), mk(int((now - 130 * 60) // 60) * 60, 900, 1020, 'M5.2', 'S14W17', cid(b_start))]
    if service == 'GST':
        t0 = int((now - 12 * 3600) // 10800) * 10800
        return [{'gstID': iso(t0)[:19] + '-GST-001', 'startTime': iso(t0, sec=False), 'allKpIndex': [{'observedTime': iso(t0 + (i + 1) * 10800, sec=False), 'kpIndex': k, 'source': 'NOAA'} for i, k in enumerate([6.0, 6.67, 7.0])],
                 'link': 'https://example.invalid/DONKI/view/GST/1/-1', 'linkedEvents': [{'activityID': cid(a_start)}], 'submissionTime': iso(now - 3600, sec=False), 'versionId': 1}]
    if service == 'IPS':
        return [{'catalog': 'M2M_CATALOG', 'activityID': iso(now - SHOCK_AGO)[:19] + '-IPS-001', 'location': 'Earth', 'eventTime': iso(now - SHOCK_AGO, sec=False), 'submissionTime': iso(now - 40000, sec=False), 'versionId': 1,
                 'link': 'https://example.invalid/DONKI/view/IPS/1/-1', 'instruments': [{'displayName': 'DSCOVR: PLASMAG'}], 'linkedEvents': [{'activityID': cid(a_start)}]}]
    return None

def usgs(now):
    shift = now * 1000 - 600000 - USGS_SNAPSHOT[0][3]
    feats = []
    for i, m, place, t, tsu, sig, alert, lon, lat, depth in USGS_SNAPSHOT:
        feats.append({'type': 'Feature', 'properties': {'mag': m, 'place': place, 'time': int(t + shift), 'updated': int(t + shift + 1200000), 'tz': None, 'url': f'https://earthquake.usgs.gov/earthquakes/eventpage/{i}',
                      'detail': f'https://earthquake.usgs.gov/earthquakes/feed/v1.0/detail/{i}.geojson', 'felt': None, 'cdi': None, 'mmi': None, 'alert': alert, 'status': 'reviewed', 'tsunami': tsu, 'sig': sig, 'net': 'us', 'code': i[2:],
                      'ids': f',{i},', 'sources': ',us,', 'types': ',origin,phase-data,', 'nst': 60, 'dmin': 1.2, 'rms': 0.7, 'gap': 70, 'magType': 'mb', 'type': 'earthquake', 'title': f'M {m} - {place}'},
                      'geometry': {'type': 'Point', 'coordinates': [lon, lat, depth]}, 'id': i})
    return {'type': 'FeatureCollection', 'metadata': {'generated': int(now * 1000), 'url': 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_day.geojson', 'title': 'USGS Magnitude 4.5+ Earthquakes, Past Day (Testkopie, Zeiten verschoben)',
            'status': 200, 'api': '2.8.2', 'count': len(feats)}, 'features': feats, 'bbox': [-174.9995, -38.9123, 10, 160.2466, 52.2169, 118.503]}

def celestrak(now, fmt='csv'):
    """Bahnelemente im OMM-Format. Bahnform wie ISS und Tiangong; Epoche und Lage im Umlauf für den Test gesetzt (keine echten Elemente!)."""
    ep = now - 5 * 3600 - 1234
    epoch = datetime.datetime.fromtimestamp(ep, datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%S.') + '482112'
    days = ep / 86400
    sats = [('ISS (ZARYA)', '1998-067A', 15.49503867, .0007662, 51.6332, (348.5 - 5.0 * days) % 360, 61.87, (days * 15.49503867 * 360) % 360, 25544, 58151, .00019587, .00010553),
            ('ISS (NAUKA)', '2021-066A', 15.49503867, .0007662, 51.6332, (348.5 - 5.0 * days) % 360, 61.87, (days * 15.49503867 * 360) % 360, 49044, 30010, .00019587, .00010553),
            ('CSS (TIANHE)', '2021-035A', 15.60384, .0005412, 41.4655, (112.3 - 4.9 * days) % 360, 201.4, (days * 15.60384 * 360 + 140) % 360, 48274, 32002, .00021, .00012)]
    if fmt == 'json':
        return json.dumps([{'OBJECT_NAME': n, 'OBJECT_ID': i, 'EPOCH': epoch, 'MEAN_MOTION': mm, 'ECCENTRICITY': e, 'INCLINATION': inc, 'RA_OF_ASC_NODE': round(ra, 4), 'ARG_OF_PERICENTER': ap, 'MEAN_ANOMALY': round(ma, 4), 'EPHEMERIS_TYPE': 0,
                            'CLASSIFICATION_TYPE': 'U', 'NORAD_CAT_ID': cat, 'ELEMENT_SET_NO': 999, 'REV_AT_EPOCH': rev, 'BSTAR': bs, 'MEAN_MOTION_DOT': md, 'MEAN_MOTION_DDOT': 0} for n, i, mm, e, inc, ra, ap, ma, cat, rev, bs, md in sats]), 'application/json'
    head = 'OBJECT_NAME,OBJECT_ID,EPOCH,MEAN_MOTION,ECCENTRICITY,INCLINATION,RA_OF_ASC_NODE,ARG_OF_PERICENTER,MEAN_ANOMALY,EPHEMERIS_TYPE,CLASSIFICATION_TYPE,NORAD_CAT_ID,ELEMENT_SET_NO,REV_AT_EPOCH,BSTAR,MEAN_MOTION_DOT,MEAN_MOTION_DDOT'
    rows = [f'{n},{i},{epoch},{mm},{e},{inc},{ra:.4f},{ap},{ma:.4f},0,U,{cat},999,{rev},{bs},{md},0' for n, i, mm, e, inc, ra, ap, ma, cat, rev, bs, md in sats]
    return '\r\n'.join([head] + rows) + '\r\n', 'text/csv'

def handle(full_path):
    """→ (Status, Körper, Inhaltstyp) oder None."""
    path, _, query = full_path.partition('?')
    rest = path[len('/mock/live/'):]
    now = time.time()
    old = False
    if rest.startswith('fail/'): return (503, b'Service Unavailable', 'text/plain')
    if rest.startswith('slow/'): time.sleep(30); rest = rest[5:]
    if rest.startswith('old/'): old = True; rest = rest[4:]
    data = None
    if rest.startswith('swpc/'): data = swpc(rest[5:], now, old)
    elif rest.startswith('donki/'): data = donki(rest[6:], now)
    elif rest.startswith('usgs/'): data = usgs(now)
    elif rest.startswith('celestrak/'):
        body, ctype = celestrak(now, 'json' if 'FORMAT=json' in query or 'FORMAT=JSON' in query else 'csv')
        return (200, body.encode(), ctype)
    elif rest.startswith('jpl/'): data = JPL_SNAPSHOT
    if data is None: return (404, b'not found', 'text/plain')
    return (200, json.dumps(data, separators=(',', ':')).encode(), 'application/json')
