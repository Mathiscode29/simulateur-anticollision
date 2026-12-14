"""
Atlas de courants de marée du SHOM (netCDF, grille régulière) → JSON compact lu par scripts/cartes/compiler.ts.

Usage : python3 -I scripts/cartes/courants.py <fichier .nc> <sortie .json> [pas spatial] [pas horaire en minutes]
   ex. : python3 -I scripts/cartes/courants.py lh/brut/ATLASDYN-...-LE-HAVRE-561-250M-5min.nc lh/decoupe/courants.json 2 60

Le fichier source donne U et V (m/s, couche de surface) pour deux coefficients (45 = morte-eau moyenne, 95 = vive-eau
moyenne) toutes les 5 min de BM − 6 h à BM + 6 h au port de référence. On garde un pas horaire et une maille sur deux,
quantifiés à 0,025 m/s sur un octet signé (−127 … 126 ; 127 = terre ou sans donnée).
Source : © SHOM, Atlas de courants de marée 2D, Licence Ouverte 2.0.
"""
import base64
import json
import sys

import netCDF4
import numpy as np

src, out = sys.argv[1], sys.argv[2]
step = int(sys.argv[3]) if len(sys.argv) > 3 else 2
dtm = int(sys.argv[4]) if len(sys.argv) > 4 else 60

d = netCDF4.Dataset(src)
t = np.asarray(d['time'][:], dtype=float)  # minutes depuis BM − 6 h (ou PM − 6 h)
keep = [i for i, m in enumerate(t) if round(m) % dtm == 0]
lat = np.asarray(d['latitude'][:], dtype=float)[::step]
lon = np.asarray(d['longitude'][:], dtype=float)[::step]
U = np.ma.filled(d['U'][:, keep, 0, ::step, ::step].astype(float), np.nan)
V = np.ma.filled(d['V'][:, keep, 0, ::step, ::step].astype(float), np.nan)


def q(a):
    b = np.where(np.isnan(a), 127, np.clip(np.round(a / 0.025), -127, 126)).astype(np.int8)
    return base64.b64encode(b.tobytes()).decode()


res = {
    'src': f"SHOM, atlas de courants de marée {getattr(d, 'atlasnum', '')} ({getattr(d, 'Portref', '')}), Licence Ouverte 2.0",
    'port': getattr(d, 'Portref', ''),
    'ref': 'BM' if int(getattr(d, 'isBM', 1)) else 'PM',
    'coefs': [int(c) for c in d['coeff'][:]],
    'hours': [round(t[i] / 60 - 6, 3) for i in keep],
    'lat0': round(float(lat[0]), 6), 'dlat': round(float(lat[1] - lat[0]), 7), 'ny': len(lat),
    'lon0': round(float(lon[0]), 6), 'dlon': round(float(lon[1] - lon[0]), 7), 'nx': len(lon),
    'u': q(U), 'v': q(V),
}
with open(out, 'w') as f:
    json.dump(res, f)
print(f"courants : {len(res['coefs'])} coefficients × {len(keep)} heures × {len(lat)} × {len(lon)} mailles, "
      f"max {np.nanmax(np.hypot(U, V)):.2f} m/s → {out}")
