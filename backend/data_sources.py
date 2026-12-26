"""Live US Free-Resource Data Aggregator (v2 — High Precision Geocoding + Clean POIs).

Concurrently queries:
1. Geocoding & Autocomplete: ArcGIS World Geocoder (free, typo-tolerant, prefers
   cities/street addresses over county centroids) + Zippopotam.us + Nominatim fallback.
2. Feed America Open API (feedam.org) — 275k+ verified US food pantries, church food
   distributions, soup kitchens, mobile pantries, community fridges, diaper banks.
3. OpenStreetMap Overpass API — segmented quotas so Costco / Sam's Club / IKEA /
   99 Ranch / H Mart / Sprouts / Safeway / Trader Joe's / Whole Foods / fast-food
   freebies / public libraries / shelters / bike repair stations are never crowded out.
4. Local SQLite community_spots + live crowdsourced check-ins.
"""

from __future__ import annotations

import asyncio
import json
import re
from typing import Any, Dict, List, Optional, Tuple
from urllib.parse import quote_plus

import httpx

from .brand_rules import is_likely_open_now, match_brand_rule
from .db import cache_get, cache_set, get_checkin_summary, get_community_spots_nearby, haversine_miles
from .fruit_trees import fetch_public_fruit_trees

USER_AGENT = "ZeroMapMVP/2.0 (US Free Resource Aggregator; contact@zeromap.local)"

QUICK_HUBS: Dict[str, Dict[str, Any]] = {
    "los angeles": {"lat": 34.0549, "lng": -118.2426, "label": "Los Angeles, CA 90012", "city": "Los Angeles", "state": "CA", "zip": "90012"},
    "la": {"lat": 34.0549, "lng": -118.2426, "label": "Los Angeles, CA 90012", "city": "Los Angeles", "state": "CA", "zip": "90012"},
    "洛杉矶": {"lat": 34.0549, "lng": -118.2426, "label": "Los Angeles, CA 90012", "city": "Los Angeles", "state": "CA", "zip": "90012"},
    "90012": {"lat": 34.0549, "lng": -118.2426, "label": "Los Angeles, CA 90012", "city": "Los Angeles", "state": "CA", "zip": "90012"},
    "san francisco": {"lat": 37.7813, "lng": -122.4112, "label": "San Francisco, CA 94102", "city": "San Francisco", "state": "CA", "zip": "94102"},
    "sf": {"lat": 37.7813, "lng": -122.4112, "label": "San Francisco, CA 94102", "city": "San Francisco", "state": "CA", "zip": "94102"},
    "旧金山": {"lat": 37.7813, "lng": -122.4112, "label": "San Francisco, CA 94102", "city": "San Francisco", "state": "CA", "zip": "94102"},
    "94102": {"lat": 37.7813, "lng": -122.4112, "label": "San Francisco, CA 94102", "city": "San Francisco", "state": "CA", "zip": "94102"},
    "santa clara": {"lat": 37.3541, "lng": -121.9552, "label": "Santa Clara, CA 95051", "city": "Santa Clara", "state": "CA", "zip": "95051"},
    "san jose": {"lat": 37.3382, "lng": -121.8863, "label": "San Jose, CA 95113", "city": "San Jose", "state": "CA", "zip": "95113"},
    "cupertino": {"lat": 37.3230, "lng": -122.0322, "label": "Cupertino, CA 95014", "city": "Cupertino", "state": "CA", "zip": "95014"},
    "sunnyvale": {"lat": 37.3688, "lng": -122.0363, "label": "Sunnyvale, CA 94086", "city": "Sunnyvale", "state": "CA", "zip": "94086"},
    "硅谷": {"lat": 37.3541, "lng": -121.9552, "label": "Santa Clara / Silicon Valley, CA 95051", "city": "Santa Clara", "state": "CA", "zip": "95051"},
    "new york": {"lat": 40.7185, "lng": -73.9905, "label": "New York, NY 10002", "city": "New York", "state": "NY", "zip": "10002"},
    "nyc": {"lat": 40.7185, "lng": -73.9905, "label": "New York, NY 10002", "city": "New York", "state": "NY", "zip": "10002"},
    "纽约": {"lat": 40.7185, "lng": -73.9905, "label": "New York, NY 10002", "city": "New York", "state": "NY", "zip": "10002"},
    "10002": {"lat": 40.7185, "lng": -73.9905, "label": "New York, NY 10002", "city": "New York", "state": "NY", "zip": "10002"},
    "seattle": {"lat": 47.6062, "lng": -122.3321, "label": "Seattle, WA 98101", "city": "Seattle", "state": "WA", "zip": "98101"},
    "西雅图": {"lat": 47.6062, "lng": -122.3321, "label": "Seattle, WA 98101", "city": "Seattle", "state": "WA", "zip": "98101"},
    "98101": {"lat": 47.6062, "lng": -122.3321, "label": "Seattle, WA 98101", "city": "Seattle", "state": "WA", "zip": "98101"},
    "austin": {"lat": 30.2672, "lng": -97.7431, "label": "Austin, TX 78701", "city": "Austin", "state": "TX", "zip": "78701"},
    "奥斯汀": {"lat": 30.2672, "lng": -97.7431, "label": "Austin, TX 78701", "city": "Austin", "state": "TX", "zip": "78701"},
    "78701": {"lat": 30.2672, "lng": -97.7431, "label": "Austin, TX 78701", "city": "Austin", "state": "TX", "zip": "78701"},
    "chicago": {"lat": 41.8781, "lng": -87.6298, "label": "Chicago, IL 60604", "city": "Chicago", "state": "IL", "zip": "60604"},
    "芝加哥": {"lat": 41.8781, "lng": -87.6298, "label": "Chicago, IL 60604", "city": "Chicago", "state": "IL", "zip": "60604"},
    "irvine": {"lat": 33.6846, "lng": -117.8265, "label": "Irvine, CA 92614", "city": "Irvine", "state": "CA", "zip": "92614"},
    "尔湾": {"lat": 33.6846, "lng": -117.8265, "label": "Irvine, CA 92614", "city": "Irvine", "state": "CA", "zip": "92614"},
}

FEEDAM_ALLOWED_TYPES = {
    "food_pantry": ("food", "aid", "免费食物银行/蔬菜干货包", "Free groceries & pantry food box"),
    "soup_kitchen": ("food", "aid", "免费热餐/施粥食堂", "Free hot prepared meals"),
    "food_bank": ("food", "aid", "大型区域食物银行发放点", "Regional food bank distribution"),
    "mobile_pantry": ("food", "aid", "流动免费新鲜蔬果分发车", "Mobile free fresh produce & groceries"),
    "community_fridge": ("food", "sharing", "社区 24 小时免费互助冰箱", "24/7 community fridge (take what you need)"),
    "diaper_bank": ("clothing", "aid", "免费婴儿尿布与母婴日用品", "Free diapers & baby essentials"),
    "free_clinic": ("public", "aid", "免费社区义诊与基础医疗", "Free community healthcare clinic"),
    "emergency": ("housing", "aid", "应急食物/住宿救助站", "Emergency food & shelter assistance"),
    "home_delivered_meals": ("food", "aid", "免费送餐上门（老人/行动不便）", "Free home-delivered meals"),
}

OVERPASS_ENDPOINTS = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
]

ARCGIS_SUGGEST_URL = "https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/suggest"
ARCGIS_FIND_URL = "https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates"

SCHOOL_LIB_EXCLUDES = (
    "high school",
    "middle school",
    "elementary",
    "junior high",
    "preschool",
    "academy",
    "health sciences",
    "law library",
    "school library",
    "student",
    "learning commons",
    "jesuit",
    "reading room",
    "seminary",
    "rosicrucian",
    "church library",
    "orradre",
    "college library",
    "university library",
)


async def suggest_addresses(text: str) -> List[Dict[str, str]]:
    """Real-time US address autocomplete powered by ArcGIS Suggest API."""
    q = (text or "").strip()
    if len(q) < 2:
        return []
    try:
        async with httpx.AsyncClient(headers={"User-Agent": USER_AGENT}, timeout=5.0) as client:
            r = await client.get(
                ARCGIS_SUGGEST_URL,
                params={"text": q, "countryCode": "USA", "maxSuggestions": 6, "f": "pjson"},
            )
            if r.status_code != 200:
                return []
            items = r.json().get("suggestions", [])
            # Prefer real addresses/cities over county polygons
            out = []
            for it in items:
                label = it.get("text") or ""
                if not label:
                    continue
                out.append({"text": label, "magicKey": it.get("magicKey", "")})
            return out
    except Exception:
        return []


async def _arcgis_find(client: httpx.AsyncClient, single_line: str, magic_key: str = "") -> Optional[Dict[str, Any]]:
    params: Dict[str, Any] = {
        "SingleLine": single_line,
        "countryCode": "USA",
        "maxLocations": 5,
        "outFields": "Match_addr,Addr_type,City,RegionAbbr,Postal",
        "f": "pjson",
    }
    if magic_key:
        params["magicKey"] = magic_key
    try:
        r = await client.get(ARCGIS_FIND_URL, params=params)
        if r.status_code != 200:
            return None
        cands = r.json().get("candidates", [])
        if not cands:
            return None
        # Prefer exact street addresses, postal codes, and cities over Subadmin (County)
        type_priority = {
            "PointAddress": 0,
            "Subaddress": 0,
            "StreetAddress": 1,
            "StreetInt": 1,
            "POI": 2,
            "Postal": 2,
            "Locality": 2,
            "StreetName": 3,
            "Subadmin": 6,
            "Admin": 7,
        }
        cands.sort(key=lambda c: (type_priority.get(c.get("attributes", {}).get("Addr_type", ""), 4), -float(c.get("score", 0))))
        best = cands[0]
        if float(best.get("score", 0)) < 70:
            return None
        attrs = best.get("attributes", {})
        loc = best["location"]
        return {
            "lat": float(loc["y"]),
            "lng": float(loc["x"]),
            "label": best.get("address") or single_line,
            "city": attrs.get("City") or best.get("address", "").split(",")[0],
            "state": attrs.get("RegionAbbr") or "",
            "zip": (attrs.get("Postal") or "")[:5],
        }
    except Exception:
        return None


async def geocode_address(query: str, magic_key: str = "") -> Optional[Dict[str, Any]]:
    q = (query or "").strip()
    if not q:
        return QUICK_HUBS["los angeles"]
    q_low = q.lower()
    if not magic_key and q_low in QUICK_HUBS:
        return QUICK_HUBS[q_low]

    async with httpx.AsyncClient(headers={"User-Agent": USER_AGENT}, timeout=8.0) as client:
        # 1) Exact 5-digit US ZIP code -> Zippopotam instant lookup
        if re.fullmatch(r"\d{5}", q):
            try:
                r = await client.get(f"https://api.zippopotam.us/us/{q}")
                if r.status_code == 200:
                    d = r.json()
                    p = d["places"][0]
                    city, state = p["place name"], p["state abbreviation"]
                    return {
                        "lat": float(p["latitude"]),
                        "lng": float(p["longitude"]),
                        "label": f"{city}, {state} {q}",
                        "city": city,
                        "state": state,
                        "zip": q,
                    }
            except Exception:
                pass

        # 2) Primary: ArcGIS World Geocoder (accurate city & US street address matching)
        hit = await _arcgis_find(client, q, magic_key=magic_key)
        if hit:
            return hit

        # 3) Typo-tolerant fallback for partial/misspelled street names like "3750 mireverda ct"
        # Progressively trim the street word prefix and ask ArcGIS Suggest for the closest US street
        tokens = q.split()
        if len(tokens) >= 2 and re.match(r"^\d+$", tokens[0]) and len(tokens[1]) >= 4:
            street_word = tokens[1]
            for trim_len in (min(len(street_word) - 1, 7), 5, 4):
                prefix_q = f"{tokens[0]} {street_word[:trim_len]}"
                try:
                    sr = await client.get(
                        ARCGIS_SUGGEST_URL,
                        params={"text": prefix_q, "countryCode": "USA", "maxSuggestions": 5, "f": "pjson"},
                    )
                    sugs = sr.json().get("suggestions", [])
                    # Score suggestions by character overlap with user's original street word
                    if sugs:
                        sw_low = street_word.lower()
                        sugs.sort(
                            key=lambda s: sum(1 for ch in set(sw_low) if ch in (s.get("text", "").lower())),
                            reverse=True,
                        )
                        best_sug = sugs[0]
                        hit2 = await _arcgis_find(client, best_sug["text"], magic_key=best_sug.get("magicKey", ""))
                        if hit2:
                            hit2["fuzzy_corrected"] = True
                            return hit2
                except Exception:
                    pass

        # 4) Fallback: OSM Nominatim (prefer city/town/residential over county)
        try:
            r = await client.get(
                "https://nominatim.openstreetmap.org/search",
                params={"q": q, "format": "json", "addressdetails": 1, "countrycodes": "us", "limit": 5},
            )
            if r.status_code == 200 and r.json():
                items = r.json()
                items.sort(key=lambda it: 1 if it.get("addresstype") == "county" else 0)
                item = items[0]
                addr = item.get("address", {})
                city = addr.get("city") or addr.get("town") or addr.get("village") or addr.get("county") or q
                state = addr.get("state", "")
                postcode = addr.get("postcode", "")
                short_label = ", ".join(x for x in [city, state, postcode] if x)
                return {
                    "lat": float(item["lat"]),
                    "lng": float(item["lon"]),
                    "label": short_label or item.get("display_name", q)[:60],
                    "city": city,
                    "state": state,
                    "zip": postcode[:5] if postcode else "",
                }
        except Exception:
            pass
    return None


async def reverse_geocode(lat: float, lng: float) -> Dict[str, Any]:
    try:
        async with httpx.AsyncClient(headers={"User-Agent": USER_AGENT}, timeout=6.0) as client:
            r = await client.get(
                "https://nominatim.openstreetmap.org/reverse",
                params={"lat": lat, "lon": lng, "format": "json", "addressdetails": 1},
            )
            if r.status_code == 200:
                d = r.json()
                addr = d.get("address", {})
                city = addr.get("city") or addr.get("town") or addr.get("suburb") or addr.get("county") or "Current Location"
                state = addr.get("state", "")
                postcode = (addr.get("postcode") or "")[:5]
                label = ", ".join(x for x in [city, state, postcode] if x)
                return {"lat": lat, "lng": lng, "label": label or f"{lat:.4f}, {lng:.4f}", "city": city, "state": state, "zip": postcode}
    except Exception:
        pass
    return {"lat": lat, "lng": lng, "label": f"{lat:.4f}, {lng:.4f}", "city": "", "state": "", "zip": ""}


def _format_feedam_hours(hours_raw: Optional[str]) -> Tuple[str, str]:
    if not hours_raw or hours_raw.strip() == "{}":
        return ("具体发菜时段请提前点击官网或致电确认", "Check website or call ahead for exact distribution hours")
    try:
        obj = json.loads(hours_raw)
        if isinstance(obj, dict) and obj:
            day_zh = {
                "monday": "周一", "tuesday": "周二", "wednesday": "周三",
                "thursday": "周四", "friday": "周五", "saturday": "周六", "sunday": "周日", "daily": "每日",
            }
            parts_zh, parts_en = [], []
            for k, v in list(obj.items())[:5]:
                val = str(v)
                if "not sure" in val.lower():
                    parts_zh.append(f"{day_zh.get(k.lower(), k)}（具体时间见官网/致电）")
                    parts_en.append(f"{k.title()} (confirm exact hours)")
                else:
                    parts_zh.append(f"{day_zh.get(k.lower(), k)} {val}")
                    parts_en.append(f"{k.title()}: {val}")
            return (" · ".join(parts_zh), " · ".join(parts_en))
    except Exception:
        pass
    s = str(hours_raw)[:120]
    return (s, s)


RESTRICTED_SITE_PHRASES = (
    "residents only",
    "for eligible residents",
    "tenants only",
    "students only",
    "patients only",
    "members only",
    "employees only",
    "building residents",
)

RESTRICTED_NAME_KEYWORDS = (
    "midpen -",
    "apartments",
    "elementary school",
    "middle school",
    "high school",
    "school district",
)


async def fetch_feedam_spots(lat: float, lng: float, radius_miles: float) -> Tuple[List[Dict[str, Any]], bool]:
    """Query Feed America Open API (275k+ verified US food pantries, churches & aid sites)."""
    spots: List[Dict[str, Any]] = []
    try:
        async with httpx.AsyncClient(headers={"User-Agent": USER_AGENT}, timeout=9.0) as client:
            r = await client.get(
                "https://feedam.org/api/resources/nearby",
                params={"lat": lat, "lng": lng, "radius": max(2, int(round(radius_miles))), "limit": 70},
            )
            if r.status_code != 200:
                return [], False
            data = r.json()
            for item in data.get("resources", []):
                rtype = (item.get("resource_type") or "").lower()
                if rtype not in FEEDAM_ALLOWED_TYPES:
                    continue
                if item.get("lat") is None or item.get("lng") is None:
                    continue
                cat, tier, default_offer_zh, default_offer_en = FEEDAM_ALLOWED_TYPES[rtype]
                raw_name = (item.get("name") or "Community Food Pantry").strip()
                name_low = raw_name.lower()
                req_text = (item.get("requirements_text") or "").strip()
                req_low = req_text.lower()

                # Filter out closed/internal sites (apartment-residents-only, K-12 school internal sites)
                if any(p in req_low for p in RESTRICTED_SITE_PHRASES):
                    continue
                if any(k in name_low for k in RESTRICTED_NAME_KEYWORDS) and "open to all" not in req_low:
                    continue

                services: List[str] = []
                try:
                    services = json.loads(item.get("services_offered_json") or "[]")
                except Exception:
                    services = []
                svc_text = " ".join(str(x).lower() for x in services)

                requires_id = item.get("requires_id")
                requires_res = item.get("requires_residency")
                if requires_id or requires_res or ("id" in req_low and "no id" not in req_low) or "proof" in req_low or "zip" in req_low or "county" in req_low:
                    threshold = "residency"
                elif "open to all" in req_low or "no id" in req_low or "walk-up" in req_low or "drive-thru" in req_low or item.get("accepts_walkins") == 1 or rtype in ("soup_kitchen", "community_fridge"):
                    threshold = "zero"
                else:
                    threshold = "residency"

                hours_zh, hours_en = _format_feedam_hours(item.get("hours_json"))
                is_church = any(w in name_low for w in ("church", "parish", "st.", "saint ", "temple", "chapel", "ministry", "salvation army", "lutheran", "baptist", "methodist", "catholic", "presbyterian"))
                prefix_zh = "⛪ 教堂/公益免费发菜站 · " if is_church and rtype in ("food_pantry", "food_bank") else ""
                svc_badge = f"（提供：{', '.join(services[:4])}）" if services else ""
                svc_badge_en = f" ({', '.join(services[:4])})" if services else ""

                tips_zh = f"领取条件：{req_text or '建议出行前电话确认当日余量'}。"
                if tier == "aid":
                    tips_zh += " 公益救助资源，请按需领取；也欢迎向机构捐赠物资。"
                tips_en = f"Requirements: {req_text or 'Call ahead to confirm hours & availability.'}"

                addr = ", ".join(x for x in [item.get("address"), item.get("city"), item.get("state"), item.get("zip")] if x)
                tags = []
                if is_church:
                    tags.append("教堂发菜")
                if rtype == "soup_kitchen":
                    tags.append("免费热饭")
                elif rtype == "community_fridge":
                    tags.append("社区冰箱")
                elif rtype == "diaper_bank":
                    tags.append("母婴免费")
                elif rtype == "free_clinic":
                    tags.append("免费医疗")
                else:
                    tags.append("免费蔬果干货")
                if "shelter" in svc_text:
                    tags.append("含庇护")
                if "clothing" in svc_text:
                    tags.append("含衣物")

                spots.append(
                    {
                        "id": f"feedam-{item['id']}",
                        "name": raw_name,
                        "name_zh": f"{prefix_zh}{raw_name}",
                        "category": cat,
                        "tier": tier,
                        "threshold": threshold,
                        "lat": float(item["lat"]),
                        "lng": float(item["lng"]),
                        "distance_miles": round(float(item.get("distance") or haversine_miles(lat, lng, float(item["lat"]), float(item["lng"]))), 2),
                        "address": addr,
                        "offer_zh": f"{default_offer_zh}{svc_badge}",
                        "offer_en": f"{default_offer_en}{svc_badge_en}",
                        "hours_zh": hours_zh,
                        "hours_en": hours_en,
                        "tips_zh": tips_zh,
                        "tips_en": tips_en,
                        "website": item.get("website") or "",
                        "phone": item.get("phone") or "",
                        "tags": tags[:4],
                        "source": "feedam",
                        "open_likely": None if item.get("hours_status") == "unknown" else (item.get("hours_status") == "open"),
                    }
                )
        return spots[:28], True
    except Exception:
        return [], False


def _osm_address(tags: Dict[str, Any]) -> str:
    street = " ".join(x for x in [tags.get("addr:housenumber"), tags.get("addr:street")] if x)
    city = tags.get("addr:city") or ""
    state = tags.get("addr:state") or ""
    postcode = tags.get("addr:postcode") or ""
    parts = [p for p in [street, city, state, postcode] if p]
    return ", ".join(parts)


async def fetch_overpass_spots(lat: float, lng: float, radius_miles: float) -> Tuple[List[Dict[str, Any]], bool]:
    """Query OpenStreetMap Overpass API with segmented per-category quotas so
    high-value sampling stores (Costco, 99 Ranch, H Mart, IKEA, Trader Joe's)
    and public libraries are never crowded out by coffee chains."""
    radius_m = int(min(radius_miles, 12.0) * 1609.34)
    # Give Costco / IKEA / Asian grocery sampling a generous minimum radius (at least 6 miles)
    bigbox_r = max(radius_m, 9500)
    amenity_r = min(radius_m, 10000)

    sampling_regex = "^(Costco|Sam's Club|IKEA|Trader Joe's|Whole Foods|Sprouts|99 Ranch|H Mart|Mitsuwa|Safeway|Albertsons|Vons|Kroger|Ralphs)"
    perks_regex = "^(Krispy Kreme|Nothing Bundt Cakes|Panera|Taco Bell|Dutch Bros|Sephora|Del Taco|Whataburger|Starbucks|Dunkin)"

    # Segmented Overpass outputs guarantee balanced results across ALL categories
    query = f"""
[out:json][timeout:14];
(nwr["name"~"{sampling_regex}",i](around:{bigbox_r},{lat},{lng}););
out center tags 70;
(nwr["name"~"{perks_regex}",i](around:{amenity_r},{lat},{lng}););
out center tags 65;
(nwr["amenity"~"^(library|public_bookcase|bicycle_repair_station)$"](around:{amenity_r},{lat},{lng}););
out center tags 45;
(
  nwr["amenity"="drinking_water"](around:{min(amenity_r, 4000)},{lat},{lng});
  nwr["amenity"="social_facility"]["social_facility"~"^(food_bank|soup_kitchen|shelter|clothing_bank)$"](around:{amenity_r},{lat},{lng});
  nwr["shop"="charity"](around:{amenity_r},{lat},{lng});
  nwr["tourism"="camp_site"]["fee"="no"](around:{bigbox_r},{lat},{lng});
);
out center tags 45;
"""
    data = None
    async with httpx.AsyncClient(headers={"User-Agent": USER_AGENT}, timeout=16.0) as client:
        for endpoint in OVERPASS_ENDPOINTS:
            try:
                r = await client.post(endpoint, data={"data": query})
                if r.status_code == 200:
                    data = r.json()
                    break
            except Exception:
                continue

    if not data:
        return [], False

    elements = data.get("elements", [])
    parsed: List[Tuple[float, Dict[str, Any], float, float]] = []
    for el in elements:
        el_lat = el.get("lat") or (el.get("center") or {}).get("lat")
        el_lng = el.get("lon") or (el.get("center") or {}).get("lon")
        if el_lat is None or el_lng is None:
            continue
        dist = haversine_miles(lat, lng, float(el_lat), float(el_lng))
        if dist <= max(radius_miles + 0.5, 6.2):
            parsed.append((dist, el, float(el_lat), float(el_lng)))
    parsed.sort(key=lambda x: x[0])

    spots: List[Dict[str, Any]] = []
    brand_counts: Dict[str, int] = {}
    type_counts: Dict[str, int] = {}
    seen_coords: set = set()

    for dist, el, el_lat, el_lng in parsed:
        tags = el.get("tags") or {}
        name = (tags.get("name") or "").strip()
        brand = (tags.get("brand") or "").strip()
        amenity = tags.get("amenity") or ""
        social = tags.get("social_facility") or ""
        shop = tags.get("shop") or ""
        tourism = tags.get("tourism") or ""
        addr = _osm_address(tags)
        hours = tags.get("opening_hours") or ""
        website = tags.get("website") or tags.get("contact:website") or ""
        phone = tags.get("phone") or tags.get("contact:phone") or ""
        el_id = f"osm-{el.get('type','n')}-{el.get('id')}"

        coord_key = (round(el_lat, 3), round(el_lng, 3), (name or amenity).lower()[:14])
        if coord_key in seen_coords:
            continue

        # 1) Brand freebie / sampling rule match
        rule = match_brand_rule(name, brand)
        if rule:
            # Skip non-bigbox items outside user's strict radius
            if dist > radius_miles + 0.4 and rule["key"] not in ("costco", "sams_club", "ikea", "ranch99", "hmart"):
                continue
            k = rule["key"]
            if brand_counts.get(k, 0) >= rule.get("max_per_search", 2):
                continue
            brand_counts[k] = brand_counts.get(k, 0) + 1
            seen_coords.add(coord_key)
            spots.append(
                {
                    "id": el_id,
                    "name": name or rule["title_en"],
                    "name_zh": rule["title_zh"] if not name else (f"{rule['title_zh']}（{name}）" if k in ("safeway", "sprouts") else rule["title_zh"]),
                    "category": rule["category"],
                    "tier": rule["tier"],
                    "threshold": rule["threshold"],
                    "lat": el_lat,
                    "lng": el_lng,
                    "distance_miles": dist,
                    "address": addr,
                    "offer_zh": rule["offer_zh"],
                    "offer_en": rule["offer_en"],
                    "hours_zh": hours or rule["hours_zh"],
                    "hours_en": hours or rule["hours_en"],
                    "tips_zh": rule["tips_zh"],
                    "tips_en": rule["tips_en"],
                    "website": website,
                    "phone": phone,
                    "tags": list(rule["tags"]),
                    "source": "osm_brand_rule",
                    "priority_boost": 2 if k in ("costco", "sams_club", "ikea", "ranch99", "hmart", "trader_joes", "sprouts", "safeway", "nothing_bundt", "sephora") else 1,
                    "open_likely": is_likely_open_now(rule.get("schedule_window")),
                }
            )
            continue

        if dist > radius_miles + 0.4:
            continue

        # 2) Public Library (exclude private school / campus restricted libraries)
        if amenity == "library":
            name_low = name.lower()
            if not name or any(ex in name_low for ex in SCHOOL_LIB_EXCLUDES):
                continue
            if type_counts.get("library", 0) >= 5:
                continue
            type_counts["library"] = type_counts.get("library", 0) + 1
            seen_coords.add(coord_key)
            spots.append(
                {
                    "id": el_id,
                    "name": name,
                    "name_zh": f"{name}（免费博物馆通票/借工具/Wi-Fi）",
                    "category": "public",
                    "tier": "perk",
                    "threshold": "zero",
                    "lat": el_lat,
                    "lng": el_lng,
                    "distance_miles": dist,
                    "address": addr,
                    "offer_zh": "免费空调自习、高速 Wi-Fi、洗手间；办免费借书证常可领免费博物馆/州立公园通票、借工具和移动热点",
                    "offer_en": "Free Wi-Fi, A/C, restrooms & books; free library card unlocks museum/park passes & lending tools",
                    "hours_zh": hours or "通常周一至周六 10:00–18:00",
                    "hours_en": hours or "Typically Mon–Sat 10am–6pm",
                    "tips_zh": "美国最强零元公共福利！不办卡也能免费蹭网充电，办卡后可查馆内 Discover & Go 免费门票。",
                    "tips_en": "America's best free resource — free Wi-Fi/power for all; card unlocks free museum & park passes.",
                    "website": website,
                    "phone": phone,
                    "tags": ["图书馆宝藏", "免费门票", "免费Wi-Fi"],
                    "source": "osm",
                    "priority_boost": 2,
                    "open_likely": is_likely_open_now({"weekday": (10, 18), "weekend": (10, 17)}),
                }
            )
            continue

        # 3) Little Free Library / Public Bookcase
        if amenity == "public_bookcase":
            if type_counts.get("public_bookcase", 0) >= 4:
                continue
            type_counts["public_bookcase"] = type_counts.get("public_bookcase", 0) + 1
            seen_coords.add(coord_key)
            spots.append(
                {
                    "id": el_id,
                    "name": name or "Little Free Library",
                    "name_zh": name or "社区街边免费共享书柜",
                    "category": "public",
                    "tier": "sharing",
                    "threshold": "zero",
                    "lat": el_lat,
                    "lng": el_lng,
                    "distance_miles": dist,
                    "address": addr,
                    "offer_zh": "24 小时街头共享书柜：免费拿书看，有闲置书也可以顺手放入分享",
                    "offer_en": "24/7 curbside Little Free Library — take a book or share a book for free",
                    "hours_zh": "24 小时开放",
                    "hours_en": "Open 24/7",
                    "tips_zh": "完全零门槛，无需归还也不记名。",
                    "tips_en": "Zero barriers — take a book home for free anytime.",
                    "website": website,
                    "phone": phone,
                    "tags": ["免费书籍", "零门槛", "24小时"],
                    "source": "osm",
                    "open_likely": True,
                }
            )
            continue

        # 4) Free Public Bike Repair Station (行)
        if amenity == "bicycle_repair_station":
            if type_counts.get("bike", 0) >= 4:
                continue
            type_counts["bike"] = type_counts.get("bike", 0) + 1
            seen_coords.add(coord_key)
            spots.append(
                {
                    "id": el_id,
                    "name": name or "Public Bicycle Repair Station",
                    "name_zh": name or "公共免费单车维修与打气站",
                    "category": "transit",
                    "tier": "perk",
                    "threshold": "zero",
                    "lat": el_lat,
                    "lng": el_lng,
                    "distance_miles": dist,
                    "address": addr,
                    "offer_zh": "免费公共打气筒、挂车支架与全套六角扳手/撬胎棒，骑行省钱必备",
                    "offer_en": "Free public bike air pump, repair stand & tethered wrenches/tire levers",
                    "hours_zh": "24 小时免费使用",
                    "hours_en": "Free 24/7 access",
                    "tips_zh": "自带补胎片即可 0 元修车打气。",
                    "tips_en": "Free tools & pump right on the street — 24/7.",
                    "website": website,
                    "phone": phone,
                    "tags": ["免费修车打气", "零门槛", "出行"],
                    "source": "osm",
                    "open_likely": True,
                }
            )
            continue

        # 5) Free Drinking Water Station
        if amenity == "drinking_water":
            if type_counts.get("water", 0) >= 3:
                continue
            type_counts["water"] = type_counts.get("water", 0) + 1
            seen_coords.add(coord_key)
            spots.append(
                {
                    "id": el_id,
                    "name": name or "Public Drinking Water Fountain",
                    "name_zh": name or "免费直饮水与水壶灌装点",
                    "category": "public",
                    "tier": "perk",
                    "threshold": "zero",
                    "lat": el_lat,
                    "lng": el_lng,
                    "distance_miles": dist,
                    "address": addr,
                    "offer_zh": "免费公共饮水机/直饮水站，随身带水杯随时补水",
                    "offer_en": "Free public drinking water fountain / bottle refill point",
                    "hours_zh": "随公园/公共场所开放",
                    "hours_en": "Available during park/public access hours",
                    "tips_zh": "外出零元补水点。",
                    "tips_en": "Bring a reusable bottle for free hydration.",
                    "website": website,
                    "phone": phone,
                    "tags": ["免费饮水", "零门槛"],
                    "source": "osm",
                    "open_likely": True,
                }
            )
            continue

        # 6) Named Emergency Shelter / Soup Kitchen / Food Bank / Clothing Bank (skip unnamed noise)
        if amenity == "social_facility" and name:
            if type_counts.get("social", 0) >= 8:
                continue
            type_counts["social"] = type_counts.get("social", 0) + 1
            seen_coords.add(coord_key)
            if social == "shelter" or "shelter" in name.lower() or "housing" in name.lower() or "homefirst" in name.lower():
                cat, offer_zh, offer_en, tag = (
                    "housing",
                    "公益应急庇护所/过夜床位与生活救助转介",
                    "Emergency shelter, overnight beds & supportive housing intake",
                    "应急庇护",
                )
            elif social == "clothing_bank" or "cloth" in name.lower():
                cat, offer_zh, offer_en, tag = (
                    "clothing",
                    "免费公益衣物与日用品发放站",
                    "Free community clothing closet & daily essentials",
                    "免费衣物",
                )
            else:
                cat, offer_zh, offer_en, tag = (
                    "food",
                    "社区食物救助与公益物资发放点",
                    "Community food bank / soup kitchen / outreach support",
                    "公益食物",
                )
            spots.append(
                {
                    "id": el_id,
                    "name": name,
                    "name_zh": name,
                    "category": cat,
                    "tier": "aid",
                    "threshold": "zero",
                    "lat": el_lat,
                    "lng": el_lng,
                    "distance_miles": dist,
                    "address": addr,
                    "offer_zh": offer_zh,
                    "offer_en": offer_en,
                    "hours_zh": hours or "建议电话或拨打 211 确认当日名额",
                    "hours_en": hours or "Check locally or dial 211 to verify intake hours",
                    "tips_zh": "公益救助资源，急需时可求助；拨打美国统一热线 211 可获得 24 小时多语言转介。",
                    "tips_en": "Need-based aid resource. Dial 211 anytime for 24/7 local shelter & aid referrals.",
                    "website": website,
                    "phone": phone,
                    "tags": [tag, "公益救助"],
                    "source": "osm",
                    "open_likely": None,
                }
            )
            continue

        # 7) Charity / Free-Voucher Clothing & Furniture Shops
        if shop == "charity" and name:
            if type_counts.get("charity", 0) >= 4:
                continue
            type_counts["charity"] = type_counts.get("charity", 0) + 1
            seen_coords.add(coord_key)
            spots.append(
                {
                    "id": el_id,
                    "name": name,
                    "name_zh": f"{name}（凭公益券免费领衣物/日用品）",
                    "category": "clothing",
                    "tier": "aid",
                    "threshold": "residency",
                    "lat": el_lat,
                    "lng": el_lng,
                    "distance_miles": dist,
                    "address": addr,
                    "offer_zh": "公益慈善门店，遇困或低收入家庭可向门店/211 申领 Clothing Voucher 免费挑衣服与日用品",
                    "offer_en": "Nonprofit charity store — qualifying households can get free clothing/goods vouchers via local branch or 211",
                    "hours_zh": hours or "通常 09:00–18:00",
                    "hours_en": hours or "Typically 9am–6pm",
                    "tips_zh": "平时为超低公益二手价；急需免费衣物可先联系机构社工或拨打 211 申领免费领衣券。",
                    "tips_en": "Low-cost thrift for the public; dial 211 or ask staff about free Clothing Vouchers if in need.",
                    "website": website,
                    "phone": phone,
                    "tags": ["衣物救助券", "家具日用", "公益"],
                    "source": "osm",
                    "open_likely": is_likely_open_now({"weekday": (9, 18), "weekend": (9, 17)}),
                }
            )
            continue

        # 8) Free Campsite / Overnight Parking (住)
        if tourism == "camp_site" and tags.get("fee") == "no":
            if type_counts.get("camp", 0) >= 3:
                continue
            type_counts["camp"] = type_counts.get("camp", 0) + 1
            seen_coords.add(coord_key)
            spots.append(
                {
                    "id": el_id,
                    "name": name or "Free Dispersed Campsite",
                    "name_zh": name or "免费公共露营/过夜点",
                    "category": "housing",
                    "tier": "perk",
                    "threshold": "zero",
                    "lat": el_lat,
                    "lng": el_lng,
                    "distance_miles": dist,
                    "address": addr,
                    "offer_zh": "OpenStreetMap 标注为免费（fee=no）的公共露营/驻车过夜区域",
                    "offer_en": "Public free campsite (fee=no) mapped on OpenStreetMap",
                    "hours_zh": "通常限连续停留 14 天内，遵守当地标识",
                    "hours_en": "Check local stay limits & fire rules on site",
                    "tips_zh": "出发前请查看现场标志牌并带走垃圾（Leave No Trace）。",
                    "tips_en": "Verify posted signage on arrival and practice Leave No Trace.",
                    "website": website,
                    "phone": phone,
                    "tags": ["免费露营", "零元住宿"],
                    "source": "osm",
                    "open_likely": True,
                }
            )

    return spots, True


def build_local_radar_links(location: Dict[str, Any]) -> List[Dict[str, str]]:
    city = location.get("city") or "Los Angeles"
    zip_code = location.get("zip") or ""
    lat = location.get("lat", 34.0549)
    lng = location.get("lng", -118.2426)
    q_city = quote_plus(f"{city} {location.get('state', '')}".strip())

    return [
        {
            "name_zh": "Eventbrite 本地免费带餐活动",
            "name_en": "Eventbrite Free Food Events",
            "desc_zh": "讲座/社区市集/开源聚会免费吃喝",
            "desc_en": "Local talks & mixers with free food",
            "tier": "perk",
            "url": f"https://www.eventbrite.com/d/{quote_plus(city.lower().replace(' ', '-'))}/free--events/?q=free+food",
        },
        {
            "name_zh": "Trash Nothing 邻居免费送闲置",
            "name_en": "Trash Nothing Neighbor Giveaways",
            "desc_zh": "附近居民免费送家具、衣服、日用品",
            "desc_en": "Free local furniture, clothes & goods",
            "tier": "sharing",
            "url": f"https://trashnothing.com/beta/browse?lat={lat}&lng={lng}",
        },
        {
            "name_zh": "Falling Fruit 公共果树地图",
            "name_en": "Falling Fruit Foraging Map",
            "desc_zh": "查看附近街道免费可摘果树与香草",
            "desc_en": "Public fruit trees & herbs near you",
            "tier": "sharing",
            "url": f"https://fallingfruit.org/?c=forager%2Cfreegan&z=13&y={lat}&x={lng}",
        },
        {
            "name_zh": "Findhelp (211) 全品类社会救助",
            "name_en": "Findhelp Social Aid Directory",
            "desc_zh": "查政府房租、交通券、水电及医疗援助",
            "desc_en": "Rent, transit vouchers, utility & medical aid",
            "tier": "aid",
            "url": f"https://www.findhelp.org/search_results/{zip_code or q_city}",
        },
        {
            "name_zh": "Freedge 全球社区免费冰箱地图",
            "name_en": "Freedge Community Fridge Map",
            "desc_zh": "查询附近 24 小时互助冰箱最新点位",
            "desc_en": "Live global community fridge directory",
            "tier": "sharing",
            "url": "https://freedge.org/locations/",
        },
    ]


async def search_free_resources(
    query: Optional[str] = None,
    magic_key: Optional[str] = None,
    lat: Optional[float] = None,
    lng: Optional[float] = None,
    radius_miles: float = 5.0,
) -> Dict[str, Any]:
    radius_miles = max(1.0, min(float(radius_miles), 15.0))

    if lat is not None and lng is not None:
        location = await reverse_geocode(float(lat), float(lng))
    else:
        location = await geocode_address(query or "Los Angeles", magic_key=magic_key or "")
        if not location:
            return {"ok": False, "error": "未找到该美国地址，请从输入框下拉提示中选择地址，或输入 5 位美国邮编（如 95051）。"}

    clat, clng = location["lat"], location["lng"]
    cache_key = f"v3:{round(clat, 2)}:{round(clng, 2)}:{round(radius_miles, 1)}"

    cached_ext = cache_get(cache_key)
    if cached_ext is not None:
        ext_spots = cached_ext["spots"]
        sources_status = cached_ext["sources"]
    else:
        (feedam_spots, feedam_ok), (osm_spots, osm_ok), (tree_spots, trees_ok) = await asyncio.gather(
            fetch_feedam_spots(clat, clng, radius_miles),
            fetch_overpass_spots(clat, clng, radius_miles),
            fetch_public_fruit_trees(clat, clng, radius_miles),
        )
        ext_spots = osm_spots + feedam_spots + tree_spots
        sources_status = {"feedam": feedam_ok, "osm": osm_ok, "trees": trees_ok}
        if ext_spots:
            cache_set(cache_key, {"spots": ext_spots, "sources": sources_status}, ttl_seconds=900)

    local_spots = get_community_spots_nearby(clat, clng, radius_miles)
    all_spots = local_spots + ext_spots

    # Deduplicate by close coordinate + similar title
    deduped: List[Dict[str, Any]] = []
    seen = set()
    for sp in all_spots:
        key = (round(sp["lat"], 3), round(sp["lng"], 3), sp["name"].lower()[:14])
        if key in seen:
            continue
        seen.add(key)
        deduped.append(sp)

    ci_map = get_checkin_summary([s["id"] for s in deduped])
    for sp in deduped:
        sp["live_status"] = ci_map.get(sp["id"])

    # Smart ranking: high-utility spots (Costco, Asian grocery demos, libraries, community fridges,
    # church food pantries) bubble cleanly near the top while staying distance-aware
    def rank_key(s: Dict[str, Any]) -> float:
        boost = float(s.get("priority_boost", 0))
        if s.get("source") in ("user_submitted", "community_curated"):
            boost += 1.5
        if s.get("tier") == "sharing":
            boost += 1.0
        return s["distance_miles"] - boost * 0.65

    deduped.sort(key=rank_key)

    cat_counts = {"all": len(deduped), "food": 0, "forage": 0, "clothing": 0, "housing": 0, "transit": 0, "public": 0}
    tier_counts = {"all": len(deduped), "perk": 0, "sharing": 0, "aid": 0}
    for sp in deduped:
        if sp["category"] in cat_counts:
            cat_counts[sp["category"]] += 1
        if sp["tier"] in tier_counts:
            tier_counts[sp["tier"]] += 1

    return {
        "ok": True,
        "location": location,
        "radius_miles": radius_miles,
        "sources": {**sources_status, "community_db": True},
        "counts": {"categories": cat_counts, "tiers": tier_counts},
        "spots": deduped,
        "radar_links": build_local_radar_links(location),
    }
