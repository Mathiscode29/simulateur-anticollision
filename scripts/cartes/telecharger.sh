#!/usr/bin/env bash
# Téléchargement et découpe des données ouvertes d'une zone (exécuté par la GitHub Action « Données des cartes »).
# Usage : scripts/cartes/telecharger.sh <zone> <dossier de sortie>
# Chaque source est tentée indépendamment : un échec est consigné dans RAPPORT.md sans arrêter les autres.
# Licences : SHOM et IGN sous Licence Ouverte 2.0 (sauf épaves SHOM : CC-BY-SA), OpenStreetMap sous ODbL 1.0.
set -uo pipefail

ZONE="${1:-lh}"; OUT="${2:-donnees/$ZONE}"
case "$ZONE" in
  # emprise : lat min, lat max, lon min, lon max (identique à src/core/charts/lehavre.ts)
  lh) S=49.36; N=49.74; W=-0.22; E=0.32 ;;
  *) echo "Zone inconnue : $ZONE" >&2; exit 1 ;;
esac

mkdir -p "$OUT/brut" "$OUT/decoupe"
TMP="$(mktemp -d)"; R="$OUT/RAPPORT.md"
UA="simulateur-anticollision (GitHub Actions)"
MAXMO=800   # on ne télécharge pas une ressource plus lourde (Mo)

log() { echo "$*" | tee -a "$R"; }
: > "$R"
log "# Données de la zone $ZONE"
log ""
log "Emprise : $S–$N N, $W–$E E · généré le $(date -u +%Y-%m-%dT%H:%MZ)"
log ""

# --- découpe générique : tout vecteur et tout raster trouvés dans un dossier ----------------------------
decoupe() { # $1 = dossier, $2 = préfixe
  local d="$1" p="$2" f b
  while IFS= read -r -d '' f; do
    b="$(basename "${f%.*}")"
    if ogr2ogr -f GeoJSON -t_srs EPSG:4326 -spat "$W" "$S" "$E" "$N" -spat_srs EPSG:4326 \
         "$OUT/decoupe/${p}__${b}.geojson" "$f" 2>>"$TMP/err.log"; then
      local n; n=$(ogrinfo -ro -so -al "$OUT/decoupe/${p}__${b}.geojson" 2>/dev/null | awk '/Feature Count/{s+=$3} END{print s+0}')
      if [ "${n:-0}" -eq 0 ]; then rm -f "$OUT/decoupe/${p}__${b}.geojson"; else log "  - vecteur \`$b\` : $n objets dans l'emprise"; fi
    fi
  done < <(find "$d" -type f \( -iname '*.shp' -o -iname '*.gpkg' -o -iname '*.geojson' -o -iname '*.json' -o -iname '*.kml' -o -iname '*.gml' \) -print0)
  while IFS= read -r -d '' f; do
    b="$(basename "${f%.*}")"
    if gdalwarp -q -overwrite -t_srs EPSG:4326 -te "$W" "$S" "$E" "$N" -co COMPRESS=DEFLATE \
         "$f" "$OUT/decoupe/${p}__${b}.tif" 2>>"$TMP/err.log"; then
      local st; st=$(gdalinfo -stats "$OUT/decoupe/${p}__${b}.tif" 2>/dev/null | grep -m1 'STATISTICS_VALID_PERCENT' | cut -d= -f2)
      if [ "${st:-0}" = "0" ]; then rm -f "$OUT/decoupe/${p}__${b}.tif"*; else
        log "  - raster \`$b\` : $(gdalinfo "$OUT/decoupe/${p}__${b}.tif" | grep -m1 'Size is') · ${st} % de mailles valides"; fi
    fi
  done < <(find "$d" -type f \( -iname '*.tif' -o -iname '*.tiff' -o -iname '*.asc' -o -iname '*.grd' -o -iname '*.nc' -o -iname '*.adf' -name 'hdr.adf' \) -print0)
}

telecharge() { # $1 = url, $2 = fichier ; renvoie 0 si fichier non vide
  curl -sSL --fail --retry 2 -A "$UA" --max-time 1800 -o "$2" "$1" 2>>"$TMP/err.log" && [ -s "$2" ]
}

deballe() { # $1 = fichier, $2 = dossier
  mkdir -p "$2"
  case "$(file -b --mime-type "$1")" in
    application/zip) unzip -qo "$1" -d "$2" ;;
    application/x-7z-compressed) 7z x -y -o"$2" "$1" >/dev/null ;;
    application/gzip|application/x-gzip) tar -xzf "$1" -C "$2" 2>/dev/null || gunzip -c "$1" > "$2/$(basename "${1%.gz}")" ;;
    application/x-tar) tar -xf "$1" -C "$2" ;;
    *) cp "$1" "$2/" ;;
  esac
}

# --- 1. jeux data.gouv.fr (SHOM, IGN) ------------------------------------------------------------------
DATASETS=(
  leves-bathymetriques
  litto3d-partie-maritime-normandie-et-hauts-de-france-2016-2018
  mnt-bathymetrique-de-facade-atlantique-projet-homonim-1
  balisage-maritime-aides-a-la-navigation
  atlas-de-courants-de-maree-2d-au-format-netcdf-baie-de-seine
  limite-terre-mer
  informations-portuaires-classes-dobjets-selon-s-57
  epaves-et-obstructions-repertoriees-par-le-shom
)
for ds in "${DATASETS[@]}"; do
  log "## $ds"
  J="$TMP/$ds.json"
  if ! curl -sSL --fail -A "$UA" -o "$J" "https://www.data.gouv.fr/api/1/datasets/$ds/" 2>>"$TMP/err.log"; then
    # slug inexact : recherche par titre
    q="${ds//-/ }"
    curl -sSL -A "$UA" -o "$TMP/s.json" "https://www.data.gouv.fr/api/1/datasets/?organization=shom&page_size=5&q=$(jq -rn --arg q "$q" '$q|@uri')" 2>>"$TMP/err.log"
    slug=$(jq -r '.data[0].slug // empty' "$TMP/s.json" 2>/dev/null)
    if [ -z "$slug" ] || ! curl -sSL --fail -A "$UA" -o "$J" "https://www.data.gouv.fr/api/1/datasets/$slug/"; then log "- introuvable sur data.gouv.fr"; log ""; continue; fi
    log "- trouvé sous le nom \`$slug\`"
  fi
  log "- licence : $(jq -r '.license' "$J") · mis à jour : $(jq -r '.last_update' "$J")"
  i=0
  jq -c '.resources[] | {title, url, format, filesize, type}' "$J" | while IFS= read -r res; do
    i=$((i+1))
    t=$(jq -r .title <<<"$res"); u=$(jq -r .url <<<"$res"); fmt=$(jq -r '.format // ""' <<<"$res"); sz=$(jq -r '.filesize // 0' <<<"$res")
    fin=$(curl -sIL -A "$UA" --max-time 60 -o /dev/null -w '%{http_code} %{content_type} %{size_download} %{url_effective}' "$u" 2>/dev/null)
    log "- ressource « $t » ($fmt, $((sz/1024)) Kio) : $u → $fin"
    if [ "$sz" -gt $((MAXMO*1024*1024)) ]; then log "  - trop lourde, ignorée"; continue; fi
    f="$TMP/$ds-$i.bin"
    if telecharge "$u" "$f"; then
      mime=$(file -b --mime-type "$f"); log "  - téléchargée : $(du -h "$f" | cut -f1), $mime"
      if [[ "$mime" == text/xml || "$mime" == text/html || "$mime" == application/xml ]]; then
        # descripteur de service : on garde un extrait et les liens qu'il contient, pour la prochaine itération
        cp "$f" "$OUT/brut/$ds-$i.xml"
        grep -oE 'https?://[^"<> ]+' "$f" | grep -viE 'w3\.org|opengis|isotc211|inspire\.ec' | sort -u | head -40 | sed 's/^/    - lien : /' | tee -a "$R" >/dev/null
      else
        deballe "$f" "$TMP/x-$ds-$i"; decoupe "$TMP/x-$ds-$i" "$ds"
      fi
    else log "  - échec du téléchargement"; fi
  done
  log ""
done

# --- 2. IGN BD TOPO : bâtiments (WFS Géoplateforme) ----------------------------------------------------
log "## IGN BD TOPO (bâtiments)"
start=0; page=5000; : > "$TMP/bati.list"
while :; do
  u="https://data.geopf.fr/wfs/ows?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=BDTOPO_V3:batiment&SRSNAME=EPSG:4326&BBOX=$S,$W,$N,$E,urn:ogc:def:crs:EPSG::4326&outputFormat=application/json&COUNT=$page&STARTINDEX=$start&PROPERTYNAME=geometrie,hauteur,nature,usage_1"
  f="$TMP/bati-$start.json"
  telecharge "$u" "$f" || { log "- échec à l'index $start"; break; }
  n=$(jq '.features|length' "$f" 2>/dev/null || echo 0); [ "$n" -eq 0 ] && break
  echo "$f" >> "$TMP/bati.list"; start=$((start+n)); [ "$n" -lt "$page" ] && break
  [ "$start" -ge 300000 ] && break
done
if [ -s "$TMP/bati.list" ]; then
  jq -s '{type:"FeatureCollection",features:(map(.features)|add)}' $(cat "$TMP/bati.list") | gzip -9 > "$OUT/decoupe/ign__batiments.geojson.gz"
  log "- $start bâtiments · $(du -h "$OUT/decoupe/ign__batiments.geojson.gz" | cut -f1) compressé"
fi
log ""

# --- 3. OpenStreetMap / OpenSeaMap (Overpass) ----------------------------------------------------------
log "## OpenStreetMap (marques, feux, ouvrages portuaires)"
Q="[out:json][timeout:300];(nwr[\"seamark:type\"]($S,$W,$N,$E);way[\"man_made\"~\"^(pier|breakwater|groyne|quay)$\"]($S,$W,$N,$E);way[\"natural\"=\"coastline\"]($S,$W,$N,$E);way[\"waterway\"=\"dock\"]($S,$W,$N,$E);way[\"landuse\"=\"port\"]($S,$W,$N,$E););out body geom;"
if curl -sSL --fail -A "$UA" --max-time 600 --data-urlencode "data=$Q" -o "$OUT/decoupe/osm__marine.json" https://overpass-api.de/api/interpreter 2>>"$TMP/err.log"; then
  log "- $(jq '.elements|length' "$OUT/decoupe/osm__marine.json") éléments · dont $(jq '[.elements[]|select(.tags["seamark:type"])]|length' "$OUT/decoupe/osm__marine.json") marques"
else log "- échec Overpass"; fi
log ""

log "## Erreurs"
log '```'
tail -n 40 "$TMP/err.log" | tee -a "$R" >/dev/null
log '```'
log ""
log "## Fichiers produits"
( cd "$OUT" && find decoupe brut -type f -printf '%s %p\n' | sort -k2 | awk '{printf "- %s (%.0f Kio)\n", $2, $1/1024}' ) >> "$R"
rm -rf "$TMP"
