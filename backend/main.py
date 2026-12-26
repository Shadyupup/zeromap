"""FastAPI application for ZeroMap (零元地图) responsive Web Map MVP."""

from __future__ import annotations

from pathlib import Path
from typing import List, Optional
from xml.sax.saxutils import escape

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, Response
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from .data_sources import geocode_address, search_free_resources, suggest_addresses
from .db import add_checkin, add_supporter, create_community_spot, get_public_impact_stats, init_db

FRONTEND_DIR = Path(__file__).resolve().parent.parent / "frontend"

app = FastAPI(title="ZeroMap MVP — US Free Resource Map", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def _startup() -> None:
    init_db()


class SpotCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    name_zh: Optional[str] = Field(None, max_length=120)
    category: str = Field(..., pattern="^(food|forage|clothing|housing|transit|public)$")
    tier: str = Field(..., pattern="^(perk|sharing|aid)$")
    threshold: str = Field("zero", pattern="^(zero|app|membership|residency)$")
    lat: Optional[float] = None
    lng: Optional[float] = None
    address: Optional[str] = Field("", max_length=200)
    offer: str = Field(..., min_length=2, max_length=400)
    hours: Optional[str] = Field("", max_length=160)
    tips: Optional[str] = Field("", max_length=300)
    website: Optional[str] = Field("", max_length=240)
    tags: Optional[List[str]] = None


class CheckinCreate(BaseModel):
    status: str = Field(..., pattern="^(available|busy|empty)$")
    note: Optional[str] = Field("", max_length=240)


class SupporterCreate(BaseModel):
    role: str = Field(..., pattern="^(donor|app_waitlist|volunteer)$")
    email: str = Field(..., min_length=4, max_length=160)
    city: Optional[str] = Field("", max_length=80)
    tier_pledge: Optional[str] = Field("", max_length=40)
    note: Optional[str] = Field("", max_length=240)


@app.get("/api/health")
async def health():
    return {"ok": True, "service": "zeromap-mvp"}


@app.get("/api/suggest")
async def api_suggest(q: str = Query("", min_length=1, max_length=120)):
    items = await suggest_addresses(q)
    return {"ok": True, "suggestions": items}


@app.get("/api/search")
async def api_search(
    q: Optional[str] = Query(None, description="US address, city, or 5-digit ZIP"),
    magic_key: Optional[str] = Query(None),
    lat: Optional[float] = Query(None),
    lng: Optional[float] = Query(None),
    radius_miles: float = Query(5.0, ge=1.0, le=15.0),
):
    res = await search_free_resources(query=q, magic_key=magic_key, lat=lat, lng=lng, radius_miles=radius_miles)
    if not res.get("ok"):
        raise HTTPException(status_code=404, detail=res.get("error", "Location not found"))
    return res


@app.post("/api/spots")
async def api_create_spot(payload: SpotCreate):
    lat, lng = payload.lat, payload.lng
    address = payload.address or ""
    if (lat is None or lng is None) and address:
        geo = await geocode_address(address)
        if geo:
            lat, lng = geo["lat"], geo["lng"]
    if lat is None or lng is None:
        raise HTTPException(status_code=400, detail="请点击地图选点或填写有效的美国地址")

    data = payload.dict()
    data["lat"] = lat
    data["lng"] = lng
    spot = create_community_spot(data)
    return {"ok": True, "spot": spot}


@app.post("/api/spots/{spot_id}/checkin")
async def api_checkin(spot_id: str, payload: CheckinCreate):
    summary = add_checkin(spot_id, payload.status, payload.note or "")
    return {"ok": True, "spot_id": spot_id, "live_status": summary}


@app.get("/api/impact")
async def api_impact():
    return {"ok": True, "stats": get_public_impact_stats()}


@app.post("/api/supporters")
async def api_create_supporter(payload: SupporterCreate):
    stats = add_supporter(
        role=payload.role,
        email=payload.email,
        city=payload.city or "",
        tier_pledge=payload.tier_pledge or "",
        note=payload.note or "",
    )
    return {"ok": True, "stats": stats}


@app.get("/api/export.kml")
async def api_export_kml(
    q: Optional[str] = Query(None),
    lat: Optional[float] = Query(None),
    lng: Optional[float] = Query(None),
    radius_miles: float = Query(5.0, ge=1.0, le=15.0),
):
    """Export nearby free spots as a Google My Maps compatible KML layer."""
    res = await search_free_resources(query=q, lat=lat, lng=lng, radius_miles=radius_miles)
    if not res.get("ok"):
        raise HTTPException(status_code=404, detail=res.get("error", "Location not found"))

    loc_label = escape(res["location"].get("label", "ZeroMap"))
    tier_styles = {
        "perk": ("tier-perk", "ff81b910"),
        "sharing": ("tier-sharing", "ff0677d9"),
        "aid": ("tier-aid", "ffeb6325"),
    }
    style_xml = "".join(
        f'<Style id="{sid}"><IconStyle><color>{abgr}</color><scale>1.1</scale></IconStyle></Style>'
        for sid, abgr in tier_styles.values()
    )
    placemarks = []
    for sp in res["spots"]:
        sid = tier_styles.get(sp["tier"], ("tier-perk", "ff81b910"))[0]
        name = escape(sp.get("name_zh") or sp.get("name") or "Free Spot")
        desc = escape(
            f"{sp.get('offer_zh', '')}\n"
            f"时间: {sp.get('hours_zh', '')}\n"
            f"攻略: {sp.get('tips_zh', '')}\n"
            f"地址: {sp.get('address', '')}"
        )
        placemarks.append(
            f"<Placemark><name>{name}</name><styleUrl>#{sid}</styleUrl>"
            f"<description>{desc}</description>"
            f"<Point><coordinates>{sp['lng']},{sp['lat']},0</coordinates></Point></Placemark>"
        )

    kml = (
        '<?xml version="1.0" encoding="UTF-8"?>'
        '<kml xmlns="http://www.opengis.net/kml/2.2"><Document>'
        f"<name>ZeroMap 零元地图 — {loc_label}</name>"
        f"{style_xml}{''.join(placemarks)}</Document></kml>"
    )
    return Response(
        content=kml,
        media_type="application/vnd.google-earth.kml+xml",
        headers={"Content-Disposition": 'attachment; filename="zeromap-google-maps-layer.kml"'},
    )


app.mount("/static", StaticFiles(directory=str(FRONTEND_DIR)), name="static")


@app.get("/manifest.webmanifest")
async def webmanifest():
    return FileResponse(str(FRONTEND_DIR / "manifest.webmanifest"), media_type="application/manifest+json")


@app.get("/sw.js")
async def service_worker():
    return FileResponse(str(FRONTEND_DIR / "sw.js"), media_type="application/javascript")


@app.get("/")
async def index():
    return FileResponse(str(FRONTEND_DIR / "index.html"))
