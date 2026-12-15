"""
Trait de côte détaillé des ports dans une carte d'ensemble : la terre de la carte (polygones au 100 m, sans jetées ni bassins)
est remplacée, dans l'emprise de chaque port, par une géométrie fine :
  - osm:<zone>:<dossier>   chemins natural=coastline d'OpenStreetMap (terre à gauche), polygonisés sur l'emprise de la zone,
                           plus les jetées, digues et quais cartographiés en surface (osm__ouvrages.json, étape « ouvrages ») ;
  - ts:<fichier>:<EXPORT>:<S,N,W,E>   anneaux d'un autre module de terre (ex. limite terre-mer du SHOM à Calais), découpés.
Les trous (bassins fermés) sont comblés, comme dans trait_de_cote.py.

Usage : python3 -I scripts/cartes/terre_ports.py <terre.ts> <EXPORT> <titre> <source> [<source> …]   (nécessite shapely)
  ex. : python3 -I scripts/cartes/terre_ports.py src/core/charts/pasdecalais-land.ts PDC_LAND "Pas-de-Calais" \\
          osm:dov:../donnees-dov/dov/decoupe osm:fol:… ts:src/core/charts/calais-land.ts:CAL_LAND:50.95,50.99,1.80,1.90
Le module est réécrit en place ; la ligne d'en-tête « Ports détaillés » liste les sources (relancer depuis l'original pour refaire).
"""
import json, re, sys
from shapely.geometry import LineString, Polygon, box, Point
from shapely.ops import polygonize, unary_union

# emprises des zones (identiques à scripts/cartes/telecharger.sh) : lat min, lat max, lon min, lon max
ZONES = {
    'dov': (51.08, 51.16, 1.20, 1.42), 'bou': (50.69, 50.77, 1.54, 1.65), 'dun': (50.99, 51.08, 2.10, 2.44),
    'fol': (51.06, 51.11, 1.12, 1.22), 'ram': (51.31, 51.36, 1.37, 1.45), 'gbz': (36.10, 36.18, -5.38, -5.32),
    'alg': (36.10, 36.22, -5.48, -5.38), 'tng': (35.84, 35.92, -5.56, -5.44), 'ceu': (35.86, 35.92, -5.36, -5.27),
    'tar': (35.99, 36.04, -5.63, -5.58), 'oue': (48.42, 48.49, -5.16, -5.02), 'cqt': (48.33, 48.40, -4.81, -4.70),
}


def rings_ts(path, name):
    txt = open(path).read()
    body = txt[txt.index(f'export const {name}'):]
    body = body[body.index('['):]
    out = []
    for m in re.finditer(r'\[([-0-9.,\s]+)\]', body):
        v = [float(x) for x in m.group(1).split(',') if x.strip()]
        pts = list(zip(v[::2], v[1::2]))
        if len(pts) >= 4:
            out.append(Polygon(pts).buffer(0))
    return out


def osm_land(zone, dossier):
    S, N, W, E = ZONES[zone]
    bb = box(W, S, E, N)
    els = json.load(open(f'{dossier}/osm__ouvrages.json'))['elements']
    coast = [LineString([(p['lon'], p['lat']) for p in e['geometry']]) for e in els
             if e.get('type') == 'way' and e.get('tags', {}).get('natural') == 'coastline' and len(e.get('geometry', [])) >= 2]
    if not coast:
        return None, bb
    lines = [c.intersection(bb) for c in coast]
    polys = list(polygonize(unary_union([g for g in lines if not g.is_empty] + [bb.boundary])))
    votes = [0] * len(polys)
    eps = 2e-6
    for c in lines:
        for seg in (getattr(c, 'geoms', None) or [c]):
            cs = list(seg.coords)
            for (x1, y1), (x2, y2) in zip(cs, cs[1:]):
                dx, dy = x2 - x1, y2 - y1
                L = (dx * dx + dy * dy) ** 0.5
                if L < 1e-9:
                    continue
                mx, my, nx, ny = (x1 + x2) / 2, (y1 + y2) / 2, -dy / L * eps, dx / L * eps
                for i, p in enumerate(polys):  # à gauche : terre ; à droite : mer
                    if p.contains(Point(mx + nx, my + ny)):
                        votes[i] += 1
                    elif p.contains(Point(mx - nx, my - ny)):
                        votes[i] -= 1
    land = [p for p, v in zip(polys, votes) if v > 0]
    for e in els:
        t = e.get('tags', {})
        g = e.get('geometry', [])
        if e.get('type') == 'way' and t.get('man_made') in ('pier', 'breakwater', 'quay') and len(g) >= 4 and g[0] == g[-1]:
            land.append(Polygon([(p['lon'], p['lat']) for p in g]).buffer(0))
    return unary_union(land).intersection(bb), bb


def main():
    path, name, titre, *sources = sys.argv[1:]
    base = unary_union(rings_ts(path, name))
    boxes, detail, noms = [], [], []
    for s in sources:
        kind, rest = s.split(':', 1)
        if kind == 'osm':
            zone, dossier = rest.split(':', 1)
            g, bb = osm_land(zone, dossier)
            if g is None:
                print(f'{zone} : pas de trait de côte OSM, ignoré')
                continue
            noms.append(f'{zone} (OSM)')
        else:
            f, nm, emp = rest.split(':')
            S, N, W, E = map(float, emp.split(','))
            bb = box(W, S, E, N)
            g = unary_union(rings_ts(f, nm)).intersection(bb)
            noms.append(f'{nm} {emp}')
        boxes.append(bb)
        detail.append(g)
        print(f'{noms[-1]} : {g.area * 1e6:.1f} µdeg² de terre')
    terre = unary_union([base.difference(unary_union(boxes))] + detail)
    polys = [terre] if terre.geom_type == 'Polygon' else list(getattr(terre, 'geoms', []))
    anneaux = []
    for p in polys:
        if p.geom_type != 'Polygon' or p.area < 2e-9:
            continue
        q = Polygon(p.exterior).simplify(0.00002, preserve_topology=True)
        if not q.is_empty:
            anneaux.append([round(v, 5) for x, y in q.exterior.coords for v in (x, y)])
    anneaux.sort(key=len, reverse=True)
    txt = open(path).read()
    head = txt[:txt.index(f'export const {name}')].rstrip()
    head = re.sub(r'\n?/\*\* Ports détaillés.*?\*/', '', head, flags=re.S)
    note = (f"/** Ports détaillés (scripts/cartes/terre_ports.py) : dans l'emprise de {', '.join(noms)}, terre remplacée par le trait de côte\n"
            "   fin (© contributeurs OpenStreetMap, ODbL ; limite terre-mer © SHOM, Licence Ouverte 2.0) : jetées, digues, bassins. */")
    corps = ',\n'.join('  [' + ','.join(f'{v:g}' for v in a) + ']' for a in anneaux)
    open(path, 'w').write(f"{head}\n{note}\nexport const {name}: number[][] = [\n{corps},\n];\n")
    print(f'{titre} : {len(anneaux)} anneaux, {sum(len(a) // 2 for a in anneaux)} sommets → {path}')


main()
