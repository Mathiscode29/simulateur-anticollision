# Sources ouvertes du Royaume-Uni (inclus par telecharger.sh, variables S N W E OUT TMP UA et fonctions log/telecharge déjà définies).
# Licences :
#  - EMODnet Bathymétrie (MNT européen, intègre les levés de l'UKHO) : CC-BY 4.0 ;
#  - OpenStreetMap (extraits Geofabrik, polygones terrestres osmdata) : ODbL 1.0 ;
#  - UKHO, épaves et obstructions (ADMIRALTY Marine Data Portal) : Open Government Licence v3.0 ;
#  - NGA, List of Lights Pub. 114 : domaine public (gouvernement des États-Unis) ;
#  - OpenSeaMap par Overpass (marques au large : Nab, New Grounds, Warner) : ODbL 1.0 ;
#  - Copernicus Marine, modèle NWSHELF_ANALYSISFORECAST_PHY_004_013 (hauteurs d'eau et courants de marée) : licence
#    Copernicus Marine (gratuite, produits dérivés diffusables avec la mention « Generated using E.U. Copernicus Marine
#    Service Information »), téléchargement avec un compte (secrets COPERNICUSMARINE_SERVICE_USERNAME / _PASSWORD).

# --- 1. fonds : EMODnet DTM (maille 1/16' ≈ 115 m × 73 m, profondeurs au LAT) -------------------------------
log "## EMODnet Bathymétrie (MNT)"
R16=0.0010416666666667
for cov in emodnet:mean; do
  f="$OUT/decoupe/emodnet__${cov#emodnet:}.tif"
  wcs2="https://ows.emodnet-bathymetry.eu/wcs?SERVICE=WCS&VERSION=2.0.1&REQUEST=GetCoverage&COVERAGEID=${cov/:/__}&SUBSET=Lat($S,$N)&SUBSET=Long($W,$E)&FORMAT=image/tiff"
  if { telecharge "https://ows.emodnet-bathymetry.eu/wcs?SERVICE=WCS&VERSION=1.0.0&REQUEST=GetCoverage&COVERAGE=$cov&crs=EPSG:4326&BBOX=$W,$S,$E,$N&format=image/tiff&interpolation=nearest&resx=$R16&resy=$R16" "$f" && [ "$(file -b --mime-type "$f")" = image/tiff ]; } \
     || { log "- WCS 1.0.0 : $(head -c 300 "$f" | tr -d '\n')"; telecharge "$wcs2" "$f" && [ "$(file -b --mime-type "$f")" = image/tiff ]; }; then
    log "- $cov : $(gdalinfo "$f" | grep -m1 'Size is') · $(gdalinfo -stats "$f" 2>/dev/null | grep -E 'STATISTICS_(MINIMUM|MAXIMUM|VALID_PERCENT)' | tr -d ' ' | tr '\n' ' ')"
    gdalinfo "$f" | grep -E 'Origin|Pixel Size|NoData' | sed 's/^/  - /' >> "$R"
  else log "- $cov : échec $(head -c 300 "$f" 2>/dev/null | tr -d '\n')"; rm -f "$f"; fi
done
# métadonnées de la couverture (référence verticale, millésime)
telecharge "https://ows.emodnet-bathymetry.eu/wcs?SERVICE=WCS&VERSION=2.0.1&REQUEST=DescribeCoverage&coverageId=emodnet__mean" "$OUT/brut/emodnet-describe.xml" || true
t="$OUT/decoupe/emodnet__mean.tif"
[ -s "$t" ] && gdal_translate -q -of AAIGrid "$t" "$OUT/decoupe/fonds-lat.asc" && log "- fonds-lat.asc : grille EMODnet (LAT) pour le compilateur"
# sources des sondes (qualité : quel levé couvre quelle maille)
telecharge "https://ows.emodnet-bathymetry.eu/wcs?SERVICE=WCS&VERSION=1.0.0&REQUEST=GetCoverage&COVERAGE=emodnet:source_references&crs=EPSG:4326&BBOX=$W,$S,$E,$N&format=image/tiff&interpolation=nearest&resx=$R16&resy=$R16" "$OUT/decoupe/emodnet__sources.tif" \
  && log "- emodnet:source_references : $(gdalinfo "$OUT/decoupe/emodnet__sources.tif" | grep -m1 'Size is')" || rm -f "$OUT/decoupe/emodnet__sources.tif"
log ""

# --- 2. OpenStreetMap : extraits Geofabrik (Hampshire, île de Wight) ------------------------------------------
log "## OpenStreetMap (Geofabrik)"
pbfs=()
for r in hampshire isle-of-wight west-sussex; do
  f="$TMP/$r.osm.pbf"
  if telecharge "https://download.geofabrik.de/europe/united-kingdom/england/$r-latest.osm.pbf" "$f" || { sleep 60; telecharge "https://download.geofabrik.de/europe/united-kingdom/england/$r-latest.osm.pbf" "$f"; }; then
    log "- $r : $(du -h "$f" | cut -f1)"; pbfs+=("$f")
  else log "- $r : échec"; fi
done
if [ ${#pbfs[@]} -gt 0 ]; then
  osmium merge "${pbfs[@]}" -o "$TMP/all.osm.pbf" --overwrite 2>>"$TMP/err.log"
  osmium extract -b "$W,$S,$E,$N" -s smart "$TMP/all.osm.pbf" -o "$TMP/zone.osm.pbf" --overwrite 2>>"$TMP/err.log"
  # marques et feux (OpenSeaMap), ouvrages portuaires, quais, bassins, terminaux de transbordeurs
  osmium tags-filter "$TMP/zone.osm.pbf" \
    nwr/seamark:type nwr/man_made=pier,breakwater,groyne,quay,lighthouse,tower,chimney,crane,storage_tank \
    nwr/waterway=dock nwr/amenity=ferry_terminal nwr/route=ferry nwr/landuse=port,harbour,industrial nwr/industrial=port \
    nwr/harbour nwr/natural=coastline,bare_rock,sand,mud,shoal nwr/place=island,islet \
    -o "$TMP/marine.osm.pbf" --overwrite 2>>"$TMP/err.log"
  osmium export "$TMP/marine.osm.pbf" -f geojson -a type,id -o "$OUT/decoupe/osm__marine.geojson" --overwrite 2>>"$TMP/err.log" \
    && log "- osm__marine.geojson : $(jq '.features|length' "$OUT/decoupe/osm__marine.geojson") objets, dont $(jq '[.features[]|select(.properties["seamark:type"])]|length' "$OUT/decoupe/osm__marine.geojson") marques · types : $(jq -c '[.features[].properties["seamark:type"]|select(.)]|group_by(.)|map({(.[0]):length})|add' "$OUT/decoupe/osm__marine.geojson" | cut -c1-600)"
  # plans d'eau intérieurs : dans OSM, le trait de côte ferme Southampton Water vers Hythe ; le Test, l'Itchen et les bassins
  # sont des surfaces d'eau (natural=water, water=river/dock…) à retrancher des polygones terrestres
  osmium tags-filter "$TMP/zone.osm.pbf" nwr/natural=water nwr/waterway=riverbank,dock,canal nwr/landuse=basin,reservoir -o "$TMP/eau.osm.pbf" --overwrite 2>>"$TMP/err.log"
  osmium export "$TMP/eau.osm.pbf" -f geojson -a type,id --geometry-types=polygon -o "$TMP/eau.geojson" --overwrite 2>>"$TMP/err.log" \
    && jq '{type, features:[.features[]|select(.properties.tidal=="yes" or ((.properties.water//"")|test("^(river|tidal|dock|basin|harbour|lagoon|canal|marina|bay|estuary)$")) or .properties.waterway)]}' "$TMP/eau.geojson" > "$OUT/decoupe/osm__eau.geojson" \
    && log "- osm__eau.geojson : $(jq '.features|length' "$OUT/decoupe/osm__eau.geojson") surfaces d'eau (fleuves, bassins, marinas) · types : $(jq -c '[.features[].properties|(.water//.waterway//"?")]|group_by(.)|map({(.[0]):length})|add' "$OUT/decoupe/osm__eau.geojson" | cut -c1-300)"
  # bâtiments avec hauteur ou nombre d'étages (vue extérieure), et grands bâtiments
  osmium tags-filter "$TMP/zone.osm.pbf" nwr/building -o "$TMP/bati.osm.pbf" --overwrite 2>>"$TMP/err.log"
  osmium export "$TMP/bati.osm.pbf" -f geojsonseq -a type,id -o "$TMP/bati.geojsonseq" --overwrite 2>>"$TMP/err.log"
  if [ -s "$TMP/bati.geojsonseq" ]; then
    tr -d '\036' < "$TMP/bati.geojsonseq" | jq -c 'select(.geometry.type=="Polygon" or .geometry.type=="MultiPolygon") | {type, geometry, properties:(.properties|{building, height, "building:levels", name, "@id"})}' \
      | gzip -9 > "$OUT/decoupe/osm__batiments.geojsonseq.gz"
    log "- osm__batiments.geojsonseq.gz : $(zcat "$OUT/decoupe/osm__batiments.geojsonseq.gz" | wc -l) bâtiments, dont $(zcat "$OUT/decoupe/osm__batiments.geojsonseq.gz" | jq -c 'select(.properties.height or .properties["building:levels"])' | wc -l) avec hauteur ou étages · $(du -h "$OUT/decoupe/osm__batiments.geojsonseq.gz" | cut -f1)"
  fi
fi
log ""

# --- 3. OpenStreetMap : polygones terrestres (osmdata.openstreetmap.de, découpés en tuiles de 1°) --------------
log "## OpenStreetMap : polygones terrestres"
f="$TMP/land.zip"
if telecharge "https://osmdata.openstreetmap.de/download/land-polygons-split-4326.zip" "$f"; then
  log "- land-polygons-split-4326 : $(du -h "$f" | cut -f1)"
  unzip -qo "$f" -d "$TMP/land"
  shp=$(find "$TMP/land" -name '*.shp' | head -1)
  ogr2ogr -f GeoJSON -clipsrc "$W" "$S" "$E" "$N" "$OUT/decoupe/osm__terre.geojson" "$shp" 2>>"$TMP/err.log" \
    && log "- osm__terre.geojson : $(jq '.features|length' "$OUT/decoupe/osm__terre.geojson") polygones · $(du -h "$OUT/decoupe/osm__terre.geojson" | cut -f1)"
  # terre nette : polygones terrestres moins les surfaces d'eau intérieures (Test, Itchen, bassins), simplifiés à ≈ 5 m
  if [ -s "$OUT/decoupe/osm__eau.geojson" ]; then
    ogr2ogr -f GPKG "$TMP/tw.gpkg" "$OUT/decoupe/osm__terre.geojson" -nln terre 2>>"$TMP/err.log"
    ogr2ogr -f GPKG -update "$TMP/tw.gpkg" "$OUT/decoupe/osm__eau.geojson" -nln eau -nlt MULTIPOLYGON 2>>"$TMP/err.log"
    ogr2ogr -f GeoJSON "$OUT/decoupe/osm__terre-nette.geojson" "$TMP/tw.gpkg" -dialect SQLite \
      -sql "SELECT ST_SimplifyPreserveTopology(ST_Difference(ST_MakeValid(t.geom), (SELECT ST_Union(ST_MakeValid(geom)) FROM eau)), 0.00005) AS geom FROM terre t" 2>>"$TMP/err.log" \
      && log "- osm__terre-nette.geojson : terre moins $(jq '.features|length' "$OUT/decoupe/osm__eau.geojson") surfaces d'eau · $(du -h "$OUT/decoupe/osm__terre-nette.geojson" | cut -f1)"
  fi
  rm -rf "$TMP/land" "$f"
else log "- échec"; fi
log ""

# --- 4. UKHO : épaves et obstructions (ADMIRALTY Marine Data Portal, ArcGIS) --------------------------------------
log "## UKHO : épaves et obstructions"
P="https://datahub.admiralty.co.uk/portal/sharing/rest"
if telecharge "$P/search?q=tags%3AGlobalWrecks&f=json&num=30" "$TMP/ukho.json"; then
  jq -r '.results[]|"- élément \(.id) · \(.type) · \(.title) · licence : \(.licenseInfo // "" | gsub("<[^>]*>";"") | .[0:120]) · \(.url // "")"' "$TMP/ukho.json" >> "$R"
  cp "$TMP/ukho.json" "$OUT/brut/ukho-recherche.json"
  # service d'entités : requête sur l'emprise, sinon téléchargement du fichier de l'élément
  jq -r '.results[]|select(.url and (.type=="Feature Service" or .type=="Map Service"))|.url' "$TMP/ukho.json" | while read -r u; do
    for lyr in 0 1 2; do
      g="$OUT/decoupe/ukho__epaves-$lyr.geojson"
      if telecharge "$u/$lyr/query?where=1%3D1&geometry=$W,$S,$E,$N&geometryType=esriGeometryEnvelope&inSR=4326&spatialRel=esriSpatialRelIntersects&outFields=*&outSR=4326&f=geojson&resultRecordCount=5000" "$g" \
         && jq -e '.features|length>0' "$g" >/dev/null 2>&1; then
        log "- $u/$lyr : $(jq '.features|length' "$g") objets · champs : $(jq -c '.features[0].properties|keys' "$g" | cut -c1-400)"
      else rm -f "$g"; fi
    done
  done
  jq -r '.results[]|select(.type=="CSV" or .type=="File Geodatabase" or .type=="Shapefile" or .type=="GeoJson" or .type=="Microsoft Excel")|"\(.id) \(.type)"' "$TMP/ukho.json" | head -4 | while read -r id ty; do
    f="$TMP/ukho-$id.bin"
    if telecharge "$P/content/items/$id/data" "$f"; then
      log "- fichier $id ($ty) : $(du -h "$f" | cut -f1), $(file -b --mime-type "$f")"
      mkdir -p "$TMP/x-ukho-$id"; case "$(file -b --mime-type "$f")" in application/zip) unzip -qo "$f" -d "$TMP/x-ukho-$id" ;; *) cp "$f" "$TMP/x-ukho-$id/data.csv" ;; esac
      decoupe "$TMP/x-ukho-$id" "ukho-$id"
      for c in "$TMP/x-ukho-$id"/*.csv; do [ -f "$c" ] && head -c 200000 "$c" > "$OUT/brut/ukho-$id-extrait.csv" && log "  - extrait CSV : $(head -1 "$c" | cut -c1-400)"; done
    else log "- fichier $id : échec"; fi
  done
else log "- portail inaccessible"; fi
log ""

# --- 5. NGA : List of Lights, Pub. 114 (feux et bouées lumineuses du Solent, domaine public) ----------------------
# OpenSeaMap ne couvre pas la route en eau profonde de Spithead (Nab, New Grounds, Warner) : on complète par la NGA.
log "## NGA List of Lights, Pub. 114"
f="$OUT/brut/nga-pub114.json"; ok=""
for q in "volume=114&output=json" "volume=114&includeRemovals=false&output=json"; do
  code=$(curl -sSL -A "$UA" -H 'Accept: application/json' --max-time 600 -o "$TMP/nga.json" -w '%{http_code}' "https://msi.nga.mil/api/publications/ngalol/lights-buoys?$q" 2>>"$TMP/err.log")
  log "- requête « $q » : HTTP $code, $(head -c 200 "$TMP/nga.json" | tr -d '\n')"
  if [ "$code" = 200 ] && jq -e '.ngalol|length>0' "$TMP/nga.json" >/dev/null 2>&1; then ok=1; break; fi
done
if [ -n "$ok" ]; then
  log "- $(jq '.ngalol|length' "$TMP/nga.json") feux · champs : $(jq -c '.ngalol[0]|keys' "$TMP/nga.json" | cut -c1-300)"
  # secteur du Solent : 50°37' à 50°56' N, 0°52' à 1°31' W (positions en texte)
  jq '{ngalol:[.ngalol[]|select((.position//"")|test("50°(3[7-9]|4[0-9]|5[0-6])"))|select((.position//"")|test("(0°5[2-9]|1°([0-2][0-9]|3[01]))[^0-9]"))]}' "$TMP/nga.json" > "$f"
  log "- retenus (secteur du Solent) : $(jq '.ngalol|length' "$f")"
fi
log ""

# --- 6. OpenSeaMap au large (Overpass) ---------------------------------------------------------------------------
# Les extraits Geofabrik des comtés s'arrêtent près de la côte : les marques de la route du Nab n'y sont pas.
log "## OpenSeaMap au large (Overpass)"
Q="[out:json][timeout:300];(nwr[\"seamark:type\"]($S,$W,$N,$E););out body geom;"
ok=""
for srv in https://overpass.kumi.systems/api/interpreter https://overpass-api.de/api/interpreter https://overpass.private.coffee/api/interpreter https://overpass.kumi.systems/api/interpreter; do
  if curl -sSL --fail -A "$UA" --max-time 600 --data-urlencode "data=$Q" -o "$OUT/decoupe/osm__marques-overpass.json" "$srv" 2>>"$TMP/err.log" && jq -e '.elements' "$OUT/decoupe/osm__marques-overpass.json" >/dev/null 2>&1; then ok=1; log "- serveur : $srv"; break; fi
  sleep 30
done
if [ -n "$ok" ]; then
  log "- $(jq '.elements|length' "$OUT/decoupe/osm__marques-overpass.json") marques · au sud-est de Ryde Middle : $(jq -c '[.elements[]|select(.type=="node" and .lon>-1.12 and .lat<50.76)|.tags["seamark:name"]//.tags.name//empty]' "$OUT/decoupe/osm__marques-overpass.json" | cut -c1-800)"
else rm -f "$OUT/decoupe/osm__marques-overpass.json"; log "- échec Overpass"; fi
log ""

# --- 7. Marée : Copernicus Marine, plateau nord-ouest européen (maille ≈ 1,5 km, avec la marée) ----------------
# Hauteur d'eau (zos) et courant de surface (uo, vo) horaires sur 62 jours, puis analyse harmonique par maille
# (scripts/cartes/maree_harmoniques.py) : seules les constantes harmoniques (produit dérivé) vont dans le dépôt.
log "## Copernicus Marine (marée)"
if [ -n "${COPERNICUSMARINE_SERVICE_USERNAME:-}" ]; then
  python3 -m pip install -q copernicusmarine numpy xarray netCDF4 2>>"$TMP/err.log"
  P=NWSHELF_ANALYSISFORECAST_PHY_004_013
  copernicusmarine describe --product-id "$P" > "$TMP/cm-desc.json" 2>>"$TMP/err.log" || true
  jq -r '[..|objects|select(.dataset_id?)|.dataset_id]|unique|.[]' "$TMP/cm-desc.json" > "$TMP/cm-ids.txt" 2>/dev/null || true
  log "- jeux de données : $(tr '\n' ' ' < "$TMP/cm-ids.txt")"
  # jeu 2D horaire instantané (hauteur d'eau, courant de surface) ; repli sur les jeux à 15 min
  D=$(grep -E '2D.*PT1H-i|PT1H-i.*2D' "$TMP/cm-ids.txt" | head -1); [ -z "$D" ] && D=$(grep -E 'PT15M-i' "$TMP/cm-ids.txt" | head -1)
  log "- jeu retenu : ${D:-aucun}"
  if [ -n "$D" ]; then
    for v in zos uo vo; do
      copernicusmarine subset --dataset-id "$D" -v "$v" -x "$W" -X "$E" -y "$S" -Y "$N" \
        -t 2025-01-01T00:00:00 -T 2025-03-03T23:00:00 -o "$TMP" -f "cm-$v.nc" >>"$TMP/err.log" 2>&1 \
        && log "- $v : $(du -h "$TMP/cm-$v.nc" | cut -f1)" || log "- $v : échec ($(tail -2 "$TMP/err.log" | tr '\n' ' ' | cut -c1-300))"
    done
    python3 "$(dirname "$0")/maree_harmoniques.py" "$TMP" "$OUT/decoupe/maree-harmoniques.json" "$D" >>"$OUT/RAPPORT.md" 2>>"$TMP/err.log" \
      && log "- maree-harmoniques.json : $(du -h "$OUT/decoupe/maree-harmoniques.json" | cut -f1)" || log "- analyse harmonique : échec ($(tail -3 "$TMP/err.log" | tr '\n' ' ' | cut -c1-400))"
  fi
else log "- secrets COPERNICUSMARINE_SERVICE_USERNAME / _PASSWORD absents : marée non téléchargée"; fi
log ""
