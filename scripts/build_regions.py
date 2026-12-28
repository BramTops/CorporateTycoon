"""Builds public/data/regions.json: the sales regions of the map, merged and split from Natural Earth countries.

Needs `pip install shapely`. Large countries are split into the cells nearest to seed points (Voronoi), which gives
the straight inland borders of the original game's map.
"""
import json
from pathlib import Path
from shapely import MultiPoint, Point, maximum_inscribed_circle, set_precision, voronoi_polygons
from shapely.geometry import Polygon, box
from shapely.ops import unary_union

ROOT = Path(__file__).resolve().parent.parent

# id: (name, wealth 0..1, population in millions for split countries or None, member countries)
REGIONS = {
  'alaska': ('Alaska', .72, 1, ''), 'wcanada': ('Western Canada', .85, 12, ''), 'ontario': ('Ontario', .86, 16, ''), 'quebec': ('Quebec & Atlantic', .80, 11, ''), 'ncanada': ('Northern Canada', .62, .5, ''),
  'uspacnw': ('U.S. Northwest', .92, 18, ''), 'uswest': ('U.S. West Coast', 1, 47, ''), 'usmount': ('U.S. Mountain States', .85, 20, ''), 'ustexas': ('U.S. South Central', .88, 42, ''),
  'usmidwest': ('U.S. Midwest', .88, 68, ''), 'ussouth': ('U.S. Southeast', .86, 66, ''), 'useast': ('U.S. East Coast', 1, 66, ''), 'greenland': ('Greenland', .5, None, 'GL'),
  'mexico': ('Mexico', .48, None, 'MX'), 'camerica': ('Central America', .30, None, 'GT BZ SV HN NI CR PA'),
  'caribbean': ('Caribbean', .36, None, 'CU JM HT DO PR BS TC KY VI VG AI MF SX BL KN AG MS GP DM MQ LC VC BB GD TT AW CW BQ BM'),
  'andesn': ('Northern Andes', .38, None, 'CO VE EC GY SR GF'), 'andesc': ('Peru & Bolivia', .34, None, 'PE BO'),
  'amazon': ('Amazonia', .30, 25, ''), 'brazilne': ('Eastern Brazil', .36, 60, ''), 'brazils': ('Southern Brazil', .56, 115, ''),
  'argentina': ('Argentina', .54, None, 'AR UY PY FK'), 'chile': ('Chile', .60, None, 'CL'),
  'britain': ('British Isles', .92, None, 'GB IE IM JE GG'), 'nordic': ('Scandinavia', .96, None, 'NO SE DK FI AX FO'), 'iceland': ('Iceland', .9, None, 'IS'),
  'france': ('France', .90, None, 'FR MC'), 'iberia': ('Iberia', .74, None, 'ES PT AD GI'), 'germany': ('Germany', .96, None, 'DE'), 'benelux': ('Benelux', .97, None, 'NL BE LU'),
  'italy': ('Italy', .82, None, 'IT SM VA MT'), 'alps': ('Alps & Danube', .84, None, 'CH AT LI CZ SK HU SI'), 'poland': ('Poland & Baltics', .66, None, 'PL LT LV EE'),
  'balkans': ('Balkans', .48, None, 'HR BA RS ME XK AL MK GR BG RO'), 'ukraine': ('Ukraine & Belarus', .36, None, 'UA BY MD'),
  'russiaw': ('Western Russia', .58, 95, ''), 'urals': ('Urals', .50, 27, ''), 'siberia': ('Siberia', .42, 17, ''), 'fareast': ('Russian Far East', .44, 6, ''),
  'turkey': ('Turkey & Caucasus', .52, None, 'TR GE AM AZ CY'), 'levant': ('Levant & Iraq', .44, None, 'SY LB IL PS JO IQ'), 'arabia': ('Arabia', .74, None, 'SA YE OM AE QA BH KW'),
  'iran': ('Iran', .40, None, 'IR'), 'casia': ('Central Asia', .36, None, 'KZ UZ TM KG TJ'),
  'maghreb': ('Maghreb', .34, None, 'MA EH DZ TN'), 'egypt': ('Egypt & Libya', .36, None, 'EG LY'), 'sahel': ('Sahel', .14, None, 'MR ML NE TD BF'),
  'wafrica': ('West Africa', .20, None, 'SN GM GW GN SL LR CI GH TG BJ CV'), 'nigeria': ('Nigeria', .26, None, 'NG CM GQ ST'), 'congo': ('Congo Basin', .14, None, 'CD CG GA CF'),
  'sudan': ('Sudan', .16, None, 'SD SS'), 'horn': ('Horn of Africa', .16, None, 'ET ER DJ SO'), 'eafrica': ('East Africa', .20, None, 'KE TZ UG RW BI'),
  'angola': ('Angola & Zambia', .22, None, 'AO ZM'), 'mozambique': ('Mozambique & Zimbabwe', .16, None, 'MZ ZW MW'), 'safrica': ('South Africa', .50, None, 'ZA NA BW LS SZ'), 'madagascar': ('Madagascar', .16, None, 'MG MU RE SC KM YT'),
  'pakistan': ('Pakistan & Afghanistan', .22, None, 'PK AF'), 'indian': ('Northern India', .32, 800, 'NP BT'), 'indias': ('Southern India', .38, 560, 'LK MV'), 'bengal': ('Bengal & Myanmar', .24, None, 'BD MM'),
  'chinaw': ('Western China', .38, 110, ''), 'chinan': ('Northern China', .62, 520, ''), 'chinas': ('Southern China', .64, 760, 'HK MO'), 'mongolia': ('Mongolia', .30, None, 'MN'),
  'korea': ('Korea', .82, None, 'KR KP'), 'japan': ('Japan', .94, None, 'JP'), 'indochina': ('Indochina', .38, None, 'TH VN LA KH'), 'taiwan': ('Taiwan & Philippines', .50, None, 'TW PH PW'),
  'malaya': ('Malaya & Sumatra', .52, 60, 'MY SG BN'), 'indonesia': ('Indonesia', .38, 210, 'TL'), 'newguinea': ('New Guinea', .22, 12, 'PG SB VU NC'),
  'waustralia': ('Western Australia', .88, 5, ''), 'eaustralia': ('Eastern Australia', .92, 21, 'NF'), 'nzealand': ('New Zealand', .86, None, 'NZ'),
}
# country: [(lat, lon, region)]
SPLIT = {
  'US': [(64, -152, 'alaska'), (58, -133, 'alaska'), (52, 175, 'alaska'), (46, -119, 'uspacnw'), (45, -110, 'uspacnw'), (36.5, -119, 'uswest'), (21, -157, 'uswest'), (39, -107, 'usmount'), (34, -109, 'usmount'),
         (32, -98, 'ustexas'), (43, -96, 'usmidwest'), (41, -88, 'usmidwest'), (33, -87, 'ussouth'), (30, -82, 'ussouth'), (35, -80, 'ussouth'), (41, -75.5, 'useast'), (45, -70, 'useast')],
  'CA': [(53, -122, 'wcanada'), (53, -110, 'wcanada'), (53, -101, 'wcanada'), (50, -86, 'ontario'), (44, -79, 'ontario'), (51, -72, 'quebec'), (46, -65, 'quebec'), (54, -61, 'quebec'), (66, -132, 'ncanada'), (66, -115, 'ncanada'), (66, -98, 'ncanada'), (70, -80, 'ncanada'), (79, -85, 'ncanada'), (62, -72, 'quebec')],
  'BR': [(-4, -62, 'amazon'), (-5, -53, 'amazon'), (-12, -55, 'amazon'), (-8, -41, 'brazilne'), (-15, -45, 'brazilne'), (-23, -48, 'brazils'), (-29, -53, 'brazils')],
  'RU': [(56, 38, 'russiaw'), (66, 38, 'russiaw'), (46, 42, 'russiaw'), (57, 61, 'urals'), (67, 66, 'urals'), (54, 53, 'urals'), (60, 90, 'siberia'), (70, 100, 'siberia'), (55, 108, 'siberia'), (62, 135, 'fareast'), (50, 131, 'fareast'), (66, 165, 'fareast'), (66, -175, 'fareast')],
  'CN': [(41, 84, 'chinaw'), (32, 88, 'chinaw'), (37, 97, 'chinaw'), (39, 112, 'chinan'), (46, 126, 'chinan'), (36, 118, 'chinan'), (28, 115, 'chinas'), (26, 105, 'chinas'), (31, 119, 'chinas')],
  'IN': [(28, 77, 'indian'), (25, 85, 'indian'), (26, 93, 'indian'), (24, 72, 'indian'), (15, 77, 'indias'), (18, 81, 'indias')],
  'ID': [(-1, 102, 'malaya'), (-3, 114, 'indonesia'), (-8, 112, 'indonesia'), (-3, 122, 'indonesia'), (-4, 137, 'newguinea'), (-6, 130, 'indonesia')],
  'AU': [(-25, 122, 'waustralia'), (-20, 133, 'waustralia'), (-28, 146, 'eaustralia'), (-19, 145, 'eaustralia'), (-34, 139, 'eaustralia'), (-42, 146.5, 'eaustralia')],
}
# Regions that count as neighbours across water
SEA = '''alaska-fareast greenland-ncanada greenland-iceland iceland-britain iceland-nordic britain-france britain-benelux britain-nordic nordic-germany nordic-poland iberia-maghreb italy-maghreb italy-balkans
italy-france balkans-turkey balkans-egypt caribbean-ussouth caribbean-mexico caribbean-andesn caribbean-camerica arabia-horn arabia-egypt madagascar-mozambique madagascar-eafrica japan-korea japan-fareast japan-chinas
taiwan-chinas taiwan-japan taiwan-indonesia taiwan-malaya indonesia-malaya indonesia-waustralia indonesia-newguinea newguinea-eaustralia eaustralia-nzealand malaya-indochina korea-chinan indias-bengal arabia-iran arabia-sudan
brazilne-wafrica'''.split()
SKIP = {'AQ', 'TF', 'HM', 'GS', 'IO', 'SH', 'PN', 'UM', 'CC', 'CX', 'PM', 'AS', 'CK', 'NU', 'TO', 'WS', 'WF', 'PF', 'TV', 'KI', 'NR', 'MH', 'FM', 'MP', 'GU', 'FJ'} # too small or remote to sell in

countries = {c['cc']: c for c in json.loads((ROOT / 'data-raw/countries.json').read_text('utf8'))}
def shape(cc):
  """Even-odd combination of the rings: holes and islands alike."""
  out = Polygon()
  for ring in countries[cc]['rings']:
    if len(ring) > 3: out = out.symmetric_difference(Polygon(ring).buffer(0))
  return out.intersection(box(-10, 40, 15, 60)) if cc == 'FR' else out  # without the overseas departments

parts = {k: [] for k in REGIONS}
used = set(SKIP)
for rid, (_, _, _, ccs) in REGIONS.items():
  for cc in ccs.split():
    assert cc not in used, f'{cc} used twice'
    used.add(cc); parts[rid].append(shape(cc))
for cc, seeds in SPLIT.items():
  used.add(cc)
  land, world = shape(cc), Polygon([(-200, -95), (200, -95), (200, 95), (-200, 95)])
  for cell in voronoi_polygons(MultiPoint([(lon, lat) for lat, lon, _ in seeds]), extend_to=world).geoms:
    rid = next(r for lat, lon, r in seeds if cell.contains(Point(lon, lat)))
    parts[rid].append(land.intersection(cell))
missing = set(countries) - used
assert not missing, f'not assigned: {[(c, countries[c]["name"]) for c in missing]}'

shapes = {rid: unary_union([set_precision(p, 1e-4) for p in ps]) for rid, ps in parts.items()}
links = {rid: set() for rid in REGIONS}
ids = list(REGIONS)
for i, a in enumerate(ids):
  wide = shapes[a].buffer(0.12)
  for b in ids[i + 1:]:
    if wide.intersects(shapes[b]): links[a].add(b); links[b].add(a)
for pair in SEA:
  a, b = pair.split('-'); links[a].add(b); links[b].add(a)
seen, todo = {ids[0]}, [ids[0]]
while todo:
  for n in links[todo.pop()] - seen: seen.add(n); todo.append(n)
assert len(seen) == len(ids), f'unreachable: {set(ids) - seen}'

out = []
for rid, (name, wealth, pop, ccs) in REGIONS.items():
  polys = sorted((g for g in getattr(shapes[rid], 'geoms', [shapes[rid]]) if g.geom_type == 'Polygon'), key=lambda g: -g.area)
  polys = [g for k, g in enumerate(polys) if k == 0 or g.area > 0.02]
  c = maximum_inscribed_circle(polys[0]).coords[0]
  rings = [[[round(x, 3), round(y, 3)] for x, y in r.coords] for g in polys for r in (g.exterior, *g.interiors)]
  out.append({'id': rid, 'name': name, 'wealth': wealth, 'pop': round((pop or 0) + sum(countries[cc]['pop'] for cc in ccs.split()), 1),
    'lat': round(c[1], 2), 'lon': round(c[0], 2), 'near': sorted(ids.index(n) for n in links[rid]), 'rings': rings})
path = ROOT / 'public/data/regions.json'
path.write_text(json.dumps(out, separators=(',', ':'), ensure_ascii=False), 'utf8')
print(len(out), 'regions', path.stat().st_size // 1024, 'KB')
for r in out: print(f"{r['name']:24} pop {r['pop']:7} at {r['lat']:6},{r['lon']:7} near {', '.join(ids[n] for n in r['near'])}")
