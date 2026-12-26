/* ZeroMap (零元地图) Responsive Web Map MVP — Route 3 Nonprofit & PWA Edition */

// Configure your live Open Collective / Ko-fi / Stripe donation URL here once created:
const SUPPORT_CONFIG = {
  donateUrl: "", // e.g. "https://opencollective.com/zeromap/donate"
};

const I18N = {
  zh: {
    subtitle: "零元地图",
    tagline: "输入美国地址，秒查身边免费衣食住行",
    searchPlaceholder: "输入任意美国门牌地址、邮编或城市（自动联想）",
    useLocation: "使用当前定位",
    searchBtn: "搜免费",
    searchThisArea: "搜索当前地图区域",
    benefitsNav: "补贴自测",
    supportNav: "支持开源",
    exportKml: "导出 Google Maps",
    exportKmlTitle: "导出 KML 图层导入 Google My Maps",
    backToMap: "收起看地图 ↓",
    submitSpot: "报料点位",
    catAll: "全部",
    catFood: "食",
    catForage: "摘水果",
    catClothing: "衣",
    catHousing: "住",
    catTransit: "行",
    catPublic: "公共宝藏",
    tierAll: "全层级",
    tierPerk: "羊毛福利",
    tierSharing: "社区共享",
    tierAid: "公益救助",
    zeroOnly: "仅看零门槛",
    radarTitle: "📡 同城碎片免费雷达（一键直达外部社区）",
    radarSub: "已自动锁定当前城市，补齐邻里赠物、公共果树与带餐活动",
    attribution: "实时数据源：Feed America (27.5万+公益站) · OpenStreetMap · 2026商超福利引擎 · 社区打卡",
    legendPerk: "羊毛与公共福利",
    legendSharing: "社区共享反浪费",
    legendAid: "公益救助通道",
    pickHint: "📍 请在地图上点击你要报料的免费点位位置",
    cancel: "取消",
    openGmapsRoute: "Google Maps 一键导航",
    clear: "清空",
    modalTitle: "报料身边的免费点位",
    modalSub: "分享试吃摊、社区冰箱、免费活动或教堂热餐，帮更多人省钱度日",
    publishSpot: "发布到零元地图",
    thresholdLabels: {
      zero: "零门槛直接拿",
      app: "需免费注册/预约",
      membership: "需会员卡",
      residency: "可能需住址/按需领取",
    },
    tierLabels: {
      perk: "🟢 羊毛与公共福利",
      sharing: "🟡 社区反浪费共享",
      aid: "🔵 公益救助通道",
    },
    statusLabels: {
      available: "✅ 刚领到",
      busy: "⏳ 排队久",
      empty: "❌ 今天发完了",
    },
  },
  en: {
    subtitle: "Zero-Dollar Map",
    tagline: "Enter any US address to discover free food, clothes, shelter & perks",
    searchPlaceholder: "Enter US ZIP, city or address (e.g. 90012, Seattle, Austin)",
    useLocation: "Use my location",
    searchBtn: "Search",
    searchThisArea: "Search this map area",
    benefitsNav: "Benefits Check",
    supportNav: "Support",
    exportKml: "Export to Google Maps",
    exportKmlTitle: "Download KML layer for Google My Maps",
    backToMap: "Collapse to Map ↓",
    submitSpot: "Add Spot",
    catAll: "All",
    catFood: "Food",
    catForage: "Fruit Trees",
    catClothing: "Clothing",
    catHousing: "Shelter",
    catTransit: "Transit",
    catPublic: "Civic Perks",
    tierAll: "All Tiers",
    tierPerk: "Perks",
    tierSharing: "Sharing",
    tierAid: "Mutual Aid",
    zeroOnly: "Zero-Barrier Only",
    radarTitle: "📡 Local External Freebie Radar",
    radarSub: "Pre-filled for your area: Buy Nothing, public fruit trees & free-food events",
    attribution: "Live Sources: Feed America (275k+ aid sites) · OpenStreetMap · 2026 Perk Rules · Community Check-ins",
    legendPerk: "Store Perks & Public",
    legendSharing: "Community Sharing",
    legendAid: "Emergency Aid",
    pickHint: "📍 Click anywhere on the map to place the free spot",
    cancel: "Cancel",
    openGmapsRoute: "Navigate Route in Google Maps",
    clear: "Clear",
    modalTitle: "Report a Free Resource",
    modalSub: "Share free samples, community fridges, pantry hours or giveaways",
    publishSpot: "Publish to ZeroMap",
    thresholdLabels: {
      zero: "Zero Barrier",
      app: "Free App / Signup",
      membership: "Membership Needed",
      residency: "ID / Local ZIP Possible",
    },
    tierLabels: {
      perk: "🟢 Perks & Public",
      sharing: "🟡 Community Sharing",
      aid: "🔵 Emergency Aid",
    },
    statusLabels: {
      available: "✅ Verified Available",
      busy: "⏳ Long Line",
      empty: "❌ Out for Today",
    },
  },
};

const CAT_ICONS = {
  food: "🍔",
  forage: "🍊",
  clothing: "👕",
  housing: "🏠",
  transit: "🚌",
  public: "📚",
};

const state = {
  lang: "zh",
  query: "Los Angeles",
  location: { lat: 34.0549, lng: -118.2426, label: "Los Angeles, CA 90012" },
  radiusMiles: 5,
  category: "all",
  tier: "all",
  zeroOnly: false,
  allSpots: [],
  filteredSpots: [],
  selectedSpotId: null,
  routeIds: [],
  radarLinks: [],
  sources: {},
  pickingLocation: false,
  embedSidepanel: false,
};

let map = null;
let markerCluster = null;
let searchCircle = null;
let centerMarker = null;
let suppressMoveBtn = false;
const markerById = new Map();

function t(key) {
  return I18N[state.lang][key] || key;
}

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function timeAgo(ts) {
  if (!ts) return "";
  const mins = Math.max(1, Math.round((Date.now() / 1000 - ts) / 60));
  if (mins < 60) return state.lang === "zh" ? `${mins} 分钟前` : `${mins}m ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return state.lang === "zh" ? `${hrs} 小时前` : `${hrs}h ago`;
  const days = Math.round(hrs / 24);
  return state.lang === "zh" ? `${days} 天前` : `${days}d ago`;
}

function showToast(msg) {
  const el = document.getElementById("toast");
  el.textContent = msg;
  el.classList.remove("hidden");
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => el.classList.add("hidden"), 2800);
}

function applyI18n() {
  document.querySelectorAll("[data-i18n]").forEach((el) => {
    const k = el.getAttribute("data-i18n");
    if (I18N[state.lang][k]) el.textContent = I18N[state.lang][k];
  });
  document.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
    const k = el.getAttribute("data-i18n-placeholder");
    if (I18N[state.lang][k]) el.setAttribute("placeholder", I18N[state.lang][k]);
  });
  document.querySelectorAll("[data-i18n-title]").forEach((el) => {
    const k = el.getAttribute("data-i18n-title");
    if (I18N[state.lang][k]) el.setAttribute("title", I18N[state.lang][k]);
  });
  document.querySelectorAll(".city-chip[data-zh]").forEach((el) => {
    el.textContent = state.lang === "zh" ? el.getAttribute("data-zh") : el.getAttribute("data-en");
  });
  document.getElementById("langToggle").textContent = state.lang === "zh" ? "EN" : "中文";
  renderAll();
  if (state.selectedSpotId) {
    const sp = state.allSpots.find((s) => s.id === state.selectedSpotId);
    if (sp) openDetailDrawer(sp, false);
  }
}

function initMap() {
  if (state.embedSidepanel) return;
  map = L.map("map", { zoomControl: false }).setView([state.location.lat, state.location.lng], 13);
  L.control.zoom({ position: "bottomright" }).addTo(map);

  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    maxZoom: 19,
  }).addTo(map);

  markerCluster = L.markerClusterGroup({
    showCoverageOnHover: false,
    maxClusterRadius: 42,
    spiderfyOnMaxZoom: true,
  });
  map.addLayer(markerCluster);

  map.on("moveend", () => {
    if (suppressMoveBtn) return;
    const c = map.getCenter();
    const dLat = Math.abs(c.lat - state.location.lat);
    const dLng = Math.abs(c.lng - state.location.lng);
    if (dLat > 0.015 || dLng > 0.015) {
      document.getElementById("searchAreaBtn")?.classList.remove("hidden");
    }
  });

  map.on("click", (e) => {
    if (!state.pickingLocation) return;
    const { lat, lng } = e.latlng;
    document.getElementById("spotLatInput").value = lat.toFixed(6);
    document.getElementById("spotLngInput").value = lng.toFixed(6);
    document.getElementById("pickedCoordHint").textContent =
      state.lang === "zh"
        ? `✅ 已选坐标：${lat.toFixed(5)}, ${lng.toFixed(5)}`
        : `✅ Picked: ${lat.toFixed(5)}, ${lng.toFixed(5)}`;
    state.pickingLocation = false;
    document.getElementById("pickBanner").classList.add("hidden");
    document.getElementById("submitModal").classList.remove("hidden");
  });
}

function renderLoading() {
  const listEl = document.getElementById("spotList");
  listEl.innerHTML = `<div class="skeleton"></div><div class="skeleton"></div><div class="skeleton"></div><div class="skeleton"></div>`;
  document.getElementById("locationSummary").textContent =
    state.lang === "zh" ? "正在并发检索全美开放数据与周边免费点..." : "Fetching live free resources nearby...";
}

async function performSearch(opts = {}) {
  renderLoading();
  hideSuggestions();
  const params = new URLSearchParams();
  params.set("radius_miles", String(state.radiusMiles));
  if (opts.lat != null && opts.lng != null) {
    params.set("lat", String(opts.lat));
    params.set("lng", String(opts.lng));
  } else {
    const q = (opts.q != null ? opts.q : document.getElementById("addressInput").value).trim() || "Los Angeles";
    state.query = q;
    params.set("q", q);
    if (opts.magicKey) params.set("magic_key", opts.magicKey);
  }

  try {
    let data;
    if (window.ZEROMAP_STATIC_MODE && window.ZeroMapEngine) {
      data = await window.ZeroMapEngine.search({
        q: opts.q != null ? opts.q : document.getElementById("addressInput").value,
        magicKey: opts.magicKey || "",
        lat: opts.lat,
        lng: opts.lng,
        radiusMiles: state.radiusMiles,
      });
    } else {
      const resp = await fetch(`/api/search?${params.toString()}`);
      if (!resp.ok) {
        const err = await resp.json().catch(() => ({}));
        throw new Error(err.detail || "Search failed");
      }
      data = await resp.json();
    }
    state.location = data.location;
    state.allSpots = data.spots || [];
    state.radarLinks = data.radar_links || [];
    state.sources = data.sources || {};
    state.selectedSpotId = null;
    document.getElementById("detailDrawer").classList.add("hidden");

    if (opts.lat != null || data.location?.fuzzy_corrected) {
      document.getElementById("addressInput").value = data.location.label;
    }
    if (data.location?.fuzzy_corrected) {
      showToast(
        state.lang === "zh"
          ? `✨ 已自动纠错匹配地址：${data.location.label}`
          : `✨ Auto-matched address: ${data.location.label}`
      );
    }

    updateCategoryCounts();
    renderAll();

    if (map) {
      suppressMoveBtn = true;
      document.getElementById("searchAreaBtn")?.classList.add("hidden");
      map.flyTo([state.location.lat, state.location.lng], state.radiusMiles >= 10 ? 11 : 13, { duration: 0.7 });
      setTimeout(() => { suppressMoveBtn = false; }, 1100);
      if (searchCircle) map.removeLayer(searchCircle);
      if (centerMarker) map.removeLayer(centerMarker);
      searchCircle = L.circle([state.location.lat, state.location.lng], {
        radius: state.radiusMiles * 1609.34,
        color: "#163A2E",
        weight: 1.5,
        dashArray: "6 6",
        fillColor: "#10B981",
        fillOpacity: 0.04,
      }).addTo(map);
      centerMarker = L.circleMarker([state.location.lat, state.location.lng], {
        radius: 7,
        color: "#FFFFFF",
        weight: 3,
        fillColor: "#163A2E",
        fillOpacity: 1,
      }).addTo(map);
    }
  } catch (err) {
    document.getElementById("spotList").innerHTML = `<div class="empty-state">⚠️ ${escapeHtml(err.message)}</div>`;
    document.getElementById("locationSummary").textContent = err.message;
  }
}

function updateCategoryCounts() {
  const counts = { all: 0, food: 0, forage: 0, clothing: 0, housing: 0, transit: 0, public: 0 };
  for (const sp of state.allSpots) {
    if (state.tier !== "all" && sp.tier !== state.tier) continue;
    if (state.zeroOnly && sp.threshold !== "zero") continue;
    counts.all += 1;
    if (counts[sp.category] !== undefined) counts[sp.category] += 1;
  }
  document.querySelectorAll("[data-count]").forEach((el) => {
    const k = el.getAttribute("data-count");
    el.textContent = String(counts[k] || 0);
  });
}

function getFilteredSpots() {
  return state.allSpots.filter((sp) => {
    if (state.category !== "all" && sp.category !== state.category) return false;
    if (state.tier !== "all" && sp.tier !== state.tier) return false;
    if (state.zeroOnly && sp.threshold !== "zero") return false;
    return true;
  });
}

function renderAll() {
  updateCategoryCounts();
  state.filteredSpots = getFilteredSpots();
  renderStatusStrip();
  renderSpotList();
  renderMarkers();
  renderRadarLinks();
  renderRouteTray();

  const toggleLabel = document.getElementById("mobileToggleLabel");
  if (toggleLabel) {
    const isOpen = document.getElementById("sidebar").classList.contains("mobile-open");
    toggleLabel.textContent = isOpen
      ? state.lang === "zh" ? "返回地图" : "Back to Map"
      : state.lang === "zh"
      ? `查看免费列表 (${state.filteredSpots.length})`
      : `View List (${state.filteredSpots.length})`;
  }
}

function renderStatusStrip() {
  const loc = state.location.label || state.query;
  const n = state.filteredSpots.length;
  document.getElementById("locationSummary").textContent =
    state.lang === "zh"
      ? `📍 ${loc} · ${state.radiusMiles} 英里内找到 ${n} 个免费点位`
      : `📍 ${loc} · ${n} free spots within ${state.radiusMiles} mi`;

  const dots = [];
  if (state.sources.feedam) dots.push(`<span class="src-badge ok">FeedAmerica</span>`);
  if (state.sources.osm) dots.push(`<span class="src-badge ok">OSM</span>`);
  if (state.sources.trees) dots.push(`<span class="src-badge ok">🍊市政果树</span>`);
  document.getElementById("sourceDots").innerHTML = dots.join("");
}

function renderSpotList() {
  const wrap = document.getElementById("spotList");
  if (!state.filteredSpots.length) {
    wrap.innerHTML = `<div class="empty-state">${
      state.lang === "zh"
        ? "当前筛选条件下暂无点位，试试扩大搜索半径到 10 mi、取消「仅看零门槛」，或点击右上角报料一个！"
        : "No spots match your filters. Try expanding the radius to 10 mi or clearing filters."
    }</div>`;
    return;
  }

  const thLabels = I18N[state.lang].thresholdLabels;
  const tierLabels = I18N[state.lang].tierLabels;
  const stLabels = I18N[state.lang].statusLabels;

  wrap.innerHTML = state.filteredSpots
    .map((sp) => {
      const title = state.lang === "zh" ? sp.name_zh || sp.name : sp.name;
      const offer = state.lang === "zh" ? sp.offer_zh || sp.offer_en : sp.offer_en || sp.offer_zh;
      const live = sp.live_status;
      let liveHtml = "";
      if (live && live.latest_status) {
        const cls =
          live.latest_status === "available"
            ? "badge-live-ok"
            : live.latest_status === "busy"
            ? "badge-live-busy"
            : "badge-live-empty";
        liveHtml = `<span class="badge ${cls}">${stLabels[live.latest_status]} · ${timeAgo(live.latest_at)}</span>`;
      }
      const inRoute = state.routeIds.includes(sp.id);
      return `
        <article class="spot-card tier-${sp.tier} ${state.selectedSpotId === sp.id ? "selected" : ""}" data-id="${escapeHtml(sp.id)}">
          <div class="card-top">
            <div class="card-title-wrap">
              <div class="cat-emoji">${CAT_ICONS[sp.category] || "✨"}</div>
              <div class="card-title">${escapeHtml(title)}</div>
            </div>
            <span class="card-dist">${sp.distance_miles} mi</span>
          </div>
          <p class="card-offer">${escapeHtml(offer)}</p>
          <div class="card-badges">
            <span class="badge badge-tier-${sp.tier}">${tierLabels[sp.tier]}</span>
            <span class="badge badge-${sp.threshold}">${thLabels[sp.threshold] || sp.threshold}</span>
            ${liveHtml}
          </div>
          <div class="card-footer-row">
            <span class="card-hours-text">${escapeHtml(state.lang === "zh" ? sp.hours_zh || sp.hours_en || "" : sp.hours_en || sp.hours_zh || "")}</span>
            <button type="button" class="route-add-btn ${inRoute ? "added" : ""}" data-route-id="${escapeHtml(sp.id)}">
              ${inRoute ? (state.lang === "zh" ? "✓ 已加入顺路" : "✓ In Route") : state.lang === "zh" ? "+ 顺路去" : "+ Route"}
            </button>
          </div>
        </article>
      `;
    })
    .join("");

  wrap.querySelectorAll(".spot-card").forEach((card) => {
    card.addEventListener("click", (e) => {
      if (e.target.closest(".route-add-btn")) return;
      const id = card.getAttribute("data-id");
      const sp = state.allSpots.find((s) => s.id === id);
      if (sp) selectSpot(sp, true);
    });
  });

  wrap.querySelectorAll(".route-add-btn").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      toggleRouteSpot(btn.getAttribute("data-route-id"));
    });
  });
}

function renderMarkers() {
  if (!map || !markerCluster) return;
  markerCluster.clearLayers();
  markerById.clear();

  for (const sp of state.filteredSpots) {
    const icon = L.divIcon({
      className: "",
      html: `<div class="zm-marker tier-${sp.tier} ${state.selectedSpotId === sp.id ? "selected" : ""}"><span>${CAT_ICONS[sp.category] || "✨"}</span></div>`,
      iconSize: [34, 34],
      iconAnchor: [17, 34],
    });
    const m = L.marker([sp.lat, sp.lng], { icon });
    m.on("click", () => selectSpot(sp, false));
    markerCluster.addLayer(m);
    markerById.set(sp.id, m);
  }
}

function selectSpot(sp, flyToMap = true) {
  state.selectedSpotId = sp.id;
  document.querySelectorAll(".spot-card").forEach((c) => {
    c.classList.toggle("selected", c.getAttribute("data-id") === sp.id);
  });

  if (map && flyToMap) {
    map.flyTo([sp.lat, sp.lng], Math.max(map.getZoom(), 15), { duration: 0.55 });
  }
  renderMarkers();
  openDetailDrawer(sp, true);

  // Close mobile bottom sheet so user sees the pin + detail drawer cleanly
  if (window.innerWidth <= 860) {
    document.getElementById("sidebar").classList.remove("mobile-open");
  }
}

function openDetailDrawer(sp) {
  const drawer = document.getElementById("detailDrawer");
  const title = state.lang === "zh" ? sp.name_zh || sp.name : sp.name;
  const offer = state.lang === "zh" ? sp.offer_zh || sp.offer_en : sp.offer_en || sp.offer_zh;
  const hours = state.lang === "zh" ? sp.hours_zh || sp.hours_en : sp.hours_en || sp.hours_zh;
  const tips = state.lang === "zh" ? sp.tips_zh || sp.tips_en : sp.tips_en || sp.tips_zh;
  const thLabels = I18N[state.lang].thresholdLabels;
  const tierLabels = I18N[state.lang].tierLabels;
  const stLabels = I18N[state.lang].statusLabels;
  const gmapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${sp.lat},${sp.lng}`;
  const inRoute = state.routeIds.includes(sp.id);

  const aidBanner =
    sp.tier === "aid"
      ? `<div class="aid-notice">${
          state.lang === "zh"
            ? "💙 <strong>公益救助提示：</strong>该点位为社区/慈善机构向急需群体提供的生活救助资源，请按需领取、尊重志愿者；如有余力也欢迎点击官网捐赠或报名义工。"
            : "💙 <strong>Community Aid Note:</strong> Need-based nonprofit resource. Please take respectfully as needed, and consider donating or volunteering if able."
        }</div>`
      : "";

  const recentFeed = (sp.live_status?.recent || [])
    .map(
      (r) =>
        `<div class="ci-item"><strong>${stLabels[r.status] || r.status}</strong> · ${timeAgo(r.created_at)}${
          r.note ? ` — ${escapeHtml(r.note)}` : ""
        }</div>`
    )
    .join("");

  document.getElementById("detailContent").innerHTML = `
    <div class="detail-head">
      <div class="card-badges">
        <span class="badge badge-tier-${sp.tier}">${tierLabels[sp.tier]}</span>
        <span class="badge badge-${sp.threshold}">${thLabels[sp.threshold] || sp.threshold}</span>
        <span class="badge">${sp.distance_miles} mi</span>
      </div>
      <h2>${CAT_ICONS[sp.category] || ""} ${escapeHtml(title)}</h2>
      <div class="detail-addr">📍 ${escapeHtml(sp.address || `${sp.lat.toFixed(4)}, ${sp.lng.toFixed(4)}`)}</div>
    </div>

    ${aidBanner}

    <div class="detail-block">
      <label>${state.lang === "zh" ? "🎁 免费能领到什么" : "🎁 What's Free"}</label>
      <div>${escapeHtml(offer)}</div>
    </div>

    <div class="detail-block">
      <label>${state.lang === "zh" ? "🕒 开放与发放时间" : "🕒 Hours & Timing"}</label>
      <div>${escapeHtml(hours || "Check locally")}</div>
    </div>

    <div class="detail-block">
      <label>${state.lang === "zh" ? "💡 实操攻略与门槛说明" : "💡 Tips & Requirements"}</label>
      <div>${escapeHtml(tips || "")}</div>
      ${sp.phone ? `<div style="margin-top:6px">📞 <a href="tel:${escapeHtml(sp.phone)}">${escapeHtml(sp.phone)}</a></div>` : ""}
      ${sp.website ? `<div style="margin-top:4px">🌐 <a href="${escapeHtml(sp.website)}" target="_blank" rel="noopener">${escapeHtml(sp.website)}</a></div>` : ""}
    </div>

    <div class="detail-actions">
      <a class="primary-btn" href="${gmapsUrl}" target="_blank" rel="noopener">🗺️ ${
        state.lang === "zh" ? "Google Maps 导航" : "Google Maps"
      }</a>
      <button type="button" class="ghost-btn" id="detailRouteBtn">
        ${inRoute ? (state.lang === "zh" ? "✓ 已在顺路清单" : "✓ In Route") : state.lang === "zh" ? "+ 加入顺路路线" : "+ Add to Route"}
      </button>
    </div>

    <div class="checkin-box">
      <h4>⚡ ${state.lang === "zh" ? "Waze 式实时核验（防止白跑一趟）" : "Live Crowdsourced Status"}</h4>
      <div class="checkin-btns" id="ciButtons">
        <button type="button" class="ci-btn" data-st="available">✅ ${state.lang === "zh" ? "刚领到" : "Available"}</button>
        <button type="button" class="ci-btn" data-st="busy">⏳ ${state.lang === "zh" ? "排队久" : "Long Line"}</button>
        <button type="button" class="ci-btn" data-st="empty">❌ ${state.lang === "zh" ? "没货了" : "Out Today"}</button>
      </div>
      <div class="ci-note-row">
        <input id="ciNoteInput" type="text" placeholder="${
          state.lang === "zh" ? "补充实况（如：今天有水果）" : "Optional note (e.g., fresh apples)"
        }" />
        <button type="button" id="ciSubmitBtn" class="primary-btn small">${state.lang === "zh" ? "打卡" : "Post"}</button>
      </div>
      <div class="ci-feed" id="ciFeed">
        ${recentFeed || `<div class="ci-item">${state.lang === "zh" ? "暂无近期打卡，欢迎成为第一位实测分享者！" : "No recent check-ins yet — be the first!"}</div>`}
      </div>
    </div>
  `;

  drawer.classList.remove("hidden");

  let pickedStatus = "available";
  const ciBtns = drawer.querySelectorAll(".ci-btn");
  ciBtns[0].classList.add("active-ok");
  ciBtns.forEach((b) => {
    b.addEventListener("click", () => {
      pickedStatus = b.getAttribute("data-st");
      ciBtns.forEach((x) => x.classList.remove("active-ok", "active-busy", "active-empty"));
      b.classList.add(pickedStatus === "available" ? "active-ok" : pickedStatus === "busy" ? "active-busy" : "active-empty");
    });
  });

  document.getElementById("ciSubmitBtn").addEventListener("click", async () => {
    const note = document.getElementById("ciNoteInput").value.trim();
    try {
      let res;
      if (window.ZEROMAP_STATIC_MODE && window.ZeroMapEngine) {
        res = window.ZeroMapEngine.addCheckin(sp.id, pickedStatus, note);
      } else {
        const r = await fetch(`/api/spots/${encodeURIComponent(sp.id)}/checkin`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: pickedStatus, note }),
        });
        res = await r.json();
      }
      if (res.ok) {
        sp.live_status = res.live_status;
        showToast(state.lang === "zh" ? "✅ 实时状态已更新，感谢帮大家避坑！" : "✅ Live status updated!");
        openDetailDrawer(sp);
        renderSpotList();
      }
    } catch {
      showToast("打卡失败，请重试");
    }
  });

  document.getElementById("detailRouteBtn").addEventListener("click", () => {
    toggleRouteSpot(sp.id);
    openDetailDrawer(sp);
  });
}

function toggleRouteSpot(spotId) {
  const idx = state.routeIds.indexOf(spotId);
  if (idx >= 0) {
    state.routeIds.splice(idx, 1);
  } else {
    if (state.routeIds.length >= 6) {
      showToast(state.lang === "zh" ? "单条顺路路线最多支持 6 个点位" : "Max 6 stops per route");
      return;
    }
    state.routeIds.push(spotId);
  }
  renderSpotList();
  renderRouteTray();
}

function renderRouteTray() {
  const tray = document.getElementById("routeTray");
  const chosen = state.routeIds.map((id) => state.allSpots.find((s) => s.id === id)).filter(Boolean);
  if (!chosen.length) {
    tray.classList.add("hidden");
    return;
  }
  tray.classList.remove("hidden");
  document.getElementById("routeCount").textContent =
    state.lang === "zh" ? `🗺️ 今日顺路免费路线（已选 ${chosen.length} 站）` : `🗺️ Freebie Route (${chosen.length} stops)`;
  document.getElementById("routeNames").textContent = chosen
    .map((s) => (state.lang === "zh" ? s.name_zh || s.name : s.name))
    .join(" → ");
}

function openGoogleMapsMultiRoute() {
  const chosen = state.routeIds.map((id) => state.allSpots.find((s) => s.id === id)).filter(Boolean);
  if (!chosen.length) return;
  const origin = `${state.location.lat},${state.location.lng}`;
  const dest = `${chosen[chosen.length - 1].lat},${chosen[chosen.length - 1].lng}`;
  const waypoints = chosen
    .slice(0, -1)
    .map((s) => `${s.lat},${s.lng}`)
    .join("|");
  const url =
    `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(origin)}&destination=${encodeURIComponent(dest)}` +
    (waypoints ? `&waypoints=${encodeURIComponent(waypoints)}` : "");
  window.open(url, "_blank", "noopener");
}

function renderRadarLinks() {
  const box = document.getElementById("radarLinks");
  box.innerHTML = (state.radarLinks || [])
    .map(
      (lk) => `
      <a class="radar-link" href="${escapeHtml(lk.url)}" target="_blank" rel="noopener">
        <div>
          <strong>${escapeHtml(state.lang === "zh" ? lk.name_zh : lk.name_en)}</strong>
          <span>${escapeHtml(state.lang === "zh" ? lk.desc_zh : lk.desc_en)}</span>
        </div>
        <span>↗</span>
      </a>`
    )
    .join("");
}

let suggestTimer = null;

function hideSuggestions() {
  const dd = document.getElementById("suggestDropdown");
  if (dd) {
    dd.classList.add("hidden");
    dd.innerHTML = "";
  }
}

async function fetchSuggestions(val) {
  const q = (val || "").trim();
  if (q.length < 3) {
    hideSuggestions();
    return;
  }
  try {
    let items;
    if (window.ZEROMAP_STATIC_MODE && window.ZeroMapEngine) {
      items = await window.ZeroMapEngine.suggestAddresses(q);
    } else {
      const r = await fetch(`/api/suggest?q=${encodeURIComponent(q)}`);
      const data = await r.json();
      items = data.suggestions || [];
    }
    const dd = document.getElementById("suggestDropdown");
    if (!items.length) {
      hideSuggestions();
      return;
    }
    dd.innerHTML = items
      .map(
        (it, i) =>
          `<button type="button" class="suggest-item" data-idx="${i}"><span>📍</span><span>${escapeHtml(it.text)}</span></button>`
      )
      .join("");
    dd.classList.remove("hidden");
    dd.querySelectorAll(".suggest-item").forEach((btn) => {
      btn.addEventListener("mousedown", (e) => {
        e.preventDefault();
        const picked = items[Number(btn.getAttribute("data-idx"))];
        if (!picked) return;
        document.getElementById("addressInput").value = picked.text;
        document.querySelectorAll(".city-chip").forEach((c) => c.classList.remove("active"));
        performSearch({ q: picked.text, magicKey: picked.magicKey });
      });
    });
  } catch {
    hideSuggestions();
  }
}

function bindEvents() {
  const addrInput = document.getElementById("addressInput");
  addrInput.addEventListener("input", () => {
    clearTimeout(suggestTimer);
    suggestTimer = setTimeout(() => fetchSuggestions(addrInput.value), 220);
  });
  addrInput.addEventListener("blur", () => setTimeout(hideSuggestions, 160));

  document.getElementById("searchForm").addEventListener("submit", (e) => {
    e.preventDefault();
    hideSuggestions();
    document.querySelectorAll(".city-chip").forEach((c) => c.classList.remove("active"));
    performSearch({ q: addrInput.value });
  });

  document.getElementById("searchAreaBtn")?.addEventListener("click", () => {
    if (!map) return;
    const c = map.getCenter();
    document.getElementById("searchAreaBtn").classList.add("hidden");
    performSearch({ lat: Number(c.lat.toFixed(5)), lng: Number(c.lng.toFixed(5)) });
  });

  document.getElementById("geoBtn").addEventListener("click", () => {
    if (!navigator.geolocation) {
      showToast("浏览器不支持定位");
      return;
    }
    showToast(state.lang === "zh" ? "正在获取你的当前位置..." : "Locating...");
    navigator.geolocation.getCurrentPosition(
      (pos) => performSearch({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => showToast(state.lang === "zh" ? "未能获取定位，请直接输入美国邮编或城市" : "Location permission denied")
    );
  });

  document.querySelectorAll(".city-chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      document.querySelectorAll(".city-chip").forEach((c) => c.classList.remove("active"));
      chip.classList.add("active");
      const city = chip.getAttribute("data-city");
      document.getElementById("addressInput").value = city;
      performSearch({ q: city });
    });
  });

  document.querySelectorAll(".cat-pill").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".cat-pill").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      state.category = btn.getAttribute("data-cat");
      renderAll();
    });
  });

  document.querySelectorAll(".tier-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".tier-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      state.tier = btn.getAttribute("data-tier");
      renderAll();
    });
  });

  document.getElementById("zeroOnlyToggle").addEventListener("change", (e) => {
    state.zeroOnly = e.target.checked;
    renderAll();
  });

  document.getElementById("radiusSelect").addEventListener("change", (e) => {
    state.radiusMiles = Number(e.target.value);
    performSearch({ lat: state.location.lat, lng: state.location.lng });
  });

  document.getElementById("langToggle").addEventListener("click", () => {
    state.lang = state.lang === "zh" ? "en" : "zh";
    applyI18n();
  });

  document.getElementById("closeDetailBtn").addEventListener("click", () => {
    document.getElementById("detailDrawer").classList.add("hidden");
    state.selectedSpotId = null;
    renderMarkers();
  });

  document.getElementById("openRouteBtn").addEventListener("click", openGoogleMapsMultiRoute);
  document.getElementById("clearRouteBtn").addEventListener("click", () => {
    state.routeIds = [];
    renderSpotList();
    renderRouteTray();
  });

  document.getElementById("exportKmlBtn").addEventListener("click", () => {
    if (window.ZEROMAP_STATIC_MODE && window.ZeroMapEngine) {
      window.ZeroMapEngine.downloadKml(state.filteredSpots.length ? state.filteredSpots : state.allSpots, state.location);
    } else {
      const url = `/api/export.kml?lat=${state.location.lat}&lng=${state.location.lng}&radius_miles=${state.radiusMiles}`;
      window.location.href = url;
    }
    showToast(
      state.lang === "zh"
        ? "📥 已开始下载 KML 图层，可直接在 mymaps.google.com 导入到手机 Google Maps！"
        : "📥 Downloading KML layer for Google My Maps!"
    );
  });

  // Mobile sheet toggle
  const sidebar = document.getElementById("sidebar");
  const toggleMobileSheet = () => {
    sidebar.classList.toggle("mobile-open");
    renderAll();
  };
  document.getElementById("mobileToggleBtn").addEventListener("click", toggleMobileSheet);
  document.getElementById("sheetHandle").addEventListener("click", toggleMobileSheet);

  // Submit spot modal
  const modal = document.getElementById("submitModal");
  const openModal = () => modal.classList.remove("hidden");
  const closeModal = () => modal.classList.add("hidden");
  document.getElementById("addSpotBtn").addEventListener("click", openModal);
  document.getElementById("closeModalBtn").addEventListener("click", closeModal);
  document.getElementById("cancelModalBtn").addEventListener("click", closeModal);

  document.getElementById("pickOnMapBtn").addEventListener("click", () => {
    closeModal();
    state.pickingLocation = true;
    document.getElementById("pickBanner").classList.remove("hidden");
    if (window.innerWidth <= 860) sidebar.classList.remove("mobile-open");
  });

  document.getElementById("cancelPickBtn").addEventListener("click", () => {
    state.pickingLocation = false;
    document.getElementById("pickBanner").classList.add("hidden");
    openModal();
  });

  document.getElementById("submitSpotForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const body = {
      name: fd.get("name"),
      category: fd.get("category"),
      tier: fd.get("tier"),
      threshold: fd.get("threshold"),
      hours: fd.get("hours"),
      address: fd.get("address"),
      offer: fd.get("offer"),
      tips: fd.get("tips"),
      lat: fd.get("lat") ? Number(fd.get("lat")) : null,
      lng: fd.get("lng") ? Number(fd.get("lng")) : null,
    };
    try {
      let res;
      if (window.ZEROMAP_STATIC_MODE && window.ZeroMapEngine) {
        res = await window.ZeroMapEngine.createSpot(body);
      } else {
        const r = await fetch("/api/spots", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        res = await r.json();
        if (!r.ok) throw new Error(res.detail || "提交失败");
      }
      closeModal();
      e.target.reset();
      document.getElementById("pickedCoordHint").textContent = "";
      showToast(state.lang === "zh" ? "🎉 报料成功！已永久加入零元地图" : "🎉 Spot published to ZeroMap!");
      state.allSpots.unshift(res.spot);
      renderAll();
      selectSpot(res.spot, true);
    } catch (err) {
      showToast("⚠️ " + err.message);
    }
  });

  // Listen for live coordinate sync from Chrome Extension Google Maps Side Panel
  window.addEventListener("message", (ev) => {
    if (ev.data && ev.data.type === "ZEROMAP_SYNC_COORDS") {
      const { lat, lng } = ev.data;
      if (typeof lat === "number" && typeof lng === "number") {
        performSearch({ lat, lng });
      }
    }
  });

  // 2026 Benefits Eligibility Calculator Modal
  const benModal = document.getElementById("benefitsModal");
  document.getElementById("benefitsBtn")?.addEventListener("click", () => {
    benModal.classList.remove("hidden");
    renderBenefitsResults();
  });
  document.getElementById("closeBenefitsBtn")?.addEventListener("click", () => benModal.classList.add("hidden"));
  ["benSize", "benRegion", "benIncome"].forEach((id) => {
    document.getElementById(id)?.addEventListener("input", renderBenefitsResults);
    document.getElementById(id)?.addEventListener("change", renderBenefitsResults);
  });
  document.getElementById("benZeroBtn")?.addEventListener("click", () => {
    document.getElementById("benIncome").value = "0";
    renderBenefitsResults();
  });

  // Nonprofit Support Modal (Route 3)
  const supModal = document.getElementById("supportModal");
  let selectedPledge = "$5-monthly";
  document.getElementById("supportBtn")?.addEventListener("click", () => {
    supModal.classList.remove("hidden");
    loadImpactStats();
  });
  document.getElementById("closeSupportBtn")?.addEventListener("click", () => supModal.classList.add("hidden"));
  if (SUPPORT_CONFIG.donateUrl) {
    const extBtn = document.getElementById("externalDonateBtn");
    extBtn.classList.remove("hidden");
    extBtn.addEventListener("click", () => window.open(SUPPORT_CONFIG.donateUrl, "_blank", "noopener"));
  }
  document.querySelectorAll(".pledge-card").forEach((card) => {
    card.addEventListener("click", () => {
      document.querySelectorAll(".pledge-card").forEach((c) => c.classList.remove("active"));
      card.classList.add("active");
      selectedPledge = card.getAttribute("data-pledge") || "$5-monthly";
      const role = card.getAttribute("data-role");
      if (role) document.getElementById("supRoleSelect").value = role;
    });
  });

  document.getElementById("supporterForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    try {
      const payload = {
        role: fd.get("role"),
        email: fd.get("email"),
        city: fd.get("city") || state.location.city || "",
        tier_pledge: selectedPledge,
        note: fd.get("note") || "",
      };
      let res;
      if (window.ZEROMAP_STATIC_MODE && window.ZeroMapEngine) {
        res = window.ZeroMapEngine.addSupporter(payload);
      } else {
        const r = await fetch("/api/supporters", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        res = await r.json();
        if (!r.ok) throw new Error(res.detail || "提交失败");
      }
      e.target.reset();
      updateImpactDOM(res.stats);
      showToast(state.lang === "zh" ? "❤️ 感谢支持！你已加入 ZeroMap 开源公益早期支持者名单" : "❤️ Thank you for backing ZeroMap!");
    } catch (err) {
      showToast("⚠️ " + err.message);
    }
  });
}

function renderBenefitsResults() {
  const size = Math.max(1, Number(document.getElementById("benSize")?.value || 1));
  const region = document.getElementById("benRegion")?.value || "bay";
  const income = Math.max(0, Number(document.getElementById("benIncome")?.value || 0));

  // 2026 HHS FPL (Contiguous US): $15,960 + (n-1)*$5,680
  const fpl = 15960 + (size - 1) * 5680;
  const medicaidLimit = Math.round(fpl * 1.38);
  const childMedicaidLimit = Math.round(fpl * 2.66);
  const snapLimit = Math.round(fpl * 2.0); // CA CalFresh 200% FPL
  const careLimit = size <= 2 ? 43280 : 43280 + (size - 2) * 11360; // PG&E 2026-2027 official CARE limits

  // 2026 Santa Clara County Official HUD 60% / 80% AMI tables
  const bayAmi60 = [86300, 98650, 110950, 123300, 133150, 143050][Math.min(size - 1, 5)];
  const bayAmi80 = [113700, 129950, 146200, 162400, 175400, 188400][Math.min(size - 1, 5)];
  const housing60 = region === "bay" ? bayAmi60 : region === "ca" ? Math.round(bayAmi60 * 0.72) : Math.round(bayAmi60 * 0.56);
  const housing80 = region === "bay" ? bayAmi80 : region === "ca" ? Math.round(bayAmi80 * 0.72) : Math.round(bayAmi80 * 0.56);

  const fmt = (n) => "$" + n.toLocaleString("en-US");
  const isCA = region !== "us";

  const cards = [
    {
      title: isCA ? "🏥 免费医保（加州 Medi-Cal）" : "🏥 免费医保（Medicaid）",
      status: income <= medicaidLimit ? "eligible" : income <= childMedicaidLimit ? "maybe" : "ineligible",
      badge: income <= medicaidLimit ? "✅ 极可能全免费" : income <= childMedicaidLimit ? "🟡 儿童/孕妇可免费" : "暂超线",
      desc: `2026 成人 138% FPL 上限 ${fmt(medicaidLimit)}/年（无存款资产审查！失业当月即可按月收入申请）；家里有 19 岁以下儿童上限放宽至 ${fmt(childMedicaidLimit)}/年。`,
      url: isCA ? "https://benefitscal.com/" : "https://www.healthcare.gov/",
      cta: "官方申请 ↗",
    },
    {
      title: isCA ? "🛒 每月免费食品券（CalFresh / EBT）" : "🛒 每月免费食品券（SNAP / EBT）",
      status: income <= snapLimit ? "eligible" : "ineligible",
      badge: income <= snapLimit ? "✅ 极可能符合" : "暂超线",
      desc: `2026 年 200% FPL 参考上限约 ${fmt(snapLimit)}/年（约 ${fmt(Math.round(snapLimit / 12))}/月），直接打钱到 EBT 卡买超市蔬果肉蛋，在农贸市场常享 Market Match 翻倍！`,
      url: isCA ? "https://www.getcalfresh.org/" : "https://www.fns.usda.gov/snap/state-directory",
      cta: "10分钟申领 ↗",
    },
    {
      title: isCA ? "⚡ 电费直降 30–35% & 燃气降 20%（PG&E CARE）" : "⚡ 能源水电账单减免（LIHEAP）",
      status: income <= careLimit ? "eligible" : "ineligible",
      badge: income <= careLimit ? "✅ 极可能立省 30%+" : "暂超线",
      desc: `2026–2027 官方 ${size} 人家庭上限 ${fmt(careLimit)}/年；若家中已领 Medi-Cal / CalFresh / WIC 可直接免验收入自动通过！`,
      url: isCA ? "https://www.pge.com/en/account/billing-and-assistance/financial-assistance/california-alternate-rates-for-energy-program.html" : "https://www.liheapch.acf.hhs.gov/",
      cta: "立享折扣 ↗",
    },
    {
      title: region === "bay" ? "🏠 湾区保障房 / 廉租公寓抽签（Doorway 九县总入口）" : "🏠 政府可负担保障房（Affordable Housing）",
      status: income <= housing60 ? "eligible" : income <= housing80 ? "maybe" : "ineligible",
      badge: income <= housing60 ? "✅ 符合 60% AMI 核心线" : income <= housing80 ? "🟡 符合 80% 低收入线" : "暂超线",
      desc: `该地区 2026 参考：60% AMI（如 MidPen 类现代保障公寓，含免费楼下发菜）上限约 ${fmt(housing60)}/年；80% AMI 低收入上限约 ${fmt(housing80)}/年。租金通常仅为市场价 3–5 折。`,
      url: region === "bay" ? "https://housingbayarea.mtc.ca.gov/listings" : "https://resources.hud.gov/",
      cta: "看开放抽签 ↗",
    },
    {
      title: "📱 免费手机流量话费补贴（Lifeline）",
      status: income <= Math.round(fpl * 1.35) ? "eligible" : "ineligible",
      badge: income <= Math.round(fpl * 1.35) ? "✅ 可免费领手机/套餐" : "暂超线",
      desc: `收入低于 135% FPL（${fmt(Math.round(fpl * 1.35))}/年）或已获 Medi-Cal / SNAP，每月可减免手机话费或免费领基础流量通话套餐。`,
      url: "https://www.lifelinesupport.org/",
      cta: "查资格 ↗",
    },
  ];

  document.getElementById("benResults").innerHTML = cards
    .map(
      (c) => `
      <div class="ben-card ${c.status}">
        <div>
          <h4>${c.title}<span class="ben-pill">${c.badge}</span></h4>
          <p>${c.desc}</p>
        </div>
        <a class="ben-link" href="${c.url}" target="_blank" rel="noopener">${c.cta}</a>
      </div>`
    )
    .join("");
}

function updateImpactDOM(stats) {
  if (!stats) return;
  document.getElementById("statSpots").textContent = String(stats.community_spots ?? 0);
  document.getElementById("statCheckins").textContent = String(stats.live_checkins ?? 0);
  document.getElementById("statSupporters").textContent = String(stats.supporters ?? 0);
}

async function loadImpactStats() {
  try {
    if (window.ZEROMAP_STATIC_MODE && window.ZeroMapEngine) {
      updateImpactDOM(window.ZeroMapEngine.getImpactStats().stats);
      return;
    }
    const r = await fetch("/api/impact");
    const d = await r.json();
    if (d.ok) updateImpactDOM(d.stats);
  } catch {}
}

// PWA Install Prompt & Service Worker registration
let deferredInstallPrompt = null;
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  deferredInstallPrompt = e;
  const btn = document.getElementById("pwaInstallBtn");
  if (btn) {
    btn.classList.remove("hidden");
    btn.onclick = async () => {
      if (!deferredInstallPrompt) return;
      deferredInstallPrompt.prompt();
      await deferredInstallPrompt.userChoice;
      deferredInstallPrompt = null;
      btn.classList.add("hidden");
    };
  }
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register(window.ZEROMAP_STATIC_MODE ? "./sw.js" : "/sw.js").catch(() => {});
  });
}

(function bootstrap() {
  const qs = new URLSearchParams(window.location.search);
  if (qs.get("embed") === "sidepanel") {
    state.embedSidepanel = true;
    document.body.classList.add("embed-sidepanel");
  }
  initMap();
  bindEvents();

  const latParam = qs.get("lat");
  const lngParam = qs.get("lng");
  const qParam = qs.get("q");
  if (latParam && lngParam) {
    performSearch({ lat: Number(latParam), lng: Number(lngParam) });
  } else if (qParam) {
    document.getElementById("addressInput").value = qParam;
    performSearch({ q: qParam });
  } else {
    performSearch({ q: "Los Angeles" });
  }
})();
