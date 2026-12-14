# Données de la zone sot

Emprise : 50.62–50.93 N, -1.52–-0.88 E · généré le 2026-12-14T00:01Z

## EMODnet Bathymétrie (MNT)
- WCS 1.0.0 : <?xml version="1.0" encoding="UTF-8"?><ows:ExceptionReport xmlns:xs="http://www.w3.org/2001/XMLSchema" xmlns:ows="http://www.opengis.net/ows" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" version="1.0.0" xsi:schemaLocation="http://www.opengis.net/ows http://ows.emodnet-bathymetry.eu/schemas/
- emodnet:mean : Size is 614, 298 · STATISTICS_MINIMUM=-50.569999694824 STATISTICS_MAXIMUM=215.2608795166 STATISTICS_VALID_PERCENT=100 
  - Origin = (-1.519791666666655,50.930208333333326)
  - Pixel Size = (0.001041666666667,-0.001041666666667)
- fonds-lat.asc : grille EMODnet (LAT) pour le compilateur
- emodnet:source_references : 

## OpenStreetMap (Geofabrik)
- hampshire : 60M
- isle-of-wight : 8.8M
- west-sussex : 49M
- osm__marine.geojson : 11741 objets, dont 1931 marques · types : {"anchorage":9,"beacon_cardinal":27,"beacon_isolated_danger":2,"beacon_lateral":512,"beacon_special_purpose":186,"berth":14,"bridge":4,"building":22,"buoy_cardinal":22,"buoy_isolated_danger":3,"buoy_lateral":187,"buoy_special_purpose":180,"cable_submarine":13,"causeway":2,"coastguard_station":1,"crane":2,"fairway":22,"ferry_route":2,"gate":10,"harbour":84,"landmark":5,"light_float":1,"light_major":5,"light_minor":201,"mooring":28,"navigation_line":7,"notice":2,"obstruction":48,"pile":28,"pilot_boarding":3,"pipeline_submarine":5,"platform":1,"precautionary_area":2,"recommended_track":1,"rescue_
- osm__eau.geojson : 106 surfaces d'eau (fleuves, bassins, marinas) · types : {"?":3,"basin":17,"canal":1,"dock":23,"estuary":1,"lake":1,"moat":1,"pond":2,"reservoir":1,"river":55,"stream":1}
- osm__batiments.geojsonseq.gz : 292841 bâtiments, dont 11333 avec hauteur ou étages · 13M

## OpenStreetMap : polygones terrestres
- land-polygons-split-4326 : 890M
- osm__terre.geojson : 85 polygones · 556K
- osm__terre-nette.geojson : terre moins 106 surfaces d'eau · 344K

## UKHO : épaves et obstructions
- élément 1aa31582b285461f81518007eeed9963 · Microsoft Excel · Wrecks Layer External Export File Format · licence : This data set is made available free of charge under an Open Government Licence, which can be accessed here: https://www · 
- élément 60c0908526b844a68494c038a457e1a7 · Code Sample · Wrecks and Obstructions Text File · licence :  · 
- élément 4dbf2ace22bf4f9785fb445d0593bc2c · Shapefile · Wrecks and Obstructions Shapefiles · licence :  · 
- élément 44176cc106a948e0a4c14610bf3f9699 · Microsoft Excel · Wrecks Layers Definitions · licence :  · 
- fichier 1aa31582b285461f81518007eeed9963 (Microsoft Excel) : 148K, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet
  - extrait CSV : PK!�u��G	[Content_Types].xml �(�
- fichier 4dbf2ace22bf4f9785fb445d0593bc2c (Shapefile) : 25M, application/zip
  - vecteur `Areas` : 18 objets dans l'emprise
  - vecteur `Points` : 791 objets dans l'emprise
- fichier 44176cc106a948e0a4c14610bf3f9699 (Microsoft Excel) : 148K, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet
  - extrait CSV : PK!�u��G	[Content_Types].xml �(�

## NGA List of Lights, Pub. 114
- requête « volume=114&output=json » : HTTP 503, <!DOCTYPE html><html lang="en">    <head>        <meta charset="utf-8">        <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no">        <meta name="theme
- requête « volume=114&includeRemovals=false&output=json » : HTTP 503, <!DOCTYPE html><html lang="en">    <head>        <meta charset="utf-8">        <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no">        <meta name="theme

## OpenSeaMap au large (Overpass)
- serveur : https://overpass-api.de/api/interpreter
- 1888 marques · au sud-est de Ryde Middle : ["Edenwood","St. Helen's Fort","Horse Sand Fort","No Man's Land Fort","Nab Tower","Bembridge Ledge","Outer Spit","Warner","W. Princessa","Saddle","Bembridge Harbour","Bay","Winner","West Pole","Selwyn Marina","Hayling Island Waverider","New Grounds","Dean Tail N","Dean Tail S","Horse Tail","Nab End","Nab East","Dean Tail","Horse Tail","Dean Elbow","St. Helens Buoy","Horse Elbow","Cambrian Wk","17","14","12A","12","10A","13","11","9A","10","9","8","6a","6","7A","7","4","5","3","2A","Cochrane","moreton","Ruthven","Tara","Fitzwilliam","Nainby Luxmore","Under Tyne","Garland","Acland","Somerus","Line","1","2","Derrick","Britten","Drumhead","Wreck","Bunny","Outer Mark","Lollipop","Jonah","Bruce","Pier Head","Old O","Sixteen","Brookie","Little Deb","Bertie","ILM (green line)","Boom","C","B","Oute

## Erreurs
```
```

## Fichiers produits
- brut/emodnet-describe.xml (4 Kio)
- brut/ukho-1aa31582b285461f81518007eeed9963-extrait.csv (145 Kio)
- brut/ukho-44176cc106a948e0a4c14610bf3f9699-extrait.csv (146 Kio)
- brut/ukho-recherche.json (6 Kio)
- decoupe/emodnet__mean.tif (1216 Kio)
- decoupe/emodnet__mean.tif.aux.xml (0 Kio)
- decoupe/emodnet__sources.tif (0 Kio)
- decoupe/fonds-lat.asc (3805 Kio)
- decoupe/fonds-lat.asc.aux.xml (1 Kio)
- decoupe/fonds-lat.prj (0 Kio)
- decoupe/osm__batiments.geojsonseq.gz (13019 Kio)
- decoupe/osm__eau.geojson (1758 Kio)
- decoupe/osm__marine.geojson (6074 Kio)
- decoupe/osm__marques-overpass.json (823 Kio)
- decoupe/osm__terre-nette.geojson (341 Kio)
- decoupe/osm__terre.geojson (552 Kio)
- decoupe/ukho-4dbf2ace22bf4f9785fb445d0593bc2c__Areas.geojson (33 Kio)
- decoupe/ukho-4dbf2ace22bf4f9785fb445d0593bc2c__Points.geojson (1187 Kio)
