"""
Trait de côte d'une zone pour le simulateur : polygones terrestres de la « Limite terre-mer » du SHOM (Licence Ouverte 2.0),
découpés sur l'emprise, simplifiés et écrits en anneaux [lon, lat, lon, lat, …] dans src/core/charts/<zone>-land.ts.
Les bassins fermés (trous des polygones, derrière les écluses) sont comblés : ils ne sont pas navigables dans les exercices.

Usage : python3 scripts/cartes/trait_de_cote.py <zone> <dossier des données découpées>   (nécessite shapely)
  ex. : python3 scripts/cartes/trait_de_cote.py cal ../donnees-cal/cal/decoupe
"""
import json, sys
from shapely.geometry import shape, box, Polygon
from shapely.ops import unary_union

ZONES = {
    # emprise (lon min, lat min, lon max, lat max), tolérance de simplification (degrés), aire minimale (degrés²)
    'lh': dict(bbox=(-0.22, 49.36, 0.32, 49.74), tol=0.00006, amin=2e-7, out='src/core/charts/lehavre-land.ts', name='LH_LAND', titre='Le Havre et ses abords'),
    'cal': dict(bbox=(1.60, 50.92, 2.05, 51.10), tol=0.00006, amin=2e-7, out='src/core/charts/calais-land.ts', name='CAL_LAND', titre='Calais et ses abords'),
}
zone, dossier = sys.argv[1], sys.argv[2]
Z = ZONES[zone]
src = json.load(open(f'{dossier}/limite-terre-mer-1__Limite_terre-mer_France_metropolitaine_polygones.geojson'))
terre = unary_union([shape(f['geometry']).buffer(0) for f in src['features']]).intersection(box(*Z['bbox']))
polys = [terre] if terre.geom_type == 'Polygon' else list(getattr(terre, 'geoms', []))
anneaux = []
for p in polys:
    if p.geom_type != 'Polygon' or p.area < Z['amin']:
        continue
    q = Polygon(p.exterior).simplify(Z['tol'], preserve_topology=True)
    if q.is_empty or q.area < Z['amin']:
        continue
    anneaux.append([round(v, 5) for x, y in q.exterior.coords for v in (x, y)])
anneaux.sort(key=len, reverse=True)
n = sum(len(a) // 2 for a in anneaux)
corps = ',\n'.join('  [' + ','.join(f'{v:g}' for v in a) + ']' for a in anneaux)
open(Z['out'], 'w').write(f"""/** Trait de côte de {Z['titre']} (fichier généré par scripts/cartes/trait_de_cote.py, ne pas modifier à la main) :
   © SHOM, « Limite terre-mer » (polygones terrestres, Licence Ouverte 2.0), découpée sur l'emprise de la carte et simplifiée
   (tolérance ≈ {Z['tol'] * 111000:.0f} m) ; bassins fermés par des écluses comblés. Anneaux [lon, lat, lon, lat, …]. Non destiné à la navigation. */
export const {Z['name']}: number[][] = [
{corps},
];
""")
print(f"{len(anneaux)} anneaux, {n} sommets → {Z['out']}")
