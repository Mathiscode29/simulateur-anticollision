#!/usr/bin/env python3
"""Analyse harmonique des sorties horaires du modèle Copernicus Marine (plateau nord-ouest européen, avec la marée).

Usage : maree_harmoniques.py <dossier contenant cm-zos.nc, cm-uo.nc, cm-vo.nc> <sortie.json> <identifiant du jeu>

Pour chaque maille en eau, ajuste par moindres carrés une moyenne et les constituantes que 62 jours séparent
(critère de Rayleigh) : MSf, O1, K1, N2, M2, S2, MN4, M4, MS4, M6, 2MS6. Les corrections nodales (f, u) sont
négligées (± 4 % sur M2) : la marée simulée est une marée type, pas une prédiction datée.
Phases en degrés, rapportées à l'origine des temps du fichier (2025-01-01 00:00 UTC) : h(t) = Σ A cos(ω t − φ).
Produit dérivé : « Generated using E.U. Copernicus Marine Service Information ».
"""
import json
import sys

import numpy as np
import xarray as xr

CONST = [('MSf', 1.0158958), ('O1', 13.9430356), ('K1', 15.0410686), ('N2', 28.4397295), ('M2', 28.9841042),
         ('S2', 30.0), ('MN4', 57.4238337), ('M4', 57.9682084), ('MS4', 58.9841042), ('M6', 86.9523127),
         ('2MS6', 87.9682084)]
T0 = np.datetime64('2025-01-01T00:00:00')


def charge(dossier, v):
    ds = xr.open_dataset(f'{dossier}/cm-{v}.nc')
    a = ds[v]
    if 'depth' in a.dims:
        a = a.isel(depth=0)
    return a


def analyse(a):
    t = (a['time'].values - T0) / np.timedelta64(1, 'h')
    cols = [np.ones_like(t)]
    for _, w in CONST:
        r = np.radians(w) * t
        cols += [np.cos(r), np.sin(r)]
    X = np.stack(cols, 1)
    y = a.values.reshape(len(t), -1)
    ok = np.isfinite(y).all(0)
    z0 = np.full(y.shape[1], np.nan)
    amp = np.full((len(CONST), y.shape[1]), np.nan)
    pha = np.full((len(CONST), y.shape[1]), np.nan)
    if ok.any():
        c, *_ = np.linalg.lstsq(X, y[:, ok], rcond=None)
        z0[ok] = c[0]
        for i in range(len(CONST)):
            ca, sa = c[1 + 2 * i], c[2 + 2 * i]
            amp[i, ok] = np.hypot(ca, sa)
            pha[i, ok] = np.degrees(np.arctan2(sa, ca)) % 360
        res = y[:, ok] - X @ c
        print(f'- {a.name} : {ok.sum()} mailles en eau sur {ok.size}, résidu rms médian {np.median(res.std(0)):.3f}')
    return z0, amp, pha


def arr(v, nd):
    return [None if not np.isfinite(x) else round(float(x), nd) for x in v.ravel()]


def main():
    dossier, sortie, jeu = sys.argv[1:4]
    out = {'source': f'Copernicus Marine, NWSHELF_ANALYSISFORECAST_PHY_004_013, jeu {jeu}, '
                     'analyse horaire du 2025-01-01 au 2025-03-03',
           'credit': 'Generated using E.U. Copernicus Marine Service Information',
           't0': '2025-01-01T00:00:00Z', 'const': [n for n, _ in CONST], 'speed': [w for _, w in CONST]}
    for v in ('zos', 'uo', 'vo'):
        a = charge(dossier, v)
        if v == 'zos':
            out['lat'] = [round(float(x), 5) for x in a['latitude'].values]
            out['lon'] = [round(float(x), 5) for x in a['longitude'].values]
        z0, amp, pha = analyse(a)
        out[v] = {'z0': arr(z0, 3), 'amp': [arr(r, 3) for r in amp], 'pha': [arr(r, 1) for r in pha]}
    # contrôle : M2 et S2 aux mailles en eau les plus proches de Portsmouth et de Southampton
    la, lo = np.array(out['lat']), np.array(out['lon'])
    m2 = np.array(out['zos']['amp'][4], dtype=float).reshape(len(la), len(lo))
    s2 = np.array(out['zos']['amp'][5], dtype=float).reshape(len(la), len(lo))
    for nom, p, q in (('Portsmouth', 50.80, -1.11), ('Southampton', 50.89, -1.40), ('Calshot', 50.81, -1.30)):
        d = (la[:, None] - p) ** 2 + ((lo[None, :] - q) * 0.63) ** 2
        d[~np.isfinite(m2)] = np.inf
        j, i = np.unravel_index(np.argmin(d), d.shape)
        print(f'- {nom} (maille {la[j]:.3f} N {lo[i]:.3f}) : M2 {m2[j, i]:.2f} m, S2 {s2[j, i]:.2f} m')
    json.dump(out, open(sortie, 'w'), separators=(',', ':'))


if __name__ == '__main__':
    main()
