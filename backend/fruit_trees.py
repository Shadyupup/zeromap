"""Legal Public Fruit Tree Foraging Aggregator (100% Official Open Data + OSM).

Pulls real edible street & park fruit trees from:
1. City of Cupertino Official GIS Street Tree Inventory (ArcGIS Open Data)
2. City of San Jose Official DOT Street Tree Inventory (ArcGIS Open Data)
3. City of San Francisco Official DataSF Street Trees (Socrata Open Data)
4. City of New York Official NYC Street Tree Census (Socrata Open Data)
5. Nationwide OpenStreetMap Overpass Edible Fruit Trees & Public Orchards

Scientifically filters out ornamental / inedible lookalikes (e.g. Callery pear,
ornamental laurel fig Ficus microcarpa, bronze loquat) so users only see truly
edible fruits, berries & nuts with Chinese/English names and harvest seasons.
"""

from __future__ import annotations

import asyncio
import math
from typing import Any, Dict, List, Optional, Tuple

import httpx

from .db import haversine_miles

USER_AGENT = "ZeroMapMVP/2.1 (Open Civic Fruit Tree Aggregator; contact@zeromap.local)"

# (match_substrings_lower, exclude_substrings_lower, emoji, name_zh, name_en, season_zh, season_en)
EDIBLE_SPECIES_MAP: List[Tuple[Tuple[str, ...], Tuple[str, ...], str, str, str, str, str]] = [
    (("eriobotrya japonica", "loquat"), ("deflexa", "bronze"), "🍊", "公共枇杷树", "Loquat Tree", "春末初夏 4–6 月结果成熟", "Ripe late spring (Apr–Jun)"),
    (("ficus carica", "common fig", "edible fig"), ("microcarpa", "benjamina", "rubiginosa", "laurel"), "🫐", "公共无花果树", "Edible Fig Tree", "夏秋季 6–10 月成熟（一年常结两季）", "Ripe summer–fall (Jun–Oct)"),
    (("morus alba", "morus nigra", "morus rubra", "mulberry"), ("fruitless", "kingan", "chaparral"), "🫐", "公共桑葚树", "Mulberry Tree", "初夏 5–7 月黑紫熟透最甜", "Ripe late spring–summer (May–Jul)"),
    (("citrus", "lemon", "orange", "tangerine", "mandarin", "grapefruit", "kumquat", "lime"), ("trifoliata",), "🍋", "公共柑橘/柠檬树", "Citrus / Lemon / Orange Tree", "冬春季 11–4 月挂果最丰盛", "Ripe winter–spring (Nov–Apr)"),
    (("punica granatum", "pomegranate"), ("nana",), "🍎", "公共石榴树", "Pomegranate Tree", "秋季 9–11 月成熟", "Ripe autumn (Sep–Nov)"),
    (("diospyros", "persimmon"), (), "🍅", "公共柿子树", "Persimmon Tree", "深秋 10–12 月变软或脆甜成熟", "Ripe late fall (Oct–Dec)"),
    (("acca sellowiana", "feijoa", "pineapple guava"), (), "🍈", "公共斐济果树（菠萝番石榴）", "Feijoa / Pineapple Guava", "秋季 10–12 月自然落地捡食最香甜", "Ripe fall (Oct–Dec) — best picked fresh off ground"),
    (("persea americana", "avocado"), (), "🥑", "公共牛油果树", "Avocado Tree", "春夏季为主（视品种全年轮换）", "Seasonal spring–summer (varies by cultivar)"),
    (("prunus persica", "peach", "nectarine"), ("flowering",), "🍑", "公共桃树", "Peach Tree", "夏季 6–8 月成熟", "Ripe summer (Jun–Aug)"),
    (("prunus armeniaca", "apricot"), (), "🍑", "公共杏树", "Apricot Tree", "初夏 5–7 月成熟", "Ripe early summer (May–Jul)"),
    (("prunus domestica", "prunus salicina", "prunus cerasifera", "cherry plum", "plum"), ("purpleleaf fruitless",), "🍑", "公共李子/樱桃李树", "Plum / Cherry Plum Tree", "夏季 6–8 月变红变软可食", "Ripe summer (Jun–Aug)"),
    (("prunus avium", "sweet cherry"), ("serrulata", "yedoensis", "kwanzan", "yoshino", "ornamental", "black cherry"), "🍒", "公共甜樱桃树", "Sweet Cherry Tree", "初夏 5–6 月成熟", "Ripe late spring (May–Jun)"),
    (("malus domestica", "malus pumila", "apple", "malus"), ("crabapple", "callery"), "🍎", "公共苹果树", "Apple Tree", "夏秋季 8–10 月成熟", "Ripe late summer–fall (Aug–Oct)"),
    (("pyrus communis", "pyrus pyrifolia", "asian pear", "bartlett pear"), ("calleryana", "callery", "kawakamii", "evergreen", "bradford", "aristocrat", "chanticleer"), "🍐", "公共食用梨树", "Edible Pear Tree", "夏秋季 8–10 月成熟", "Ripe late summer–fall (Aug–Oct)"),
    (("olea europaea", "olive"), ("fruitless", "swan hill", "wilsonii", "majestic beauty"), "🫒", "公共油橄榄树", "Olive Tree", "秋季 9–11 月采收（需盐水腌渍去涩）", "Harvest autumn (Sep–Nov; cure before eating)"),
    (("juglans", "walnut"), (), "🌰", "公共核桃树", "Walnut Tree", "秋季 9–11 月外壳裂开掉落可捡", "Harvest fall (Sep–Nov)"),
    (("prunus dulcis", "almond"), (), "🌰", "公共杏仁/巴旦木树", "Almond Tree", "夏末 8–9 月成熟", "Harvest late summer (Aug–Sep)"),
    (("macadamia",), (), "🌰", "公共夏威夷果树", "Macadamia Nut Tree", "秋冬季自然落地拾取", "Harvest fall–winter off ground"),
]


def classify_edible_tree(species_raw: str) -> Optional[Tuple[str, str, str, str, str]]:
    """Return (emoji, name_zh, name_en, season_zh, season_en) if truly edible, else None."""
    s = (species_raw or "").lower().strip()
    if not s:
        return None
    for includes, excludes, emoji, name_zh, name_en, season_zh, season_en in EDIBLE_SPECIES_MAP:
        if any(ex in s for ex in excludes):
            continue
        if any(inc in s for inc in includes):
            return (emoji, name_zh, name_en, season_zh, season_en)
    return None


def _bbox_for_radius(lat: float, lng: float, radius_miles: float) -> Tuple[float, float, float, float]:
    dlat = radius_miles / 69.0
    dlng = radius_miles / max(15.0, 69.0 * math.cos(math.radians(lat)))
    return (lat - dlat, lng - dlng, lat + dlat, lng + dlng)


def _make_tree_spot(
    spot_id: str,
    lat: float,
    lng: float,
    origin_lat: float,
    origin_lng: float,
    species_raw: str,
    info: Tuple[str, str, str, str, str],
    address: str,
    agency_zh: str,
    agency_en: str,
) -> Dict[str, Any]:
    emoji, name_zh, name_en, season_zh, season_en = info
    dist = haversine_miles(origin_lat, origin_lng, lat, lng)
    clean_sp = species_raw.strip()[:70]
    return {
        "id": spot_id,
        "name": f"{name_en} ({clean_sp})" if clean_sp else name_en,
        "name_zh": f"{emoji} {name_zh}（{clean_sp}）" if clean_sp else f"{emoji} {name_zh}",
        "category": "forage",
        "tier": "sharing",
        "threshold": "zero",
        "lat": lat,
        "lng": lng,
        "distance_miles": dist,
        "address": address,
        "offer_zh": f"官方/公共登记的可食用果树（{clean_sp or name_zh}），自然结果期可免费合规采摘",
        "offer_en": f"Publicly mapped edible fruit tree ({clean_sp or name_en}) — free urban harvest in season",
        "hours_zh": f"白天随时可看 · {season_zh}",
        "hours_en": f"Daylight access · {season_en}",
        "tips_zh": f"数据来源：{agency_zh}。请仅采摘公共绿化带或伸出人行道上的成熟果实，切勿翻越私人院墙；采回洗净食用。",
        "tips_en": f"Source: {agency_en}. Harvest only from public right-of-way/sidewalk overhang; never trespass and wash before eating.",
        "website": "",
        "phone": "",
        "tags": ["免费摘水果", "零门槛", "市政公共树"],
        "source": "municipal_tree_opendata",
        "open_likely": True,
    }


async def _fetch_cupertino_trees(client: httpx.AsyncClient, lat: float, lng: float, radius_miles: float) -> List[Dict[str, Any]]:
    # Cupertino covers roughly 37.27..37.36, -122.10..-121.98
    if not (37.20 <= lat <= 37.43 and -122.16 <= lng <= -121.90):
        return []
    min_lat, min_lng, max_lat, max_lng = _bbox_for_radius(lat, lng, radius_miles)
    where = (
        "UPPER(Species) LIKE '%ERIOBOTRYA%' OR UPPER(Species) LIKE '%FICUS CARICA%' OR "
        "UPPER(Species) LIKE '%MORUS%' OR UPPER(Species) LIKE '%CITRUS%' OR "
        "UPPER(Species) LIKE '%PUNICA%' OR UPPER(Species) LIKE '%DIOSPYROS%' OR "
        "UPPER(Species) LIKE '%FEIJOA%' OR UPPER(Species) LIKE '%ACCA%' OR "
        "UPPER(Species) LIKE '%PERSEA%' OR UPPER(Species) LIKE '%OLEA%' OR "
        "UPPER(Species) LIKE '%JUGLANS%' OR UPPER(Species) LIKE '%MALUS%' OR "
        "UPPER(Species) LIKE '%PRUNUS CERASIFERA%' OR UPPER(Species) LIKE '%PRUNUS DOMESTICA%' OR "
        "UPPER(Species) LIKE '%PRUNUS PERSICA%' OR UPPER(Species) LIKE '%PRUNUS ARMENIACA%'"
    )
    try:
        r = await client.get(
            "https://gis.cupertino.org/cupgis/rest/services/Public/Trees/MapServer/29/query",
            params={
                "where": where,
                "geometry": f"{min_lng},{min_lat},{max_lng},{max_lat}",
                "geometryType": "esriGeometryEnvelope",
                "inSR": "4326",
                "spatialRel": "esriSpatialRelIntersects",
                "outFields": "OBJECTID,Location,Species,SpeciesCommonName,OwnedBy",
                "outSR": "4326",
                "resultRecordCount": 40,
                "f": "json",
            },
        )
        if r.status_code != 200:
            return []
        spots = []
        for feat in r.json().get("features", []):
            attrs = feat.get("attributes") or {}
            geom = feat.get("geometry") or {}
            if geom.get("x") is None or geom.get("y") is None:
                continue
            sp_raw = f"{attrs.get('Species') or ''} {attrs.get('SpeciesCommonName') or ''}".strip()
            info = classify_edible_tree(sp_raw)
            if not info:
                continue
            loc_str = attrs.get("Location") or ""
            addr = f"{loc_str}, Cupertino, CA" if loc_str else "Cupertino Public Park Strip, CA"
            spots.append(
                _make_tree_spot(
                    f"tree-cup-{attrs.get('OBJECTID')}",
                    float(geom["y"]),
                    float(geom["x"]),
                    lat,
                    lng,
                    attrs.get("SpeciesCommonName") or attrs.get("Species") or "",
                    info,
                    addr,
                    "Cupertino 市政府官方公开行道树库",
                    "City of Cupertino Official Open Tree GIS",
                )
            )
        return spots
    except Exception:
        return []


async def _fetch_sanjose_trees(client: httpx.AsyncClient, lat: float, lng: float, radius_miles: float) -> List[Dict[str, Any]]:
    # San Jose & Santa Clara Valley bounds
    if not (37.15 <= lat <= 37.48 and -122.10 <= lng <= -121.65):
        return []
    min_lat, min_lng, max_lat, max_lng = _bbox_for_radius(lat, lng, radius_miles)
    where = (
        "UPPER(NAMESCIENTIFIC) LIKE '%ERIOBOTRYA%' OR UPPER(NAMESCIENTIFIC) LIKE '%FICUS CARICA%' OR "
        "UPPER(NAMESCIENTIFIC) LIKE '%MORUS%' OR UPPER(NAMESCIENTIFIC) LIKE '%CITRUS%' OR "
        "UPPER(NAMESCIENTIFIC) LIKE '%PUNICA%' OR UPPER(NAMESCIENTIFIC) LIKE '%DIOSPYROS%' OR "
        "UPPER(NAMESCIENTIFIC) LIKE '%FEIJOA%' OR UPPER(NAMESCIENTIFIC) LIKE '%ACCA%' OR "
        "UPPER(NAMESCIENTIFIC) LIKE '%PERSEA%' OR UPPER(NAMESCIENTIFIC) LIKE '%OLEA EUROPAEA%' OR "
        "UPPER(NAMESCIENTIFIC) LIKE '%JUGLANS%' OR UPPER(NAMESCIENTIFIC) LIKE '%MALUS%' OR "
        "UPPER(NAMESCIENTIFIC) LIKE '%PRUNUS CERASIFERA%' OR UPPER(NAMESCIENTIFIC) LIKE '%PRUNUS DOMESTICA%' OR "
        "UPPER(NAMESCIENTIFIC) LIKE '%PRUNUS PERSICA%'"
    )
    try:
        r = await client.get(
            "https://geo.sanjoseca.gov/server/rest/services/DOT/DOT_TreeServices/MapServer/0/query",
            params={
                "where": where,
                "geometry": f"{min_lng},{min_lat},{max_lng},{max_lat}",
                "geometryType": "esriGeometryEnvelope",
                "inSR": "4326",
                "spatialRel": "esriSpatialRelIntersects",
                "outFields": "OBJECTID,NAMESCIENTIFIC,ADDRESSNUM,STREETNAME,GROWSPACE",
                "outSR": "4326",
                "resultRecordCount": 40,
                "f": "json",
            },
        )
        if r.status_code != 200:
            return []
        spots = []
        for feat in r.json().get("features", []):
            attrs = feat.get("attributes") or {}
            geom = feat.get("geometry") or {}
            if geom.get("x") is None or geom.get("y") is None:
                continue
            sp_raw = attrs.get("NAMESCIENTIFIC") or ""
            info = classify_edible_tree(sp_raw)
            if not info:
                continue
            street = " ".join(str(x).strip() for x in [attrs.get("ADDRESSNUM"), attrs.get("STREETNAME")] if x)
            addr = f"{street}, San Jose, CA" if street else "San Jose Public Park Strip, CA"
            spots.append(
                _make_tree_spot(
                    f"tree-sj-{attrs.get('OBJECTID')}",
                    float(geom["y"]),
                    float(geom["x"]),
                    lat,
                    lng,
                    sp_raw,
                    info,
                    addr,
                    "San Jose 市政府交通局公开行道树库",
                    "City of San Jose DOT Official Open Tree GIS",
                )
            )
        return spots
    except Exception:
        return []


async def _fetch_sf_trees(client: httpx.AsyncClient, lat: float, lng: float, radius_miles: float) -> List[Dict[str, Any]]:
    if not (37.68 <= lat <= 37.84 and -122.53 <= lng <= -122.34):
        return []
    min_lat, min_lng, max_lat, max_lng = _bbox_for_radius(lat, lng, radius_miles)
    where = (
        f"latitude > {min_lat} AND latitude < {max_lat} AND longitude > {min_lng} AND longitude < {max_lng} AND ("
        "upper(species) LIKE '%ERIOBOTRYA JAPONICA%' OR upper(species) LIKE '%FICUS CARICA%' OR "
        "upper(species) LIKE '%CITRUS%' OR upper(species) LIKE '%PRUNUS CERASIFERA%' OR "
        "upper(species) LIKE '%OLEA EUROPAEA%' OR upper(species) LIKE '%MALUS%' OR "
        "upper(species) LIKE '%MORUS%' OR upper(species) LIKE '%PUNICA%' OR "
        "upper(species) LIKE '%DIOSPYROS%' OR upper(species) LIKE '%FEIJOA%' OR upper(species) LIKE '%AVOCADO%')"
    )
    try:
        r = await client.get(
            "https://data.sfgov.org/resource/tkzw-k3nq.json",
            params={"$where": where, "$limit": 40},
            follow_redirects=True,
        )
        if r.status_code != 200:
            return []
        spots = []
        for row in r.json():
            if not row.get("latitude") or not row.get("longitude"):
                continue
            sp_raw = row.get("species") or ""
            info = classify_edible_tree(sp_raw)
            if not info:
                continue
            desc = (row.get("description") or row.get("qaddress") or "").split("|")[0].strip()
            addr = f"{desc}, San Francisco, CA" if desc else "San Francisco Sidewalk Tree"
            spots.append(
                _make_tree_spot(
                    f"tree-sf-{row.get('treeid')}",
                    float(row["latitude"]),
                    float(row["longitude"]),
                    lat,
                    lng,
                    sp_raw.split("::")[-1].strip(),
                    info,
                    addr,
                    "旧金山 DataSF 官方公开行道树库",
                    "DataSF Official Street Tree Open Data",
                )
            )
        return spots
    except Exception:
        return []


async def _fetch_nyc_trees(client: httpx.AsyncClient, lat: float, lng: float, radius_miles: float) -> List[Dict[str, Any]]:
    if not (40.48 <= lat <= 40.95 and -74.28 <= lng <= -73.68):
        return []
    min_lat, min_lng, max_lat, max_lng = _bbox_for_radius(lat, lng, radius_miles)
    where = (
        f"latitude > {min_lat} AND latitude < {max_lat} AND longitude > {min_lng} AND longitude < {max_lng} AND ("
        "spc_common LIKE '%mulberry%' OR spc_common LIKE '%apple%' OR spc_common LIKE '%plum%' OR "
        "spc_common LIKE '%walnut%' OR spc_common LIKE '%peach%' OR spc_common LIKE '%fig%' OR "
        "spc_common LIKE '%persimmon%' OR spc_latin LIKE '%Prunus avium%')"
    )
    try:
        r = await client.get(
            "https://data.cityofnewyork.us/resource/uvpi-gqnh.json",
            params={"$where": where, "$limit": 40},
            follow_redirects=True,
        )
        if r.status_code != 200:
            return []
        spots = []
        for row in r.json():
            if not row.get("latitude") or not row.get("longitude"):
                continue
            sp_raw = f"{row.get('spc_latin') or ''} {row.get('spc_common') or ''}".strip()
            info = classify_edible_tree(sp_raw)
            if not info:
                continue
            addr = f"{row.get('address') or 'NYC Street'}, {row.get('borough') or 'New York'}, NY"
            spots.append(
                _make_tree_spot(
                    f"tree-nyc-{row.get('tree_id')}",
                    float(row["latitude"]),
                    float(row["longitude"]),
                    lat,
                    lng,
                    row.get("spc_common") or row.get("spc_latin") or "",
                    info,
                    addr,
                    "纽约市政府 NYC Open Data 官方行道树库",
                    "NYC Open Data Street Tree Census",
                )
            )
        return spots
    except Exception:
        return []


async def _fetch_osm_fruit_trees(client: httpx.AsyncClient, lat: float, lng: float, radius_miles: float) -> List[Dict[str, Any]]:
    """Nationwide fallback: OpenStreetMap public fruit trees & community orchards."""
    r_m = int(min(radius_miles, 8.0) * 1609.34)
    q = f"""
[out:json][timeout:10];
(
  node["natural"="tree"]["species"~"Citrus|Ficus carica|Eriobotrya japonica|Malus|Pyrus communis|Prunus|Olea europaea|Punica|Morus|Persea|Juglans|Diospyros|Feijoa|Acca",i](around:{r_m},{lat},{lng});
  node["natural"="tree"]["genus"~"Citrus|Eriobotrya|Malus|Juglans|Morus|Punica|Diospyros|Persea",i](around:{r_m},{lat},{lng});
  node["natural"="tree"]["produce"](around:{r_m},{lat},{lng});
  nwr["landuse"="orchard"]["access"!="private"](around:{r_m},{lat},{lng});
);
out center tags 35;
"""
    for ep in ("https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter"):
        try:
            r = await client.post(ep, data={"data": q})
            if r.status_code != 200:
                continue
            spots = []
            for el in r.json().get("elements", []):
                el_lat = el.get("lat") or (el.get("center") or {}).get("lat")
                el_lng = el.get("lon") or (el.get("center") or {}).get("lon")
                if el_lat is None or el_lng is None:
                    continue
                tags = el.get("tags") or {}
                if tags.get("access") == "private":
                    continue
                if tags.get("landuse") == "orchard":
                    name = tags.get("name") or "Public Community Orchard"
                    spots.append(
                        _make_tree_spot(
                            f"tree-osm-{el.get('id')}",
                            float(el_lat),
                            float(el_lng),
                            lat,
                            lng,
                            name,
                            ("🌳", "公共果园/可食公园", "Community Orchard", "按季节开放（遵守公园标示）", "Seasonal harvest (follow park signs)"),
                            tags.get("addr:street") or name,
                            "OpenStreetMap 公共果园开源数据",
                            "OpenStreetMap Public Orchard Data",
                        )
                    )
                    continue
                sp_raw = " ".join(
                    x for x in [tags.get("species"), tags.get("genus"), tags.get("genus:en"), tags.get("produce"), tags.get("name")] if x
                )
                info = classify_edible_tree(sp_raw)
                if not info:
                    continue
                spots.append(
                    _make_tree_spot(
                        f"tree-osm-{el.get('id')}",
                        float(el_lat),
                        float(el_lng),
                        lat,
                        lng,
                        tags.get("species") or tags.get("genus:en") or tags.get("genus") or tags.get("produce") or "",
                        info,
                        tags.get("addr:street") or "Public Street / Park (OSM)",
                        "OpenStreetMap 开源公共植物记录",
                        "OpenStreetMap Public Tree Data",
                    )
                )
            return spots
        except Exception:
            continue
    return []


async def fetch_public_fruit_trees(lat: float, lng: float, radius_miles: float) -> Tuple[List[Dict[str, Any]], bool]:
    """Fetch & deduplicate diverse public fruit trees nearby (max 16 well-spaced trees so map stays clean)."""
    async with httpx.AsyncClient(headers={"User-Agent": USER_AGENT}, timeout=10.0) as client:
        batches = await asyncio.gather(
            _fetch_cupertino_trees(client, lat, lng, radius_miles),
            _fetch_sanjose_trees(client, lat, lng, radius_miles),
            _fetch_sf_trees(client, lat, lng, radius_miles),
            _fetch_nyc_trees(client, lat, lng, radius_miles),
            _fetch_osm_fruit_trees(client, lat, lng, radius_miles),
            return_exceptions=True,
        )

    raw: List[Dict[str, Any]] = []
    for b in batches:
        if isinstance(b, list):
            raw.extend(b)

    if not raw:
        return [], False

    # Sort nearest first, then pick geographically spaced + species-diverse trees
    # (so 20 apple trees in one park don't flood the list)
    raw.sort(key=lambda s: s["distance_miles"])
    picked: List[Dict[str, Any]] = []
    seen_grid: set = set()
    species_count: Dict[str, int] = {}

    for sp in raw:
        if sp["distance_miles"] > radius_miles + 0.3:
            continue
        # Cluster spacing (~150m grid per species)
        gkey = (round(sp["lat"], 3), round(sp["lng"], 3), sp["name_zh"][:8])
        if gkey in seen_grid:
            continue
        sp_bucket = sp["name_zh"].split("（")[0]
        if species_count.get(sp_bucket, 0) >= 4:
            continue
        seen_grid.add(gkey)
        species_count[sp_bucket] = species_count.get(sp_bucket, 0) + 1
        picked.append(sp)
        if len(picked) >= 16:
            break

    return picked, True
