#!/usr/bin/env bash
# Téléchargement et découpe des données ouvertes d'une zone (exécuté par la GitHub Action « Données des cartes »).
# Usage : scripts/cartes/telecharger.sh <zone> <dossier de sortie>
# Une exécution par zone à la fois (groupe de concurrence par zone ou par branche).
# Chaque source est tentée indépendamment : un échec est consigné dans RAPPORT.md sans arrêter les autres.
# Licences : SHOM et IGN sous Licence Ouverte 2.0 (sauf épaves SHOM : CC-BY-SA), OpenStreetMap sous ODbL 1.0.
set -uo pipefail

ZONE="${1:-lh}"; OUT="${2:-donnees/$ZONE}"; COURANTS=""; NC="__aucun__"
case "$ZONE" in
  # emprise : lat min, lat max, lon min, lon max (identique à src/core/charts/lehavre.ts)
  lh) S=49.36; N=49.74; W=-0.22; E=0.32; COURANTS=atlas-de-courants-de-maree-2d-au-format-netcdf-baie-de-seine; NC='*LE-HAVRE*'; PAYS=fr ;;
  # Calais : abords ouest (Ridens, bouées CA) et est (passe de l'Est), port et Calais Port 2015 (identique à src/core/charts/calais.ts)
  cal) S=50.92; N=51.10; W=1.60; E=2.05; COURANTS=atlas-de-courants-de-maree-2d-au-format-netcdf-pas-de-calais; NC='*CALAIS*'; PAYS=fr ;;
  # Southampton : Solent oriental (Spithead), Cowes, Southampton Water, Test et Itchen (src/core/charts/southampton.ts)
  sot) S=50.62; N=50.93; W=-1.52; E=-0.88; PAYS=uk ;;
  # Douvres : ville, Eastern et Western Docks, falaises (sur la carte du Pas-de-Calais, src/core/charts/pasdecalais.ts) ;
  # seuls les ouvrages et bâtiments OSM sont téléchargés (étape ouvrages), les fonds et la côte venant de la carte du détroit
  dov) S=51.08; N=51.16; W=1.20; E=1.42; PAYS=ouvrages ;;
  # autres ports de la carte du Pas-de-Calais : Boulogne et Dunkerque (BD TOPO + OSM), Folkestone et Ramsgate (OSM)
  bou) S=50.69; N=50.77; W=1.54; E=1.65; PAYS=fr ;;
  dun) S=50.99; N=51.08; W=2.10; E=2.44; PAYS=fr ;;
  fol) S=51.06; N=51.11; W=1.12; E=1.22; PAYS=ouvrages ;;
  ram) S=51.31; N=51.36; W=1.37; E=1.45; PAYS=ouvrages ;;
  # détroit de Gibraltar (OSM seulement : Royaume-Uni, Espagne, Maroc)
  gbz) S=36.10; N=36.18; W=-5.38; E=-5.32; PAYS=ouvrages ;;
  alg) S=36.10; N=36.22; W=-5.48; E=-5.38; PAYS=ouvrages ;;
  tng) S=35.84; N=35.92; W=-5.56; E=-5.44; PAYS=ouvrages ;;
  ceu) S=35.86; N=35.92; W=-5.36; E=-5.27; PAYS=ouvrages ;;
  tar) S=35.99; N=36.04; W=-5.63; E=-5.58; PAYS=ouvrages ;;
  # Ouessant (Lampaul, Le Stiff) et Le Conquet (BD TOPO + OSM)
  oue) S=48.42; N=48.49; W=-5.16; E=-5.02; PAYS=fr ;;
  cqt) S=48.33; N=48.40; W=-4.81; E=-4.70; PAYS=fr ;;
  *) echo "Zone inconnue : $ZONE" >&2; exit 1 ;;
esac

mkdir -p "$OUT/brut" "$OUT/decoupe"
TMP="$(mktemp -d)"; R="$OUT/RAPPORT.md"
UA="simulateur-anticollision (GitHub Actions)"
MAXMO=800   # on ne télécharge pas une ressource plus lourde (Mo)
# étapes à exécuter (variable ETAPES, toutes par défaut) : datagouv emprises ign osm ouvrages sondes litto3d
ETAPES="${ETAPES:-datagouv emprises ign osm ouvrages sondes litto3d}"
etape() { [[ " $ETAPES " == *" $1 "* ]]; }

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

if [ "$PAYS" = fr ]; then
# --- 1. jeux data.gouv.fr (SHOM, IGN) ------------------------------------------------------------------
DATASETS=(
  leves-bathymetriques
  litto3d-partie-maritime-normandie-et-hauts-de-france-2016-2018
  mnt-bathymetrique-de-facade-atlantique-projet-homonim-1
  balisage-maritime-aides-a-la-navigation
  ${COURANTS:+"$COURANTS"}
  epaves-et-obstructions-repertoriees-par-le-shom
  "@Limite terre-mer"
  "@Informations portuaires"
  "@Trait de côte Histolitt"
)
# liste des jeux du SHOM (pour les entrées « @titre », cherchées par début de titre)
curl -sSL -A "$UA" -o "$TMP/shom.json" "https://www.data.gouv.fr/api/1/organizations/shom/datasets/?page_size=200" 2>>"$TMP/err.log"
curl -sSL -A "$UA" -o "$TMP/shom2.json" "https://www.data.gouv.fr/api/1/organizations/shom/datasets/?page_size=200&page=2" 2>>"$TMP/err.log"
etape datagouv || DATASETS=()
for ds in "${DATASETS[@]}"; do
  log "## $ds"
  J="$TMP/$ds.json"
  if [[ "$ds" == @* ]]; then
    slug=$(jq -rs --arg t "${ds#@}" '[.[].data[]?|select(.title|ascii_downcase|startswith($t|ascii_downcase))][0].slug // empty' "$TMP/shom.json" "$TMP/shom2.json" 2>/dev/null)
    if [ -z "$slug" ]; then log "- introuvable dans la liste des jeux du SHOM"; log ""; continue; fi
    log "- jeu \`$slug\`"; ds="$slug"; J="$TMP/$ds.json"
    curl -sSL --fail -A "$UA" -o "$J" "https://www.data.gouv.fr/api/1/datasets/$slug/" 2>>"$TMP/err.log" || { log "- échec"; log ""; continue; }
  elif ! curl -sSL --fail -A "$UA" -o "$J" "https://www.data.gouv.fr/api/1/datasets/$ds/" 2>>"$TMP/err.log"; then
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
      if [[ "$mime" == application/json ]]; then
        cp "$f" "$OUT/brut/$ds-$i.json"; log "  - liste de prépaquets conservée : brut/$ds-$i.json"
      elif [[ "$mime" == text/xml || "$mime" == text/html || "$mime" == application/xml ]]; then
        # descripteur de service : on garde un extrait et les liens qu'il contient, pour la prochaine itération
        cp "$f" "$OUT/brut/$ds-$i.xml"
        grep -oE 'https?://[^"<> ]+' "$f" | grep -viE 'w3\.org|opengis|isotc211|inspire\.ec' | sort -u | head -40 | sed 's/^/    - lien : /' | tee -a "$R" >/dev/null
      else
        deballe "$f" "$TMP/x-$ds-$i"; decoupe "$TMP/x-$ds-$i" "$ds"
        find "$TMP/x-$ds-$i" -iname "$NC.nc" -size -95M -exec cp {} "$OUT/brut/" \; -exec sh -c 'echo "  - netCDF conservé : $(basename "$1")" >> "$2"' _ {} "$R" \;
      fi
    else log "  - échec du téléchargement"; fi
  done
  log ""
done

# --- 1 bis. SHOM : emprises des levés bathymétriques et prépaquets Litto3D --------------------------
if etape emprises; then
log "## SHOM : emprises des levés (WFS) et Litto3D"
for L in LEVES_BATHY_APRES_2005_WFS:leves_bathy_apres_2005 LEVES_BATHY_1990-2005_WFS:leves_bathy_1990_2005 LEVES_BATHY_1970-1990_WFS:leves_bathy_1970_1990 LEVES_BATHY_AVANT_1970_WFS:leves_bathy_avant_1970; do
  f="$OUT/brut/wfs__${L%%:*}.json"
  if telecharge "https://services.data.shom.fr/INSPIRE/wfs?service=WFS&version=2.0.0&request=GetFeature&typeNames=$L&outputFormat=application/json&srsName=EPSG:4326&bbox=$S,$W,$N,$E,urn:ogc:def:crs:EPSG::4326" "$f"; then
    log "- $L : $(jq '.features|length' "$f" 2>/dev/null || echo '?') levés · champs : $(jq -c '.features[0].properties|keys' "$f" 2>/dev/null | cut -c1-300)"
  else log "- $L : échec"; rm -f "$f"; fi
done
for g in BATHYMETRIE_L3D_MAR_NHDF_2016_2018_PACK_DL L3D_MAR_NHDF_2016_2018_PACK_DL LITTO3D_NHDF_2016_2018_PACK_DL L3D_LIDAR_NHDF_2016_2018_PACK_DL; do
  f="$OUT/brut/prepack__$g.json"
  if telecharge "https://services.data.shom.fr/INSPIRE/telechargement/prepackageGroup/$g" "$f"; then log "- prépaquets $g : $(head -c 300 "$f")"; else rm -f "$f"; log "- prépaquets $g : absent"; fi
done
log ""
fi

# --- 1 ter. SHOM : sondes des levés récents couvrant l'emprise -----------------------------------------
# Liste des levés : brut/wfs__LEVES_BATHY_*.json (étape « emprises »). Sondes gardées dans l'emprise, réduites à la plus faible
# profondeur par maille de 0,0002° (≈ 20 m), au format « lon lat profondeur » (m, zéro hydrographique, positif vers le bas).
if etape sondes; then
log "## SHOM : sondes des levés"
for J in "$OUT"/brut/wfs__LEVES_BATHY_APRES_2005_WFS.json "$OUT"/brut/wfs__LEVES_BATHY_1990-2005_WFS.json; do
  [ -f "$J" ] || continue
  grp=$(basename "$J" .json | sed 's/^wfs__//; s/_WFS$/_PACK_DL/')
  for nm in $(jq -r '.features[] | select(.properties.tecsou != "bathymetric LiDARs") | .properties.name' "$J"); do
    f="$TMP/$nm.7z"; u="https://services.data.shom.fr/INSPIRE/telechargement/prepackageGroup/$grp/prepackage/$nm/file/$nm.7z"
    if ! telecharge "$u" "$f"; then log "- $nm : échec ($u)"; continue; fi
    rm -rf "$TMP/s"; mkdir -p "$TMP/s"; 7z x -y -o"$TMP/s" "$f" >/dev/null 2>>"$TMP/err.log"; rm -f "$f"
    xyz=$(find "$TMP/s" -type f \( -iname '*.xyz' -o -iname '*.txt' -o -iname '*.csv' -o -iname '*.glz' \) | head -1)
    if [ -z "$xyz" ]; then log "- $nm : pas de fichier de sondes ($(find "$TMP/s" -type f | head -5 | xargs -n1 basename | tr '\n' ' '))"; continue; fi
    log "- $nm : $(basename "$xyz"), début : $(grep -m3 -v '^#' "$xyz" | tr '\n' '|' | cut -c1-200)"
    awk -v W="$W" -v E="$E" -v S="$S" -v N="$N" 'BEGIN{FS="[ ;,\t]+"} /^[ \t]*-?[0-9]/ {
        x=$1+0; y=$2+0; z=$3+0; if (x<W||x>E||y<S||y>N) next;
        k=int((x+180)/0.0002)" "int((y+90)/0.0002); if (!(k in m) || z<m[k]) { m[k]=z; X[k]=x; Y[k]=y } }
      END{ for (k in m) printf "%.6f %.6f %.2f\n", X[k], Y[k], m[k] }' "$xyz" > "$TMP/$nm.xyz"
    if [ -s "$TMP/$nm.xyz" ]; then gzip -9c "$TMP/$nm.xyz" > "$OUT/decoupe/sondes__$nm.xyz.gz"; log "  - $(wc -l < "$TMP/$nm.xyz") sondes dans l'emprise"; else log "  - aucune sonde dans l'emprise (coordonnées projetées ?)"; fi
    rm -rf "$TMP/s" "$TMP/$nm.xyz"
  done
done
log ""
fi

# --- 1 quater. SHOM : Litto3D (dalles de 5 km en Lambert-93 couvrant l'emprise), MNT à 5 m rééchantillonné à 0,0001° ------
if etape litto3d; then
log "## SHOM : Litto3D"
L93=$(echo "$W $S
$E $N
$W $N
$E $S" | gdaltransform -s_srs EPSG:4326 -t_srs EPSG:2154 2>/dev/null | awk 'NR==1{x0=x1=$1;y0=y1=$2} {if($1<x0)x0=$1; if($1>x1)x1=$1; if($2<y0)y0=$2; if($2>y1)y1=$2} END{printf "%d %d %d %d", x0/1000, x1/1000, y0/1000, y1/1000}')
read -r X0 X1 Y0 Y1 <<<"$L93"; log "- emprise Lambert-93 : x $X0–$X1 km, y $Y0–$Y1 km"
P="$OUT/brut/prepack__L3D_MAR_NHDF_2016_2018_PACK_DL.json"
[ -f "$P" ] || telecharge "https://services.data.shom.fr/INSPIRE/telechargement/prepackageGroup/L3D_MAR_NHDF_2016_2018_PACK_DL" "$P"
mkdir -p "$TMP/l3d"; n=0
for t in $(jq -r '.prepackageResources[].prepackageName' "$P"); do
  x=$((10#${t%_*})); y=$((10#${t#*_}))
  # nom de dalle = un coin (km) d'une dalle de 5 km : on garde large d'une dalle en y
  if [ $((x+5)) -lt "$X0" ] || [ "$x" -gt "$X1" ] || [ $((y+5)) -lt "$Y0" ] || [ $((y-5)) -gt "$Y1" ]; then continue; fi
  f="$TMP/$t.7z"
  if ! telecharge "https://services.data.shom.fr/INSPIRE/telechargement/prepackageGroup/L3D_MAR_NHDF_2016_2018_PACK_DL/prepackage/$t/file/$t.7z" "$f"; then log "- dalle $t : échec"; continue; fi
  sz=$(du -h "$f" | cut -f1)
  # contenu de la première dalle consigné (noms de fichiers), puis extraction des seuls MNT (pas les nuages de points)
  [ "$n" -eq 0 ] && 7z l -ba "$f" 2>/dev/null | awk '{print $NF}' | head -12 | sed 's/^/    - contenu : /' >> "$R"
  7z x -y -o"$TMP/x$t" "$f" '*MNT*' '*mnt*' -r >/dev/null 2>>"$TMP/err.log"; rm -f "$f"
  # MNT à 5 m de préférence ; à défaut, ceux à 1 m
  sel=$(find "$TMP/x$t" -type f \( -iname '*.asc' -o -iname '*.tif' -o -iname '*.xyz' \) | grep -iE '5m|_5_|mnt5' || true)
  [ -z "$sel" ] && sel=$(find "$TMP/x$t" -type f \( -iname '*.asc' -o -iname '*.tif' -o -iname '*.xyz' \))
  k=$(echo "$sel" | grep -c . || true)
  for m in $sel; do mv "$m" "$TMP/l3d/$t-$(basename "$m")"; done
  rm -rf "$TMP/x$t"; n=$((n+1)); log "- dalle $t : $sz, $k fichiers MNT 5 m"
done
if ls "$TMP"/l3d/* >/dev/null 2>&1; then
  gdalbuildvrt -q -a_srs EPSG:2154 "$TMP/l3d.vrt" "$TMP"/l3d/*
  gdalwarp -q -overwrite -t_srs EPSG:4326 -tr 0.0001 0.0001 -te "$W" "$S" "$E" "$N" -r average -co COMPRESS=DEFLATE -co PREDICTOR=3 -ot Float32 "$TMP/l3d.vrt" "$OUT/decoupe/litto3d__mnt.tif"
  log "- litto3d__mnt.tif : $(gdalinfo "$OUT/decoupe/litto3d__mnt.tif" | grep -m1 'Size is') · $(du -h "$OUT/decoupe/litto3d__mnt.tif" | cut -f1) (altitudes IGN69, positif vers le haut)"
else log "- aucun MNT 5 m extrait de $n dalles (voir erreurs)"; fi
log ""
fi

# --- 2. IGN BD TOPO : bâtiments (WFS Géoplateforme) ----------------------------------------------------
if etape ign; then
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
fi

# --- 2 bis. IGN BD TOPO : plans d'eau, ouvrages portuaires et limite terre-mer (géométrie des bassins et des digues) ---
log "## IGN BD TOPO (bassins, quais, digues, limite terre-mer)"
for T in surface_hydrographique construction_lineaire construction_surfacique limite_terre_mer; do
  u="https://data.geopf.fr/wfs/ows?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=BDTOPO_V3:$T&SRSNAME=EPSG:4326&BBOX=$S,$W,$N,$E,urn:ogc:def:crs:EPSG::4326&outputFormat=application/json&COUNT=20000"
  f="$OUT/decoupe/ign__$T.geojson"
  if telecharge "$u" "$f"; then
    log "- $T : $(jq '.features|length' "$f" 2>/dev/null || echo '?') objets · natures : $(jq -c '[.features[].properties.nature]|group_by(.)|map({(.[0]//"?"):length})|add' "$f" 2>/dev/null | cut -c1-400)"
  else log "- $T : échec"; rm -f "$f"; fi
done
log ""

fi # fin des sources françaises

if [ "$PAYS" = uk ]; then source "$(dirname "$0")/sources-uk.sh"; fi

if [ "$PAYS" = fr ]; then
# --- 3. OpenStreetMap / OpenSeaMap (Overpass) ----------------------------------------------------------
if etape osm; then
log "## OpenStreetMap (marques, feux, ouvrages portuaires)"
Q="[out:json][timeout:300];(nwr[\"seamark:type\"]($S,$W,$N,$E);way[\"man_made\"~\"^(pier|breakwater|groyne|quay)$\"]($S,$W,$N,$E);way[\"natural\"=\"coastline\"]($S,$W,$N,$E);way[\"waterway\"=\"dock\"]($S,$W,$N,$E);way[\"landuse\"=\"port\"]($S,$W,$N,$E););out body geom;"
ok=""
for srv in https://overpass-api.de/api/interpreter https://overpass.kumi.systems/api/interpreter https://overpass.private.coffee/api/interpreter https://overpass-api.de/api/interpreter; do
  if curl -sSL --fail -A "$UA" --max-time 600 --data-urlencode "data=$Q" -o "$OUT/decoupe/osm__marine.json" "$srv" 2>>"$TMP/err.log" && jq -e '.elements' "$OUT/decoupe/osm__marine.json" >/dev/null 2>&1; then ok=1; log "- serveur : $srv"; break; fi
  sleep 30
done
if [ -n "$ok" ]; then
  log "- $(jq '.elements|length' "$OUT/decoupe/osm__marine.json") éléments · dont $(jq '[.elements[]|select(.tags["seamark:type"])]|length' "$OUT/decoupe/osm__marine.json") marques"
else log "- échec Overpass"; fi
log ""
fi

# grille de fonds au zéro hydrographique, au format texte lu par scripts/cartes/compiler.ts
t=$(ls "$OUT"/decoupe/*HOMONIM*PBMA*.tif 2>/dev/null | head -1)
[ -n "$t" ] && gdal_translate -q -of AAIGrid "$t" "$OUT/decoupe/fonds-pbma.asc" && log "- fonds-pbma.asc : grille HOMONIM (zéro hydrographique) pour le compilateur"

fi # fin Overpass (zones françaises ; au Royaume-Uni, OSM vient des extraits Geofabrik)

# --- ouvrages du port pour la vue extérieure (toutes zones) : grues, réservoirs, silos, cheminées, tours, gares maritimes,
# terre-pleins portuaires ; à Douvres (pas de BD TOPO), aussi les bâtiments, quais et falaises (Overpass, ODbL 1.0)
if etape ouvrages || [ "$PAYS" = ouvrages ]; then
log "## OpenStreetMap (ouvrages portuaires pour la vue extérieure)"
B="($S,$W,$N,$E)"
Q="[out:json][timeout:600];(nwr[\"man_made\"~\"^(crane|storage_tank|silo|chimney|tower|gantry|mast|water_tower|lighthouse|bunker_silo)$\"]$B;nwr[\"seamark:type\"~\"^(crane|building|landmark|silo_tank)$\"]$B;nwr[\"amenity\"=\"ferry_terminal\"]$B;nwr[\"landuse\"=\"port\"]$B;nwr[\"building\"][\"height\"]$B;nwr[\"building\"][\"building:levels\"]$B;"
# trait de côte, jetées et digues (toutes zones : géométrie fine des ports) ; bâtiments seulement hors de France (pas de BD TOPO)
Q="$Q way[\"man_made\"~\"^(pier|breakwater|groyne|quay)$\"]$B;way[\"natural\"~\"^(cliff|coastline)$\"]$B;nwr[\"historic\"=\"castle\"]$B;"
[ "$PAYS" = ouvrages ] && Q="$Q way[\"building\"]$B;"
Q="$Q);out body geom;"
ok=""
for srv in https://overpass-api.de/api/interpreter https://overpass.kumi.systems/api/interpreter https://overpass.private.coffee/api/interpreter https://overpass-api.de/api/interpreter; do
  if curl -sSL --fail -A "$UA" --max-time 900 --data-urlencode "data=$Q" -o "$OUT/decoupe/osm__ouvrages.json" "$srv" 2>>"$TMP/err.log" && jq -e '.elements' "$OUT/decoupe/osm__ouvrages.json" >/dev/null 2>&1; then ok=1; log "- serveur : $srv"; break; fi
  sleep 30
done
if [ -n "$ok" ]; then
  log "- osm__ouvrages.json : $(jq '.elements|length' "$OUT/decoupe/osm__ouvrages.json") éléments · man_made : $(jq -c '[.elements[].tags.man_made|select(.)]|group_by(.)|map({(.[0]):length})|add' "$OUT/decoupe/osm__ouvrages.json" | cut -c1-400) · bâtiments : $(jq '[.elements[]|select(.tags.building)]|length' "$OUT/decoupe/osm__ouvrages.json")"
else log "- échec Overpass"; rm -f "$OUT/decoupe/osm__ouvrages.json"; fi
log ""
fi

log "## Erreurs"
log '```'
tail -n 40 "$TMP/err.log" | tee -a "$R" >/dev/null
log '```'
log ""
log "## Fichiers produits"
( cd "$OUT" && find decoupe brut -type f -printf '%s %p\n' | sort -k2 | awk '{printf "- %s (%.0f Kio)\n", $2, $1/1024}' ) >> "$R"
rm -rf "$TMP"
