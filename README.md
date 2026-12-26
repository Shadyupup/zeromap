# $0 ZeroMap 零元地图 — Open-Source US Free Resource & Public Survival Map

> **Enter any US address to discover free food, public fruit trees, clothing, shelter, transit, library perks, and 2026 safety-net benefit eligibility — 100% free, open-source, and privacy-respecting.**
>
> 输入任意美国地址或邮编，一键发现身边的免费试吃、市政公共果树、公开教堂发菜、免费衣物、庇护所、公立图书馆通票与 2026 美国大头生存补贴资格。

**🌐 Live Public Web App (Zero-Server GitHub Pages):** https://shadyupup.github.io/zeromap/

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/Shadyupup/zeromap)

---

## ✨ Key Features / 核心功能

- **Nationwide Real-Time Free Map（全美 50 州任意地址实时可查）**
  - Google Maps-style address autocomplete + typo tolerance + **"Search this map area"** on pan/zoom.
- **6 Real-Life Categories（衣 / 食 / 摘水果 / 住 / 行 / 公共宝藏）**
  - 🍔 **Food / 食**：Costco / Sam's Club / 99 Ranch / H Mart / Mitsuwa / Trader Joe's / Whole Foods sampling, Safeway & Sprouts app freebies, public church food pantries & hot soup kitchens (strictly filtering out closed `residents only` apartment/school sites).
  - 🍊 **Public Fruit Trees / 摘水果**：Direct legal integration with **Official Municipal Open Data Street Tree APIs** (City of Cupertino, City of San Jose DOT, San Francisco DataSF, NYC Open Data) + nationwide OpenStreetMap edible fruit trees, botanically filtered to exclude ornamental inedible species.
  - 👕 **Clothing / 衣**：Nonprofit clothing closets, charity voucher centers & free birthday beauty gifts.
  - 🏠 **Shelter / 住**：Emergency shelters, day centers & free dispersed campsites.
  - 🚌 **Transit / 行**：Free local shuttles/ferries, transit pass programs & 24/7 public bike repair stations.
  - 📚 **Civic Perks / 公共宝藏**：Public libraries (free museum & state park passes, Wi-Fi, tool lending), Little Free Libraries & free drinking water.
- **3 Clear Ethical Tiers（三层清晰伦理分层）**
  - 🟢 **Perks & Public Amenities**（全民可用羊毛与公共设施）
  - 🟡 **Community Sharing & Anti-Waste**（公共果树、社区冰箱、共享书柜）
  - 🔵 **Mutual Aid / Emergency Help**（公益救助通道，明确标注领取门槛与按需领取提示）
- **Waze-Style Live Check-ins & Crowdsourced Submissions**
  - Prevent wasted trips with real-time `✅ Verified Available` / `⏳ Long Line` / `❌ Out Today` check-ins and one-click map pin reporting.
- **Google Maps Integration + Companion Chrome Extension**
  - One-click **Export KML Layer** (`/api/export.kml`) for Google My Maps.
  - **Multi-Stop Freebie Route Planner** launching directly into Google Maps navigation.
  - Included **Manifest V3 Chrome Extension** (`chrome_extension/`) that overlays a live ZeroMap Side Panel directly onto `https://www.google.com/maps`.
- **🛡️ 2026 US Safety-Net Benefits Calculator（30 秒大头生存补贴自测）**
  - Client-side privacy-first eligibility checker based on official **2026 HHS FPL**, **Medi-Cal / Medicaid**, **CalFresh / SNAP**, **2026–2027 PG&E CARE**, **2026 HUD Affordable Housing AMI**, and **Lifeline**.
- **📱 Installable PWA**
  - Includes `manifest.webmanifest` + `sw.js` so users can install ZeroMap directly to iPhone/Android home screens.

---

## 📡 Open Data Sources / 实时开源数据源

- [Feed America Open Directory API](https://feedam.org) (275,000+ verified US food pantries, soup kitchens & community aid sites)
- [OpenStreetMap](https://www.openstreetmap.org) & Overpass API
- Official Municipal Open Data Tree Inventories: City of Cupertino GIS, City of San Jose DOT, San Francisco DataSF, NYC Open Data
- ArcGIS World Geocoding Service & Zippopotam.us

---

## 🚀 Quick Start / 本地运行

```bash
git clone https://github.com/Shadyupup/zeromap.git
cd zeromap
pip install -r requirements.txt
uvicorn backend.main:app --host 127.0.0.1 --port 8787
```

Open `http://127.0.0.1:8787` in your browser.

---

## 🧩 Load Companion Google Maps Chrome Extension

1. Open `chrome://extensions/` in Chrome and enable **Developer mode**.
2. Click **Load unpacked** and select the `chrome_extension/` directory.
3. Visit `https://www.google.com/maps` and click the floating **`$0 查此处免费点位`** pill in the top-right corner to open the live ZeroMap Side Panel synced with your Google Maps viewport.

*(When deploying publicly, update `http://127.0.0.1:8787` in `chrome_extension/manifest.json` and `chrome_extension/sidepanel.html` to your HTTPS deployment URL.)*

---

## ❤️ Nonprofit Open-Source Mission

ZeroMap is built as open civic infrastructure — the web map will always remain **100% free and open-source** under the MIT License. See [`NONPROFIT_PLAYBOOK.md`](./NONPROFIT_PLAYBOOK.md) for the sustainability roadmap (community micro-supporters, optional \$2.99 supporter mobile app, fiscal sponsorship, and civic grants).
