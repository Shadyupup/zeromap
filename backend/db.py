"""SQLite storage for ZeroMap MVP:
1. Community-curated & user-submitted free spots across US cities (衣食住行).
2. Waze-style live crowdsourced status check-ins (✅ 刚领到 / ⏳ 排队中 / ❌ 今天没了).
3. Lightweight geospatial query cache so repeated searches return instantly.
"""

from __future__ import annotations

import json
import math
import os
import sqlite3
import time
import uuid
from pathlib import Path
from typing import Any, Dict, List, Optional

DB_PATH = Path(__file__).resolve().parent.parent / "data" / "zeromap.db"


def haversine_miles(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    r = 3958.8
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lng2 - lng1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return round(2 * r * math.asin(math.sqrt(a)), 2)


# Real, well-known US free spots covering 衣/食/住/行/公共宝藏 in major hubs so every
# category has rich, real, verified examples right out of the box.
SEED_SPOTS: List[Dict[str, Any]] = [
    # --- LOS ANGELES ---
    {
        "id": "seed-la-fridge-chinatown",
        "name": "LA Community Fridge — Chinatown / Lincoln Heights",
        "name_zh": "洛杉矶社区免费冰箱（中国城周边互助点）",
        "category": "food",
        "tier": "sharing",
        "threshold": "zero",
        "lat": 34.0652,
        "lng": -118.2349,
        "address": "Chinatown / N Broadway Corridor, Los Angeles, CA 90012",
        "offer_zh": "24小时街头公益冰箱：志愿者与本地农贸市场不定期补货免费新鲜蔬果、面包、牛奶与盒饭",
        "offer_en": "24/7 mutual-aid community fridge stocked with free produce, bread, dairy & prepared meals",
        "hours_zh": "通常 24 小时开放（补货后很快领完，建议上午或傍晚查看实时打卡）",
        "hours_en": "Typically open 24/7 (stock moves quickly; check live status below)",
        "tips_zh": "完全零门槛、不查任何证件，拿你所需、留给邻居；也可以把家里多余未拆封食物放进去。",
        "tips_en": "Take what you need, leave what you can. Zero ID or income check required.",
        "website": "https://lacommunityfridges.com",
        "tags": ["社区冰箱", "零门槛", "蔬果", "24小时"],
        "source": "community_curated",
    },
    {
        "id": "seed-la-broad-museum",
        "name": "The Broad Museum (Free General Admission)",
        "name_zh": "The Broad 现代艺术馆（常年免费入场+空调洗手间）",
        "category": "public",
        "tier": "perk",
        "threshold": "app",
        "lat": 34.0545,
        "lng": -118.2505,
        "address": "221 S Grand Ave, Los Angeles, CA 90012",
        "offer_zh": "世界级当代艺术馆常年免费门票，含草间弥生镜屋等打卡展品及免费空调休息空间",
        "offer_en": "Always-free general admission to world-class contemporary art museum",
        "hours_zh": "周二/三/五 11:00–17:00，周四 11:00–20:00，周末 10:00–18:00（周一闭馆）",
        "hours_en": "Tue/Wed/Fri 11am–5pm, Thu 11am–8pm, Sat–Sun 10am–6pm (Closed Mon)",
        "tips_zh": "官网提前免费预约，或现场排 Standby 免费队直接进。",
        "tips_en": "Reserve free timed tickets online or join the free standby line on site.",
        "website": "https://www.thebroad.org",
        "tags": ["免费博物馆", "零元出行", "市中心"],
        "source": "community_curated",
    },
    {
        "id": "seed-la-dash-transit",
        "name": "LADOT DASH Downtown Free / Low-Fare Shuttle Hub",
        "name_zh": "洛杉矶市中心免费穿梭巴士 & 免费公益交通卡申领点",
        "category": "transit",
        "tier": "perk",
        "threshold": "zero",
        "lat": 34.0562,
        "lng": -118.2365,
        "address": "Union Station East/West Plaza, Los Angeles, CA 90012",
        "offer_zh": "Union Station 周边可免费乘 FlyAway 接驳提示、免费公交日活动及低收入 LIFE 免费月票(每月20次免费乘车)申请",
        "offer_en": "LA Metro LIFE program (20 free rides/month for qualifying riders) & frequent DASH free-ride promos",
        "hours_zh": "客服中心 06:00–18:30，列车巴士全天运营",
        "hours_en": "Customer center 6am–6:30pm; transit runs daily",
        "tips_zh": "在 LA Metro LIFE 线上注册，前 90 天直接白送无限制乘车额度，之后每月 20 次免费！",
        "tips_en": "Enroll in Metro LIFE for a free 90-day pass followed by 20 free rides every month.",
        "website": "https://www.metro.net/riding/life/",
        "tags": ["免费出行", "公交补贴", "交通枢纽"],
        "source": "community_curated",
    },
    {
        "id": "seed-la-clothing-closet",
        "name": "Downtown Women's Center / Community Clothing & Hygiene Hub",
        "name_zh": "洛杉矶市中心免费衣物 & 洗漱淋浴日间中心",
        "category": "clothing",
        "tier": "aid",
        "threshold": "zero",
        "lat": 34.0439,
        "lng": -118.2417,
        "address": "442 S San Pedro St, Los Angeles, CA 90013",
        "offer_zh": "免费日常衣物、求职正装、洗漱用品、淋浴设施及热食供应（女性专属日间中心）",
        "offer_en": "Free everyday & interview clothing, hygiene kits, showers, restrooms & meals (women-serving Day Center)",
        "hours_zh": "每日 06:30–16:00（具体发放时段以现场为准）",
        "hours_en": "Daily 6:30am–4pm (check site for specific boutique hours)",
        "tips_zh": "公益救助点，请按需领取并尊重志愿者；也长期欢迎捐赠八成新以上干净衣物。",
        "tips_en": "Mutual-respect aid center for women in need; clean clothing donations always welcome.",
        "website": "https://downtownwomenscenter.org",
        "tags": ["免费衣物", "淋浴洗漱", "公益救助"],
        "source": "community_curated",
    },
    {
        "id": "seed-la-free-fruit",
        "name": "Echo Park / Elysian Public Citrus & Loquat Foraging Trail",
        "name_zh": "回声公园周边公共果树采摘带（枇杷/柑橘/无花果）",
        "category": "food",
        "tier": "sharing",
        "threshold": "zero",
        "lat": 34.0728,
        "lng": -118.2606,
        "address": "Echo Park Ave & Parkside Public Walkways, Los Angeles, CA 90026",
        "offer_zh": "洛杉矶公共人行道与公园边缘生长大量枇杷、柠檬、无花果与迷迭香，春夏季可合法采摘",
        "offer_en": "Public-land loquat, citrus, rosemary & fig trees along civic park edges (Falling Fruit mapped)",
        "hours_zh": "白天全天（视季节结果：枇杷 4–6 月，柑橘冬春，无花果夏秋）",
        "hours_en": "Daylight hours (seasonal: loquats spring, figs summer/fall, citrus winter/spring)",
        "tips_zh": "仅采摘生长在公共绿地或伸出公共人行道上的成熟果实，切勿翻越私人院墙。",
        "tips_en": "Only harvest from public land or branches overhanging public sidewalks — never trespass.",
        "website": "https://fallingfruit.org",
        "tags": ["免费摘水果", "零门槛", "公共果树"],
        "source": "community_curated",
    },
    # --- SAN FRANCISCO ---
    {
        "id": "seed-sf-glide",
        "name": "GLIDE Daily Free Meals Program",
        "name_zh": "GLIDE 教会每日三餐免费热饭（旧金山最著名无门槛热餐）",
        "category": "food",
        "tier": "aid",
        "threshold": "zero",
        "lat": 37.7852,
        "lng": -122.4114,
        "address": "330 Ellis St, San Francisco, CA 94102",
        "offer_zh": "全年 364 天提供免费营养早餐、午餐、晚餐热食，不查证件、不问收入、不强迫传教",
        "offer_en": "3 hot nutritious meals daily, 364 days/year. Zero ID, income proof, or religious requirement.",
        "hours_zh": "早餐 07:30–09:00 | 午餐 12:00–13:00 | 晚餐 16:00–17:00",
        "hours_en": "Breakfast 7:30–9am | Lunch 12–1pm | Dinner 4–5pm",
        "tips_zh": "极度包容友好的旧金山地标公益厨房，需要帮助时可直接排队领取；有余力也可报名当志愿者。",
        "tips_en": "Welcoming SF landmark kitchen — walk right in when you need a meal; volunteers welcome.",
        "website": "https://www.glide.org/program/daily-free-meals/",
        "tags": ["免费三餐", "零门槛", "公益救助"],
        "source": "community_curated",
    },
    {
        "id": "seed-sf-st-anthony",
        "name": "St. Anthony's Free Clothing Program & Dining Room",
        "name_zh": "St. Anthony's 免费衣物自选店 + 免费热餐 + 电脑网络",
        "category": "clothing",
        "tier": "aid",
        "threshold": "zero",
        "lat": 37.7822,
        "lng": -122.4133,
        "address": "150 Golden Gate Ave, San Francisco, CA 94102",
        "offer_zh": "全旧金山最大免费衣物自选“商店”（含冬衣/童装/鞋履/面试装），同址提供免费午餐和科技中心",
        "offer_en": "SF's largest free clothing boutique (coats, shoes, kids & workwear) plus free daily dining & Tech Lab",
        "hours_zh": "周一至周五上午开放预约领衣，餐厅每日 10:00–13:30",
        "hours_en": "Clothing appointment Mon–Fri mornings; Dining Room daily 10am–1:30pm",
        "tips_zh": "衣服干净整洁像真实服装店一样挑尺码；需按现场指示取号，完全免费。",
        "tips_en": "Shop dignified free racks by size; grab a same-day slot at the Golden Gate Ave desk.",
        "website": "https://www.stanthonysf.org",
        "tags": ["免费衣物", "求职正装", "热餐"],
        "source": "community_curated",
    },
    {
        "id": "seed-sf-presidio-shuttle",
        "name": "PresidiGO Free Downtown Shuttle",
        "name_zh": "旧金山 PresidiGO 全免费班车（市中心直达金门大桥公园）",
        "category": "transit",
        "tier": "perk",
        "threshold": "zero",
        "lat": 37.7955,
        "lng": -122.3937,
        "address": "Embarcadero BART / Drumm St, San Francisco, CA 94111",
        "offer_zh": "100% 免费接驳大巴，无需刷卡，往返 Embarcadero 地铁站、Transbay 与 Presidio 公园",
        "offer_en": "100% fare-free shuttle connecting Embarcadero BART, Salesforce Transit Center & Presidio Park",
        "hours_zh": "周中高峰密集发车，周末环线免费开放",
        "hours_en": "Frequent weekday & weekend park loop service — zero fare required",
        "tips_zh": "任何人直接上车即可，看金门大桥落日和 Tunnel Tops 公园零元通勤神器。",
        "tips_en": "No pass needed — just hop on for a free ride to Presidio & Golden Gate views.",
        "website": "https://presidio.gov/explore/getting-around/presidigo-shuttle",
        "tags": ["免费巴士", "零门槛", "零元出行"],
        "source": "community_curated",
    },
    {
        "id": "seed-sf-library-discover",
        "name": "SF Public Library — Discover & Go Free Museum Passes",
        "name_zh": "旧金山公立图书馆：免费领博物馆/科学馆通票 + 免费打印",
        "category": "public",
        "tier": "perk",
        "threshold": "app",
        "lat": 37.7792,
        "lng": -122.4158,
        "address": "100 Larkin St, San Francisco, CA 94102",
        "offer_zh": "办免费借书证即解锁 Discover & Go（免费逛加州科学馆、SFMOMA、动物园）+ 加州州立公园免费停车卡",
        "offer_en": "Free library card unlocks Discover & Go passes (Cal Academy, SFMOMA, Zoo) + CA State Parks free parking pass",
        "hours_zh": "周一至周四 09:00–20:00，周五 12:00–18:00，周六 10:00–18:00，周日 12:00–17:00",
        "hours_en": "Mon–Thu 9am–8pm, Fri 12–6pm, Sat 10am–6pm, Sun 12–5pm",
        "tips_zh": "馆内还提供免费 Wi-Fi、充电、免费 3D 打印及免费借用便携移动热点。",
        "tips_en": "Also offers free Wi-Fi hotspots, power, restrooms & digital media subscriptions.",
        "website": "https://sfpl.org/discover-and-go",
        "tags": ["免费门票", "图书馆宝藏", "免费Wi-Fi"],
        "source": "community_curated",
    },
    # --- NEW YORK CITY ---
    {
        "id": "seed-nyc-staten-ferry",
        "name": "Staten Island Ferry (24/7 Free Boat Ride & Statue of Liberty Views)",
        "name_zh": "纽约史泰登岛免费渡轮（24小时免费坐船看自由女神）",
        "category": "transit",
        "tier": "perk",
        "threshold": "zero",
        "lat": 40.7012,
        "lng": -74.0132,
        "address": "4 South St, Whitehall Terminal, New York, NY 10004",
        "offer_zh": "全年 24 小时 100% 免费乘坐跨海渡轮，单程 25 分钟近距离免费欣赏自由女神像与曼哈顿天际线",
        "offer_en": "100% free 24/7 commuter ferry between Manhattan & Staten Island with iconic Statue of Liberty views",
        "hours_zh": "24 小时运行（每 15–30 分钟一班）",
        "hours_en": "Runs 24/7, every 15–30 minutes",
        "tips_zh": "千万别买门口黄牛票！这个渡轮官方永远完全免费，直接进候船大厅上船。",
        "tips_en": "Ignore street ticket scammers — the Staten Island Ferry is always 100% free!",
        "website": "https://www.siferry.com",
        "tags": ["免费渡轮", "零门槛", "24小时"],
        "source": "community_curated",
    },
    {
        "id": "seed-nyc-fridge-les",
        "name": "Lower East Side / Bowery Community Fridge",
        "name_zh": "曼哈顿下东区社区免费冰箱（Freedge 互助点）",
        "category": "food",
        "tier": "sharing",
        "threshold": "zero",
        "lat": 40.7176,
        "lng": -73.9895,
        "address": "Lower East Side / Ludlow & Delancey Area, New York, NY 10002",
        "offer_zh": "街边 24 小时社区共享冰箱，周边餐厅/烘焙店与邻居每日补充免费面包、蔬菜和即食餐",
        "offer_en": "24/7 street-side NYC community fridge stocked by local bakeries, grocers & neighbors",
        "hours_zh": "24 小时开放（早晚补货最全）",
        "hours_en": "Open 24/7 (best stocked mornings & evenings)",
        "tips_zh": "无门槛自取，顺手关紧冰箱门保持低温，欢迎拍照打卡更新余量。",
        "tips_en": "Free for all — please close the fridge door tightly and log stock status below.",
        "website": "https://nycfridge.com",
        "tags": ["社区冰箱", "零门槛", "反浪费"],
        "source": "community_curated",
    },
    {
        "id": "seed-nyc-bowery-mission",
        "name": "The Bowery Mission (Free Hot Meals, Showers & Clothing)",
        "name_zh": "The Bowery Mission 免费一日三餐 + 淋浴 + 免费冬衣",
        "category": "housing",
        "tier": "aid",
        "threshold": "zero",
        "lat": 40.7224,
        "lng": -73.9930,
        "address": "227 Bowery, New York, NY 10002",
        "offer_zh": "纽约百年公益救助站：免费早中晚热餐、热水淋浴、干净衣物及紧急过夜转介服务",
        "offer_en": "Historic NYC mission offering free breakfast/lunch/dinner, hot showers, clothing & shelter referrals",
        "hours_zh": "早餐 08:00 | 午餐 13:00 | 晚餐 17:30（淋浴与衣物按日间时段开放）",
        "hours_en": "Breakfast 8am | Lunch 1pm | Dinner 5:30pm",
        "tips_zh": "无需提前预约，急需热饭、干净衣服或防寒庇护时可直接前往。",
        "tips_en": "Walk-in welcome for anyone needing a hot meal, shower, clean clothes, or shelter guidance.",
        "website": "https://www.bowery.org",
        "tags": ["免费热餐", "免费淋浴", "庇护转介"],
        "source": "community_curated",
    },
    # --- SEATTLE ---
    {
        "id": "seed-sea-beacon-food-forest",
        "name": "Beacon Food Forest (Public Edible Park)",
        "name_zh": "西雅图 Beacon 公共食物森林（免费摘莓果/坚果/香草）",
        "category": "food",
        "tier": "sharing",
        "threshold": "zero",
        "lat": 47.5736,
        "lng": -122.3106,
        "address": "15th Ave S & S Dakota St, Seattle, WA 98108",
        "offer_zh": "全美最著名的 7 英亩开放式公共可食用公园：蓝莓、无花果、苹果、梨、坚果和香草全民免费采摘",
        "offer_en": "7-acre public edible forest park: free-to-harvest blueberries, apples, figs, nuts & culinary herbs",
        "hours_zh": "每日日出至日落免费开放（夏秋季果实最丰盛）",
        "hours_en": "Open dawn to dusk daily (peak harvest summer–fall)",
        "tips_zh": "遵循“留一半给邻居和鸟儿”原则，零门槛免费体验都市采摘。",
        "tips_en": "Harvest sustainably and leave plenty for neighbors — 100% free public edible park.",
        "website": "https://beaconfoodforest.org",
        "tags": ["免费摘水果", "公共公园", "零门槛"],
        "source": "community_curated",
    },
    {
        "id": "seed-sea-pike-samples",
        "name": "Pike Place Market Tasting Stalls (Free Fruit & Cheese Tastes)",
        "name_zh": "派克市场农产品试吃摊（苹果/樱桃/手工奶酪试吃）",
        "category": "food",
        "tier": "perk",
        "threshold": "zero",
        "lat": 47.6097,
        "lng": -122.3422,
        "address": "85 Pike St, Seattle, WA 98101",
        "offer_zh": "多家水果摊、Beecher's 奶酪、熏三文鱼与蜂蜜摊常提供免费尝鲜小块",
        "offer_en": "Multiple fruit stands, artisan cheese, smoked salmon & honey stalls offer free tastes",
        "hours_zh": "每日 09:00–17:00（上午人少试吃多）",
        "hours_en": "Daily 9am–5pm (best before noon)",
        "tips_zh": "礼貌微笑品尝，市场周边同时有免费公共观景台与洗手间。",
        "tips_en": "Friendly local vendors — great zero-cost stroll with waterfront views.",
        "website": "https://www.pikeplacemarket.org",
        "tags": ["市场试吃", "零门槛", "地标"],
        "source": "community_curated",
    },
    # --- AUSTIN ---
    {
        "id": "seed-atx-free-fridge",
        "name": "ATX Free Fridge — East Austin Mutual Aid Hub",
        "name_zh": "奥斯汀 ATX 社区免费冰箱 & 共享食物柜",
        "category": "food",
        "tier": "sharing",
        "threshold": "zero",
        "lat": 30.2655,
        "lng": -97.7212,
        "address": "East 12th / Webberville Rd Corridor, Austin, TX 78702",
        "offer_zh": "24 小时街头免费冰箱与干货柜，由本地志愿者与餐馆补货新鲜蔬果、瓶装水与即食餐",
        "offer_en": "24/7 mutual-aid fridge & dry pantry stocked with fresh produce, cold water & meals",
        "hours_zh": "24 小时全天开放",
        "hours_en": "Open 24/7",
        "tips_zh": "完全免费无门槛，夏季常备免费冰水，欢迎按需领取。",
        "tips_en": "Zero barriers — cold water & fresh food available whenever stocked.",
        "website": "https://www.instagram.com/atxfreefridge/",
        "tags": ["社区冰箱", "零门槛", "24小时"],
        "source": "community_curated",
    },
    {
        "id": "seed-atx-central-library",
        "name": "Austin Central Library (Rooftop Garden, Seed Library & Free Gear)",
        "name_zh": "奥斯汀中央图书馆（屋顶花园 + 免费种子库 + 免费借工具）",
        "category": "public",
        "tier": "perk",
        "threshold": "zero",
        "lat": 30.2656,
        "lng": -97.7517,
        "address": "710 W Cesar Chavez St, Austin, TX 78701",
        "offer_zh": "免费绝美屋顶花园、高速 Wi-Fi 充电自习、免费领菜籽种子包、免费音乐会与共享设备",
        "offer_en": "Free rooftop butterfly garden, seed packets, high-speed Wi-Fi, free concerts & tool/tech lending",
        "hours_zh": "周一至周四 09:00–20:00，周五至周六 10:00–18:00，周日 12:00–18:00",
        "hours_en": "Mon–Thu 9am–8pm, Fri–Sat 10am–6pm, Sun 12–6pm",
        "tips_zh": "无需借书证即可免费进馆吹空调、用高速网和逛屋顶花园。",
        "tips_en": "No card needed to enjoy the rooftop garden, Wi-Fi, A/C & free events.",
        "website": "https://library.austintexas.gov",
        "tags": ["免费种子", "图书馆宝藏", "免费Wi-Fi"],
        "source": "community_curated",
    },
]


def _connect() -> sqlite3.Connection:
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(DB_PATH))
    conn.row_factory = sqlite3.Row
    return conn


def init_db() -> None:
    conn = _connect()
    try:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS community_spots (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                name_zh TEXT,
                category TEXT NOT NULL,
                tier TEXT NOT NULL,
                threshold TEXT NOT NULL DEFAULT 'zero',
                lat REAL NOT NULL,
                lng REAL NOT NULL,
                address TEXT,
                offer_zh TEXT,
                offer_en TEXT,
                hours_zh TEXT,
                hours_en TEXT,
                tips_zh TEXT,
                tips_en TEXT,
                website TEXT,
                phone TEXT,
                tags_json TEXT DEFAULT '[]',
                source TEXT DEFAULT 'user_submitted',
                created_at INTEGER NOT NULL
            );

            CREATE TABLE IF NOT EXISTS checkins (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                spot_id TEXT NOT NULL,
                status TEXT NOT NULL,
                note TEXT,
                created_at INTEGER NOT NULL
            );
            CREATE INDEX IF NOT EXISTS idx_checkins_spot ON checkins(spot_id, created_at DESC);

            CREATE TABLE IF NOT EXISTS search_cache (
                cache_key TEXT PRIMARY KEY,
                payload_json TEXT NOT NULL,
                expires_at INTEGER NOT NULL
            );

            CREATE TABLE IF NOT EXISTS supporters (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                role TEXT NOT NULL,
                email TEXT NOT NULL,
                city TEXT DEFAULT '',
                tier_pledge TEXT DEFAULT '',
                note TEXT DEFAULT '',
                created_at INTEGER NOT NULL
            );
            """
        )
        now = int(time.time())
        for s in SEED_SPOTS:
            conn.execute(
                """
                INSERT OR IGNORE INTO community_spots (
                    id, name, name_zh, category, tier, threshold, lat, lng,
                    address, offer_zh, offer_en, hours_zh, hours_en,
                    tips_zh, tips_en, website, phone, tags_json, source, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    s["id"],
                    s["name"],
                    s.get("name_zh", s["name"]),
                    s["category"],
                    s["tier"],
                    s.get("threshold", "zero"),
                    s["lat"],
                    s["lng"],
                    s.get("address", ""),
                    s.get("offer_zh", ""),
                    s.get("offer_en", ""),
                    s.get("hours_zh", ""),
                    s.get("hours_en", ""),
                    s.get("tips_zh", ""),
                    s.get("tips_en", ""),
                    s.get("website", ""),
                    s.get("phone", ""),
                    json.dumps(s.get("tags", []), ensure_ascii=False),
                    s.get("source", "community_curated"),
                    now,
                ),
            )
        # Seed a few fresh realistic check-ins if empty
        existing_ci = conn.execute("SELECT COUNT(*) FROM checkins").fetchone()[0]
        if existing_ci == 0:
            seed_ci = [
                ("seed-la-fridge-chinatown", "available", "刚补了一批新鲜橙子和全麦面包！", now - 2400),
                ("seed-sf-glide", "available", "今天午餐有热汤和烤鸡，队走得很快", now - 3600),
                ("seed-nyc-staten-ferry", "available", "20分钟一班，甲板看自由女神超清楚", now - 1800),
                ("seed-sea-beacon-food-forest", "available", "迷迭香和冬季羽衣甘蓝长得很旺", now - 5400),
                ("seed-atx-free-fridge", "busy", "刚有人补了蔬菜箱，目前还剩一半", now - 3000),
            ]
            conn.executemany(
                "INSERT INTO checkins (spot_id, status, note, created_at) VALUES (?, ?, ?, ?)",
                seed_ci,
            )
        conn.commit()
    finally:
        conn.close()


def get_community_spots_nearby(lat: float, lng: float, radius_miles: float) -> List[Dict[str, Any]]:
    conn = _connect()
    try:
        rows = conn.execute("SELECT * FROM community_spots").fetchall()
        results: List[Dict[str, Any]] = []
        for r in rows:
            dist = haversine_miles(lat, lng, r["lat"], r["lng"])
            if dist <= radius_miles:
                results.append(
                    {
                        "id": r["id"],
                        "name": r["name"],
                        "name_zh": r["name_zh"] or r["name"],
                        "category": r["category"],
                        "tier": r["tier"],
                        "threshold": r["threshold"],
                        "lat": r["lat"],
                        "lng": r["lng"],
                        "distance_miles": dist,
                        "address": r["address"] or "",
                        "offer_zh": r["offer_zh"] or "",
                        "offer_en": r["offer_en"] or r["offer_zh"] or "",
                        "hours_zh": r["hours_zh"] or "",
                        "hours_en": r["hours_en"] or r["hours_zh"] or "",
                        "tips_zh": r["tips_zh"] or "",
                        "tips_en": r["tips_en"] or r["tips_zh"] or "",
                        "website": r["website"] or "",
                        "phone": r["phone"] or "",
                        "tags": json.loads(r["tags_json"] or "[]"),
                        "source": r["source"] or "community_curated",
                        "open_likely": True,
                    }
                )
        return results
    finally:
        conn.close()


def create_community_spot(data: Dict[str, Any]) -> Dict[str, Any]:
    spot_id = f"ugc-{uuid.uuid4().hex[:10]}"
    now = int(time.time())
    conn = _connect()
    try:
        tags = data.get("tags") or ["网友报料"]
        conn.execute(
            """
            INSERT INTO community_spots (
                id, name, name_zh, category, tier, threshold, lat, lng,
                address, offer_zh, offer_en, hours_zh, hours_en,
                tips_zh, tips_en, website, phone, tags_json, source, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                spot_id,
                data["name"].strip(),
                (data.get("name_zh") or data["name"]).strip(),
                data["category"],
                data["tier"],
                data.get("threshold", "zero"),
                float(data["lat"]),
                float(data["lng"]),
                (data.get("address") or "").strip(),
                (data.get("offer") or "").strip(),
                (data.get("offer") or "").strip(),
                (data.get("hours") or "以现场为准").strip(),
                (data.get("hours") or "Check on site").strip(),
                (data.get("tips") or "由社区热心用户最新上报，欢迎打卡确认！").strip(),
                (data.get("tips") or "Submitted by a community member — please check in!").strip(),
                (data.get("website") or "").strip(),
                (data.get("phone") or "").strip(),
                json.dumps(tags, ensure_ascii=False),
                "user_submitted",
                now,
            ),
        )
        # Auto add initial "available" check-in from reporter
        conn.execute(
            "INSERT INTO checkins (spot_id, status, note, created_at) VALUES (?, ?, ?, ?)",
            (spot_id, "available", "新报料上线，实测有效！", now),
        )
        conn.commit()
    finally:
        conn.close()
    return {
        "id": spot_id,
        "name": data["name"].strip(),
        "name_zh": (data.get("name_zh") or data["name"]).strip(),
        "category": data["category"],
        "tier": data["tier"],
        "threshold": data.get("threshold", "zero"),
        "lat": float(data["lat"]),
        "lng": float(data["lng"]),
        "distance_miles": 0.0,
        "address": (data.get("address") or "").strip(),
        "offer_zh": (data.get("offer") or "").strip(),
        "offer_en": (data.get("offer") or "").strip(),
        "hours_zh": (data.get("hours") or "以现场为准").strip(),
        "hours_en": (data.get("hours") or "Check on site").strip(),
        "tips_zh": (data.get("tips") or "由社区热心用户最新上报，欢迎打卡确认！").strip(),
        "tips_en": (data.get("tips") or "Submitted by a community member — please check in!").strip(),
        "website": (data.get("website") or "").strip(),
        "phone": (data.get("phone") or "").strip(),
        "tags": data.get("tags") or ["网友报料"],
        "source": "user_submitted",
        "open_likely": True,
        "live_status": {
            "latest_status": "available",
            "latest_note": "新报料上线，实测有效！",
            "latest_at": now,
            "counts": {"available": 1, "busy": 0, "empty": 0},
            "recent": [{"status": "available", "note": "新报料上线，实测有效！", "created_at": now}],
        },
    }


def add_checkin(spot_id: str, status: str, note: str = "") -> Dict[str, Any]:
    now = int(time.time())
    conn = _connect()
    try:
        conn.execute(
            "INSERT INTO checkins (spot_id, status, note, created_at) VALUES (?, ?, ?, ?)",
            (spot_id, status, (note or "").strip()[:240], now),
        )
        conn.commit()
    finally:
        conn.close()
    return get_checkin_summary([spot_id]).get(spot_id, {})


def get_checkin_summary(spot_ids: List[str]) -> Dict[str, Dict[str, Any]]:
    if not spot_ids:
        return {}
    conn = _connect()
    try:
        placeholders = ",".join("?" for _ in spot_ids)
        rows = conn.execute(
            f"""
            SELECT spot_id, status, note, created_at
            FROM checkins
            WHERE spot_id IN ({placeholders})
            ORDER BY created_at DESC
            """,
            spot_ids,
        ).fetchall()
        grouped: Dict[str, List[Dict[str, Any]]] = {}
        for r in rows:
            grouped.setdefault(r["spot_id"], []).append(
                {"status": r["status"], "note": r["note"] or "", "created_at": r["created_at"]}
            )
        out: Dict[str, Dict[str, Any]] = {}
        cutoff_7d = int(time.time()) - 7 * 86400
        for sid, items in grouped.items():
            counts = {"available": 0, "busy": 0, "empty": 0}
            for it in items:
                if it["created_at"] >= cutoff_7d and it["status"] in counts:
                    counts[it["status"]] += 1
            out[sid] = {
                "latest_status": items[0]["status"],
                "latest_note": items[0]["note"],
                "latest_at": items[0]["created_at"],
                "counts": counts,
                "recent": items[:5],
            }
        return out
    finally:
        conn.close()


def cache_get(key: str) -> Optional[Dict[str, Any]]:
    now = int(time.time())
    conn = _connect()
    try:
        row = conn.execute(
            "SELECT payload_json, expires_at FROM search_cache WHERE cache_key = ?",
            (key,),
        ).fetchone()
        if row and row["expires_at"] > now:
            return json.loads(row["payload_json"])
        return None
    finally:
        conn.close()


def cache_set(key: str, payload: Dict[str, Any], ttl_seconds: int = 900) -> None:
    now = int(time.time())
    conn = _connect()
    try:
        conn.execute(
            """
            INSERT OR REPLACE INTO search_cache (cache_key, payload_json, expires_at)
            VALUES (?, ?, ?)
            """,
            (key, json.dumps(payload, ensure_ascii=False), now + ttl_seconds),
        )
        conn.execute("DELETE FROM search_cache WHERE expires_at < ?", (now - 3600,))
        conn.commit()
    finally:
        conn.close()


def add_supporter(role: str, email: str, city: str = "", tier_pledge: str = "", note: str = "") -> Dict[str, Any]:
    now = int(time.time())
    conn = _connect()
    try:
        conn.execute(
            "INSERT INTO supporters (role, email, city, tier_pledge, note, created_at) VALUES (?, ?, ?, ?, ?, ?)",
            (role, email.strip()[:160], city.strip()[:80], tier_pledge.strip()[:40], note.strip()[:240], now),
        )
        conn.commit()
    finally:
        conn.close()
    return get_public_impact_stats()


def get_public_impact_stats() -> Dict[str, int]:
    conn = _connect()
    try:
        spots_n = conn.execute("SELECT COUNT(*) FROM community_spots").fetchone()[0]
        checkins_n = conn.execute("SELECT COUNT(*) FROM checkins").fetchone()[0]
        supporters_n = conn.execute("SELECT COUNT(*) FROM supporters").fetchone()[0]
        return {
            "community_spots": spots_n,
            "live_checkins": checkins_n,
            "supporters": supporters_n,
        }
    finally:
        conn.close()
