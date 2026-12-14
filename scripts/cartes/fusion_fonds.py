"""Fusion des fonds d'une zone en une grille unique au zéro hydrographique (ESRI ASCII Grid).

Usage : python3 -I scripts/cartes/fusion_fonds.py <dossier decoupe> <décalage ZH/IGN69 en m> [<sortie>]
  ex. : python3 -I scripts/cartes/fusion_fonds.py ../donnees-lh/lh/decoupe 4.38

Entrées (produites par scripts/cartes/telecharger.sh) :
  - fonds-pbma.asc : SHOM, MNT HOMONIM 0,001° (cotes négatives sous le zéro hydrographique, « ZNEG ») ;
  - litto3d__mnt.tif : SHOM/IGN, Litto3D Normandie 2016-2018, MNT 5 m rééchantillonné à 0,0001°, altitudes IGN69 ;
  - sondes__*.xyz.gz : SHOM, sondes des levés (lon, lat, profondeur positive vers le bas, zéro hydrographique).

Règles :
  - Litto3D remplace HOMONIM dans toute maille de 0,001° où au moins 30 % des pixels sont en mer ou sur l'estran
    (profondeur ≥ −10 m) ; la maille prend la moyenne de ces pixels. Les pixels à terre sont ignorés : le trait de côte
    vient des polygones de terre de la carte.
  - Conversion IGN69 → zéro hydrographique : profondeur = −(altitude IGN69) − décalage, où le décalage est la cote du
    zéro hydrographique sous IGN69 (Le Havre : 4,38 m). Le script affiche l'écart médian Litto3D / HOMONIM sur les mailles
    communes en mer, contrôle indépendant de ce décalage.
  - Sondes des levés : la plus faible sonde de la maille l'emporte (règle de prudence de la carte marine).
Sortie : fonds-zh.asc (même maille que fonds-pbma.asc), lue en priorité par scripts/cartes/compiler.ts.
"""
import glob
import gzip
import os
import subprocess
import sys
import tempfile
import warnings

import numpy as np

warnings.simplefilter('ignore', RuntimeWarning)
DIR = sys.argv[1]
OFFSET = float(sys.argv[2])
OUT = sys.argv[3] if len(sys.argv) > 3 else os.path.join(DIR, 'fonds-zh.asc')


def read_asc(path):
    with open(path) as f:
        h = {}
        for _ in range(6):
            k, v = f.readline().split()
            h[k.lower()] = float(v)
        z = np.loadtxt(f, dtype=np.float64)
    return h, z


h, zneg = read_asc(os.path.join(DIR, 'fonds-pbma.asc'))
ny, nx, step = int(h['nrows']), int(h['ncols']), h['cellsize']
x0, y1 = h['xllcorner'], h['yllcorner'] + ny * step
depth = -zneg  # profondeur positive vers le bas
src = np.where(np.isnan(depth), 0, 1).astype(np.int8)  # 0 sans donnée, 1 HOMONIM, 2 Litto3D, 3 sonde

# ------------------------------------------------------------------ Litto3D
tif = os.path.join(DIR, 'litto3d__mnt.tif')
if os.path.exists(tif):
    with tempfile.TemporaryDirectory() as tmp:
        raw = os.path.join(tmp, 'l3d.bin')
        subprocess.run(['gdal_translate', '-q', '-of', 'ENVI', '-ot', 'Float32', tif, raw], check=True)
        info = subprocess.run(['gdalinfo', tif], capture_output=True, text=True, check=True).stdout
        size = [l for l in info.splitlines() if l.startswith('Size is')][0]
        lx, ly = (int(v) for v in size[8:].split(','))
        origin = [l for l in info.splitlines() if l.startswith('Origin')][0]
        ox, oy = (float(v) for v in origin.split('(')[1].rstrip(')').split(','))
        l = np.fromfile(raw, dtype=np.float32).reshape(ly, lx).astype(np.float64)
    r = round(step / 0.0001)
    if (lx, ly) != (nx * r, ny * r) or abs(ox - x0) > 1e-9 or abs(oy - y1) > 1e-9:
        sys.exit(f'Litto3D : emprise ou maille inattendue ({lx}×{ly}, origine {ox}, {oy})')
    l[l < -9000] = np.nan
    d = -l - OFFSET
    d[d < -10] = np.nan  # terre
    b = d.reshape(ny, r, nx, r)
    cnt = np.sum(~np.isnan(b), axis=(1, 3))
    mean = np.nanmean(b, axis=(1, 3))
    ok = cnt >= 0.3 * r * r
    both = ok & (src == 1) & (cnt == r * r) & (depth > 0)
    if both.any():
        print(f'Litto3D / HOMONIM (mailles en mer communes, n = {both.sum()}) : écart médian '
              f'{np.median(mean[both] - depth[both]):+.2f} m')
    print(f'Litto3D : {ok.sum()} mailles, dont {(ok & (src == 0)).sum()} sans HOMONIM')
    depth[ok] = mean[ok]
    src[ok] = 2

# ------------------------------------------------------------------ sondes
snd = np.full((ny, nx), np.nan)
n = 0
for path in sorted(glob.glob(os.path.join(DIR, 'sondes__*.xyz.gz'))):
    with gzip.open(path, 'rt') as f:
        for line in f:
            p = line.split()
            if len(p) < 3:
                continue
            lon, lat, z = float(p[0]), float(p[1]), float(p[2])
            i, j = int((lon - x0) / step), int((y1 - lat) / step)
            if 0 <= i < nx and 0 <= j < ny:
                snd[j, i] = z if np.isnan(snd[j, i]) else min(snd[j, i], z)
                n += 1
has = ~np.isnan(snd)
print(f'sondes : {n} dans l\'emprise, {has.sum()} mailles')
depth[has] = snd[has]
src[has] = 3

# ------------------------------------------------------------------ sortie (ZNEG, comme fonds-pbma.asc)
with open(OUT, 'w') as f:
    f.write(f'ncols {nx}\nnrows {ny}\nxllcorner {x0:.12f}\nyllcorner {h["yllcorner"]:.12f}\n'
            f'cellsize {step:.12f}\nNODATA_value nan\n')
    np.savetxt(f, np.round(-depth, 2), fmt='%.2f')
counts = {k: int((src == v).sum()) for k, v in (('HOMONIM', 1), ('Litto3D', 2), ('sondes', 3))}
print(f'écrit : {OUT}', counts)
