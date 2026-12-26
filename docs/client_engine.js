/* ZeroMap Pure Browser Engine for GitHub Pages (Zero Backend Server Required!)
 * Directly queries 8 CORS-enabled open US APIs from the user's browser:
 * - ArcGIS World Geocoder & Autocomplete + Zippopotam.us
 * - Feed America Open Directory (275k+ US food pantries / churches / aid)
 * - OpenStreetMap Overpass API (sampling stores, libraries, shelters, bikes, fruit trees)
 * - Official City Open Data Fruit Tree GIS: Cupertino, San Jose, San Francisco DataSF, NYC Open Data
 * - Local persistence via localStorage + optional GitHub Issues public community submission
 */

(function (global) {
  const QUICK_HUBS = {
    "los angeles": { lat: 34.0549, lng: -118.2426, label: "Los Angeles, CA 90012", city: "Los Angeles", state: "CA", zip: "90012" },
    "la": { lat: 34.0549, lng: -118.2426, label: "Los Angeles, CA 90012", city: "Los Angeles", state: "CA", zip: "90012" },
    "洛杉矶": { lat: 34.0549, lng: -118.2426, label: "Los Angeles, CA 90012", city: "Los Angeles", state: "CA", zip: "90012" },
    "san francisco": { lat: 37.7813, lng: -122.4112, label: "San Francisco, CA 94102", city: "San Francisco", state: "CA", zip: "94102" },
    "sf": { lat: 37.7813, lng: -122.4112, label: "San Francisco, CA 94102", city: "San Francisco", state: "CA", zip: "94102" },
    "旧金山": { lat: 37.7813, lng: -122.4112, label: "San Francisco, CA 94102", city: "San Francisco", state: "CA", zip: "94102" },
    "santa clara": { lat: 37.3541, lng: -121.9552, label: "Santa Clara, CA 95051", city: "Santa Clara", state: "CA", zip: "95051" },
    "cupertino": { lat: 37.3230, lng: -122.0322, label: "Cupertino, CA 95014", city: "Cupertino", state: "CA", zip: "95014" },
    "sunnyvale": { lat: 37.3688, lng: -122.0363, label: "Sunnyvale, CA 94086", city: "Sunnyvale", state: "CA", zip: "94086" },
    "san jose": { lat: 37.3382, lng: -121.8863, label: "San Jose, CA 95113", city: "San Jose", state: "CA", zip: "95113" },
    "new york": { lat: 40.7185, lng: -73.9905, label: "New York, NY 10002", city: "New York", state: "NY", zip: "10002" },
    "nyc": { lat: 40.7185, lng: -73.9905, label: "New York, NY 10002", city: "New York", state: "NY", zip: "10002" },
    "纽约": { lat: 40.7185, lng: -73.9905, label: "New York, NY 10002", city: "New York", state: "NY", zip: "10002" },
    "seattle": { lat: 47.6062, lng: -122.3321, label: "Seattle, WA 98101", city: "Seattle", state: "WA", zip: "98101" },
    "西雅图": { lat: 47.6062, lng: -122.3321, label: "Seattle, WA 98101", city: "Seattle", state: "WA", zip: "98101" },
    "austin": { lat: 30.2672, lng: -97.7431, label: "Austin, TX 78701", city: "Austin", state: "TX", zip: "78701" },
    "奥斯汀": { lat: 30.2672, lng: -97.7431, label: "Austin, TX 78701", city: "Austin", state: "TX", zip: "78701" },
  };

  const BRAND_RULES = [
    { key: "costco", match: ["costco wholesale", "costco"], exclude: ["gasoline", "gas station", "tire", "optical", "optometrist", "hearing", "pharmacy", "car wash", "bakery", "food court", "liquor", "business center"], category: "food", tier: "perk", threshold: "membership", max: 2, boost: 2, title_zh: "Costco 免费试吃（多摊位轮换）", title_en: "Costco Free Food Samples", offer_zh: "零食、肉类、热食、饮品等 6–12 个免费试吃摊位，周末最丰富", offer_en: "6–12 rotating snack, hot food & drink demo stations (best weekends)", hours_zh: "试吃高峰：周中 11:00–16:00，周末 10:30–17:00", hours_en: "Peak sampling: Weekdays 11am–4pm, Weekends 10:30am–5pm", tips_zh: "进卖场需会员卡；非会员可随会员同行或持 Shop Card 进场。", tips_en: "Membership required; non-members can accompany a member or use a Shop Card." },
    { key: "sams", match: ["sam's club", "sams club"], exclude: ["fuel", "gas", "tire", "pharmacy"], category: "food", tier: "perk", threshold: "membership", max: 2, boost: 2, title_zh: "Sam's Club 试吃 & Freeosk 免费小样机", title_en: "Sam's Club Samples & Freeosk Kiosk", offer_zh: "周末试吃 + 扫码 Freeosk 机器每周免费领零食/日用品小样", offer_en: "Weekend demo carts + Freeosk weekly free sample kiosk", hours_zh: "通常 10:00–17:00", hours_en: "Typically 10am–5pm", tips_zh: "下载 Freeosk App 扫码免费掉出每周限定小样。", tips_en: "Scan Freeosk app linked to your Sam's membership for a free weekly sample." },
    { key: "ikea", match: ["ikea"], exclude: ["pick-up", "planning"], category: "food", tier: "perk", threshold: "app", max: 2, boost: 2, title_zh: "IKEA 宜家会员免费热咖啡/热茶", title_en: "IKEA Free Coffee/Tea (IKEA Family)", offer_zh: "免费注册 IKEA Family，每次到店餐厅免费领 1 杯热咖啡或热茶", offer_en: "Free hot coffee or hot tea every visit with free IKEA Family card", hours_zh: "餐厅营业时间（通常 10:00–20:00）", hours_en: "IKEA Restaurant hours (typically 10am–8pm)", tips_zh: "结账刷免费电子会员码，零消费门槛。", tips_en: "Scan your free IKEA Family digital card — no purchase required." },
    { key: "ranch99", match: ["99 ranch market", "99 ranch"], exclude: ["bakery", "hot deli", "cafe"], category: "food", tier: "perk", threshold: "zero", max: 2, boost: 2, title_zh: "大华 99 超市周末免费试吃摊", title_en: "99 Ranch Market Weekend Free Samples", offer_zh: "周末常设亚洲零食、煎饺/包子、茶饮及水果免费试吃摊，零会员门槛", offer_en: "Weekend demo booths for Asian snacks, dumplings, teas & fruit (no membership)", hours_zh: "周末 11:00–17:00 试吃最丰富", hours_en: "Sat–Sun 11am–5pm", tips_zh: "无需会员卡，周末中午去最丰富。", tips_en: "No membership needed — midday weekends have the most booths." },
    { key: "hmart", match: ["h mart", "hmart"], exclude: ["food court", "bakery"], category: "food", tier: "perk", threshold: "zero", max: 2, boost: 2, title_zh: "H Mart 韩国超市周末热食/小菜试吃", title_en: "H Mart Weekend Free Food Samples", offer_zh: "周末常设现煎泡菜饼、烤肉、拉面与水果免费试吃摊", offer_en: "Frequent weekend samples of grilled meat, kimchi pancakes, noodles & fruit", hours_zh: "周五至周日 11:00–17:00", hours_en: "Fri–Sun 11am–5pm", tips_zh: "零门槛进店品尝。", tips_en: "Open to all with no membership required." },
    { key: "mitsuwa", match: ["mitsuwa"], exclude: ["food court", "bakery"], category: "food", tier: "perk", threshold: "zero", max: 1, boost: 2, title_zh: "Mitsuwa 日超周末零食/茶饮试吃", title_en: "Mitsuwa Weekend Japanese Samples", offer_zh: "周末不定期设有日本零食、抹茶与物产展试吃台", offer_en: "Weekend demo stands for Japanese snacks, matcha & food fairs", hours_zh: "周末 11:00–17:00", hours_en: "Weekends 11am–5pm", tips_zh: "零门槛逛吃，物产展期间试吃最多。", tips_en: "Free entry; regional food fairs feature extra sampling." },
    { key: "sprouts", match: ["sprouts farmers market", "sprouts"], exclude: [], category: "food", tier: "perk", threshold: "app", max: 2, boost: 2, title_zh: "Sprouts App 每月免费领整件新品 + 试吃", title_en: "Sprouts Free Full-Size App Product", offer_zh: "免费 Sprouts App 定期送“Free Sample”数字券免费换整件商品", offer_en: "Free Sprouts app drops 100%-free full-size product coupons", hours_zh: "通常 07:00–22:00", hours_en: "Typically 7am–10pm", tips_zh: "App → Digital Coupons → 搜 Free，勾选后结账报手机号 $0 带走！", tips_en: "Clip 'Free' digital coupons in Sprouts app and enter your phone at checkout." },
    { key: "safeway", match: ["safeway", "albertsons", "vons", "kroger", "ralphs"], exclude: ["fuel", "gas", "pharmacy", "bakery", "deli", "starbucks"], category: "food", tier: "perk", threshold: "app", max: 2, boost: 2, title_zh: "连锁超市 App 每周末免费领 1 件正装商品", title_en: "Grocery App Weekend Free Full-Size Item", offer_zh: "免费注册 Safeway for U / Kroger App，周末常送 1 件 $0 正装食品/日用品", offer_en: "Free loyalty app drops a Saturday Sampler / Freebie coupon for a full-size item", hours_zh: "通常 06:00–23:00（周五/六放券）", hours_en: "Typically 6am–11pm (coupons drop Fri/Sat)", tips_zh: "在 App 的 Deals 筛「Free」，勾选后结账报手机号直接 $0 带走！", tips_en: "Filter 'Free' in the store app, clip it, and pay $0 at checkout." },
    { key: "tj", match: ["trader joe's", "trader joes"], exclude: [], category: "food", tier: "perk", threshold: "zero", max: 2, boost: 2, title_zh: "Trader Joe's 门店试吃台 & 零门槛体验", title_en: "Trader Joe's Demo Station", offer_zh: "部分门店设每日免费试吃台，零会员门槛", offer_en: "Rotating free tasting bar at participating stores; no membership", hours_zh: "通常 08:00–21:00", hours_en: "Typically 8am–9pm", tips_zh: "进店零限制，可看后方 Demo Station 今日热饮/零食。", tips_en: "Check the back Demo Station for daily tastes." },
    { key: "wholefoods", match: ["whole foods"], exclude: [], category: "food", tier: "perk", threshold: "zero", max: 2, boost: 1, title_zh: "Whole Foods 周末奶酪/烘焙试吃", title_en: "Whole Foods Weekend Samples", offer_zh: "周末常设手工奶酪、面包与有机饮料试吃台", offer_en: "Weekend tasting tables for artisan cheese, bakery & drinks", hours_zh: "周五下午至周日 11:00–17:00", hours_en: "Fri afternoon – Sun 11am–5pm", tips_zh: "芝士专柜可礼貌请店员切一小块尝鲜。", tips_en: "Ask the cheese counter politely for a sample." },
    { key: "sephora", match: ["sephora"], exclude: ["decoraciones", "salon", "nails"], category: "clothing", tier: "perk", threshold: "app", max: 2, boost: 2, title_zh: "Sephora 免费美妆护肤生日礼盒", title_en: "Sephora Free Birthday Gift Set", offer_zh: "免费 Beauty Insider 会员，生日当月进实体店零消费领大牌美妆礼盒", offer_en: "Free designer skincare/makeup mini gift set during birthday month in-store", hours_zh: "通常 10:00–20:00", hours_en: "Typically 10am–8pm", tips_zh: "亲自去实体店报邮箱即可 $0 直接拿走，无需任何消费！", tips_en: "Walk into any store with your email for $0 — no purchase required!" },
    { key: "bundt", match: ["nothing bundt cakes"], exclude: [], category: "food", tier: "perk", threshold: "app", max: 2, boost: 2, title_zh: "Nothing Bundt Cakes 生日免费小蛋糕", title_en: "Nothing Bundt Cakes Free Bundtlet", offer_zh: "免费加入 eClub，生日前后 14 天内零消费免费领 1 个完整 Bundtlet 蛋糕", offer_en: "Join eClub for a 100%-free Bundtlet cake around your birthday", hours_zh: "周一至周六 09:00–18:00", hours_en: "Mon–Sat 9am–6pm", tips_zh: "零消费门槛，到店出示邮件条码直接拿走。", tips_en: "Zero purchase required — show email coupon at counter." },
    { key: "krispy", match: ["krispy kreme"], exclude: [], category: "food", tier: "perk", threshold: "app", max: 2, boost: 1, title_zh: "Krispy Kreme 注册送甜甜圈 & 生日礼", title_en: "Krispy Kreme Free Sign-up Doughnut", offer_zh: "注册 Rewards 立即送原味糖霜甜甜圈 + 生日礼", offer_en: "Free Original Glazed doughnut on Rewards sign-up + birthday treat", hours_zh: "通常 06:00–22:00", hours_en: "Typically 6am–10pm", tips_zh: "先装 App 注册，到店扫码核销。", tips_en: "Redeem directly in the Krispy Kreme Rewards app." },
    { key: "panera", match: ["panera"], exclude: [], category: "food", tier: "perk", threshold: "app", max: 2, boost: 1, title_zh: "Panera Bread 生日糕点 & 免费咖啡试用", title_en: "Panera Birthday Pastry & Sip Club Trial", offer_zh: "注册 MyPanera 享生日免费烘焙；新用户常有 Sip Club 免费 2–3 月无限续杯试用", offer_en: "Free birthday pastry + frequent 2–3 mo free Sip Club unlimited coffee/tea trial", hours_zh: "通常 06:30–21:00", hours_en: "Typically 6:30am–9pm", tips_zh: "试用期每 2 小时免费领 1 杯饮品，记得到期前取消续费。", tips_en: "Set a reminder to cancel before trial renews." },
    { key: "tacobell", match: ["taco bell"], exclude: [], category: "food", tier: "perk", threshold: "app", max: 2, boost: 1, title_zh: "Taco Bell 新人注册免费 Taco / 生日冻饮", title_en: "Taco Bell Free Welcome Item", offer_zh: "注册 Taco Bell Rewards App 送免费主食 + 生日冻饮", offer_en: "Free welcome item on Rewards sign-up + birthday freeze", hours_zh: "通常 08:00–24:00", hours_en: "Typically 8am–midnight", tips_zh: "在 App 内激活 Welcome Reward 直接手机点单自取。", tips_en: "Order mobile pickup via Rewards welcome offer." },
    { key: "starbucks", match: ["starbucks"], exclude: [], category: "food", tier: "perk", threshold: "app", max: 1, boost: 0, title_zh: "Starbucks 生日免单饮品", title_en: "Starbucks Free Birthday Drink", offer_zh: "生日当天免费任选一杯手调饮品或食品（需 Rewards + 年内 1 次消费）", offer_en: "Free handcrafted drink or food on exact birthday (Rewards + 1 prior star purchase)", hours_zh: "通常 05:30–20:00", hours_en: "Typically 5:30am–8pm", tips_zh: "仅限生日当天有效，可自由选大杯定制。", tips_en: "Valid on exact birthday only." },
  ];

  const EDIBLE_TREES = [
    [["eriobotrya japonica", "loquat"], ["deflexa", "bronze"], "🍊", "公共枇杷树", "Loquat Tree", "春末初夏 4–6 月结果成熟", "Ripe Apr–Jun"],
    [["ficus carica", "common fig", "edible fig"], ["microcarpa", "benjamina", "laurel"], "🫐", "公共无花果树", "Edible Fig Tree", "夏秋季 6–10 月成熟", "Ripe Jun–Oct"],
    [["morus alba", "morus nigra", "morus rubra", "mulberry"], ["fruitless", "kingan"], "🫐", "公共桑葚树", "Mulberry Tree", "初夏 5–7 月黑紫熟透最甜", "Ripe May–Jul"],
    [["citrus", "lemon", "orange", "tangerine", "mandarin", "grapefruit", "kumquat", "lime"], ["trifoliata"], "🍋", "公共柑橘/柠檬树", "Citrus / Lemon Tree", "冬春季 11–4 月挂果最丰盛", "Ripe Nov–Apr"],
    [["punica granatum", "pomegranate"], ["nana"], "🍎", "公共石榴树", "Pomegranate Tree", "秋季 9–11 月成熟", "Ripe Sep–Nov"],
    [["diospyros", "persimmon"], [], "🍅", "公共柿子树", "Persimmon Tree", "深秋 10–12 月成熟", "Ripe Oct–Dec"],
    [["acca sellowiana", "feijoa", "pineapple guava"], [], "🍈", "公共斐济果树", "Feijoa / Pineapple Guava", "秋季 10–12 月自然落地捡食最香甜", "Ripe Oct–Dec"],
    [["persea americana", "avocado"], [], "🥑", "公共牛油果树", "Avocado Tree", "春夏季为主", "Spring–Summer"],
    [["prunus persica", "peach", "nectarine"], ["flowering"], "🍑", "公共桃树", "Peach Tree", "夏季 6–8 月成熟", "Ripe Jun–Aug"],
    [["prunus armeniaca", "apricot"], [], "🍑", "公共杏树", "Apricot Tree", "初夏 5–7 月成熟", "Ripe May–Jul"],
    [["prunus domestica", "prunus salicina", "prunus cerasifera", "cherry plum", "plum"], ["fruitless"], "🍑", "公共李子/樱桃李树", "Plum / Cherry Plum", "夏季 6–8 月变软可食", "Ripe Jun–Aug"],
    [["prunus avium", "sweet cherry"], ["serrulata", "kwanzan", "yoshino", "ornamental", "black cherry"], "🍒", "公共甜樱桃树", "Sweet Cherry Tree", "初夏 5–6 月成熟", "Ripe May–Jun"],
    [["malus domestica", "malus pumila", "apple", "malus"], ["crabapple", "callery"], "🍎", "公共苹果树", "Apple Tree", "夏秋季 8–10 月成熟", "Ripe Aug–Oct"],
    [["pyrus communis", "pyrus pyrifolia", "asian pear", "bartlett pear"], ["calleryana", "callery", "kawakamii", "evergreen", "bradford"], "🍐", "公共食用梨树", "Edible Pear Tree", "夏秋季 8–10 月成熟", "Ripe Aug–Oct"],
    [["olea europaea", "olive"], ["fruitless", "swan hill", "majestic beauty"], "🫒", "公共油橄榄树", "Olive Tree", "秋季 9–11 月采收（需腌渍去涩）", "Harvest Sep–Nov"],
    [["juglans", "walnut"], [], "🌰", "公共核桃树", "Walnut Tree", "秋季 9–11 月自然掉落可捡", "Harvest Sep–Nov"],
  ];

  const SEED_SPOTS = [
    { id: "seed-la-fridge", name: "LA Community Fridge — Chinatown", name_zh: "洛杉矶社区免费冰箱（中国城周边互助点）", category: "food", tier: "sharing", threshold: "zero", lat: 34.0652, lng: -118.2349, address: "Chinatown / N Broadway Corridor, Los Angeles, CA 90012", offer_zh: "24小时街头公益冰箱：志愿者不定期补货新鲜蔬果、面包、牛奶与盒饭", offer_en: "24/7 mutual-aid community fridge stocked with free produce & meals", hours_zh: "24 小时开放", hours_en: "Open 24/7", tips_zh: "零门槛不查证件，拿你所需、留给邻居。", tips_en: "Take what you need, leave what you can.", website: "https://lacommunityfridges.com", source: "community_curated" },
    { id: "seed-la-broad", name: "The Broad Museum (Free Admission)", name_zh: "The Broad 现代艺术馆（常年免费入场）", category: "public", tier: "perk", threshold: "app", lat: 34.0545, lng: -118.2505, address: "221 S Grand Ave, Los Angeles, CA 90012", offer_zh: "世界级当代艺术馆常年免费门票", offer_en: "Always-free general admission contemporary art museum", hours_zh: "周二至周日开放（周一闭馆）", hours_en: "Tue–Sun (Closed Mon)", tips_zh: "官网提前免费预约，或现场排 Standby 免费队。", tips_en: "Reserve free timed tickets online or join free standby line.", website: "https://www.thebroad.org", source: "community_curated" },
    { id: "seed-sf-glide", name: "GLIDE Daily Free Meals", name_zh: "GLIDE 教会每日三餐免费热饭", category: "food", tier: "aid", threshold: "zero", lat: 37.7852, lng: -122.4114, address: "330 Ellis St, San Francisco, CA 94102", offer_zh: "全年 364 天免费早中晚热餐，不查证件不问收入", offer_en: "3 hot nutritious meals daily, 364 days/year. Zero ID required.", hours_zh: "早 7:30–9:00 | 午 12:00–13:00 | 晚 16:00–17:00", hours_en: "Breakfast 7:30–9am | Lunch 12–1pm | Dinner 4–5pm", tips_zh: "旧金山地标公益厨房，需要时可直接排队。", tips_en: "Welcoming SF landmark kitchen — walk right in.", website: "https://www.glide.org/program/daily-free-meals/", source: "community_curated" },
    { id: "seed-sf-presidio", name: "PresidiGO Free Downtown Shuttle", name_zh: "旧金山 PresidiGO 全免费班车（直达金门大桥公园）", category: "transit", tier: "perk", threshold: "zero", lat: 37.7955, lng: -122.3937, address: "Embarcadero BART, San Francisco, CA 94111", offer_zh: "100% 免费接驳大巴，无需刷卡往返市中心与金门大桥公园", offer_en: "100% fare-free shuttle connecting Embarcadero & Presidio Park", hours_zh: "每日定时发车", hours_en: "Runs daily — zero fare", tips_zh: "直接上车免费坐。", tips_en: "No pass needed — hop on free.", website: "https://presidio.gov/explore/getting-around/presidigo-shuttle", source: "community_curated" },
    { id: "seed-nyc-ferry", name: "Staten Island Ferry (24/7 Free)", name_zh: "纽约史泰登岛免费渡轮（24小时免费看自由女神）", category: "transit", tier: "perk", threshold: "zero", lat: 40.7012, lng: -74.0132, address: "4 South St, New York, NY 10004", offer_zh: "全年 24 小时 100% 免费跨海渡轮，近距离看自由女神像", offer_en: "100% free 24/7 commuter ferry with Statue of Liberty views", hours_zh: "24 小时运行（每 15–30 分钟一班）", hours_en: "Runs 24/7 every 15–30 min", tips_zh: "官方永远免费，别买门口黄牛票！", tips_en: "Always 100% free — ignore street ticket scammers!", website: "https://www.siferry.com", source: "community_curated" },
    { id: "seed-sea-forest", name: "Beacon Food Forest (Public Edible Park)", name_zh: "西雅图 Beacon 公共食物森林（免费摘莓果/坚果）", category: "forage", tier: "sharing", threshold: "zero", lat: 47.5736, lng: -122.3106, address: "15th Ave S & S Dakota St, Seattle, WA 98108", offer_zh: "7 英亩公共可食用森林公园：蓝莓、苹果、无花果、坚果免费采摘", offer_en: "7-acre public edible forest park: blueberries, apples, figs & herbs", hours_zh: "每日日出至日落免费开放", hours_en: "Open dawn to dusk daily", tips_zh: "零门槛采摘，留一半给邻居。", tips_en: "Harvest sustainably — 100% public park.", website: "https://beaconfoodforest.org", source: "community_curated" },
  ];

  const RESTRICTED_REQ = ["residents only", "for eligible residents", "tenants only", "students only", "patients only", "members only", "employees only"];
  const RESTRICTED_NAMES = ["midpen -", "apartments", "elementary school", "middle school", "high school", "school district"];
  const SCHOOL_LIB_EX = ["high school", "middle school", "elementary", "academy", "health sciences", "law library", "school library", "learning commons", "jesuit", "reading room", "seminary", "rosicrucian", "church library", "orradre", "college library", "university library"];

  const LS_SPOTS = "zeromap_user_spots_v1";
  const LS_CHECKINS = "zeromap_checkins_v1";
  const LS_SUPPORTERS = "zeromap_supporters_v1";

  function lsGet(k, fallback) {
    try { return JSON.parse(localStorage.getItem(k) || "null") ?? fallback; } catch { return fallback; }
  }
  function lsSet(k, v) {
    try { localStorage.setItem(k, JSON.stringify(v)); } catch {}
  }

  function haversineMiles(lat1, lng1, lat2, lng2) {
    const R = 3958.8;
    const toRad = (d) => (d * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1);
    const dLng = toRad(lng2 - lng1);
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
    return Math.round(2 * R * Math.asin(Math.sqrt(a)) * 100) / 100;
  }

  function bbox(lat, lng, rMi) {
    const dLat = rMi / 69.0;
    const dLng = rMi / Math.max(15.0, 69.0 * Math.cos((lat * Math.PI) / 180));
    return [lat - dLat, lng - dLng, lat + dLat, lng + dLng];
  }

  async function fetchJsonTimeout(url, opts = {}, ms = 11000) {
    const ctrl = new AbortController();
    const id = setTimeout(() => ctrl.abort(), ms);
    try {
      const r = await fetch(url, { ...opts, signal: ctrl.signal });
      if (!r.ok) return null;
      return await r.json();
    } catch {
      return null;
    } finally {
      clearTimeout(id);
    }
  }

  async function suggestAddresses(text) {
    const q = (text || "").trim();
    if (q.length < 2) return [];
    const u = `https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/suggest?text=${encodeURIComponent(q)}&countryCode=USA&maxSuggestions=6&f=pjson`;
    const d = await fetchJsonTimeout(u, {}, 5000);
    return (d?.suggestions || []).map((s) => ({ text: s.text, magicKey: s.magicKey || "" }));
  }

  async function arcgisFind(singleLine, magicKey = "") {
    let u = `https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates?SingleLine=${encodeURIComponent(singleLine)}&countryCode=USA&maxLocations=5&outFields=Match_addr,Addr_type,City,RegionAbbr,Postal&f=pjson`;
    if (magicKey) u += `&magicKey=${encodeURIComponent(magicKey)}`;
    const d = await fetchJsonTimeout(u, {}, 7000);
    const cands = d?.candidates || [];
    if (!cands.length) return null;
    const prio = { PointAddress: 0, Subaddress: 0, StreetAddress: 1, StreetInt: 1, POI: 2, Postal: 2, Locality: 2, StreetName: 3, Subadmin: 6, Admin: 7 };
    cands.sort((a, b) => (prio[a.attributes?.Addr_type] ?? 4) - (prio[b.attributes?.Addr_type] ?? 4) || b.score - a.score);
    const best = cands[0];
    if (best.score < 70) return null;
    return {
      lat: Number(best.location.y),
      lng: Number(best.location.x),
      label: best.address || singleLine,
      city: best.attributes?.City || (best.address || "").split(",")[0],
      state: best.attributes?.RegionAbbr || "",
      zip: (best.attributes?.Postal || "").slice(0, 5),
    };
  }

  async function geocodeAddress(query, magicKey = "") {
    const q = (query || "").trim();
    if (!q) return QUICK_HUBS["los angeles"];
    if (!magicKey && QUICK_HUBS[q.toLowerCase()]) return QUICK_HUBS[q.toLowerCase()];

    if (/^\d{5}$/.test(q)) {
      const z = await fetchJsonTimeout(`https://api.zippopotam.us/us/${q}`, {}, 5000);
      if (z?.places?.length) {
        const p = z.places[0];
        return { lat: Number(p.latitude), lng: Number(p.longitude), label: `${p["place name"]}, ${p["state abbreviation"]} ${q}`, city: p["place name"], state: p["state abbreviation"], zip: q };
      }
    }

    const hit = await arcgisFind(q, magicKey);
    if (hit) return hit;

    // Typo-tolerant fallback
    const tokens = q.split(/\s+/);
    if (tokens.length >= 2 && /^\d+$/.test(tokens[0]) && tokens[1].length >= 4) {
      const sw = tokens[1].toLowerCase();
      for (const n of [Math.min(sw.length - 1, 7), 5, 4]) {
        const sugs = await suggestAddresses(`${tokens[0]} ${tokens[1].slice(0, n)}`);
        if (sugs.length) {
          const hit2 = await arcgisFind(sugs[0].text, sugs[0].magicKey);
          if (hit2) return { ...hit2, fuzzy_corrected: true };
        }
      }
    }
    return null;
  }

  async function reverseGeocode(lat, lng) {
    const u = `https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/reverseGeocode?location=${lng},${lat}&f=pjson`;
    const d = await fetchJsonTimeout(u, {}, 6000);
    if (d?.address) {
      const a = d.address;
      const label = [a.City, a.RegionAbbr, a.Postal].filter(Boolean).join(", ") || a.LongLabel;
      return { lat, lng, label: label || `${lat.toFixed(4)}, ${lng.toFixed(4)}`, city: a.City || "", state: a.RegionAbbr || "", zip: (a.Postal || "").slice(0, 5) };
    }
    return { lat, lng, label: `${lat.toFixed(4)}, ${lng.toFixed(4)}`, city: "", state: "", zip: "" };
  }

  function classifyEdibleTree(raw) {
    const s = (raw || "").toLowerCase();
    if (!s) return null;
    for (const [inc, exc, emoji, zh, en, szh, sen] of EDIBLE_TREES) {
      if (exc.some((e) => s.includes(e))) continue;
      if (inc.some((i) => s.includes(i))) return { emoji, zh, en, szh, sen };
    }
    return null;
  }

  function makeTreeSpot(id, lat, lng, olat, olng, raw, info, address, agZh, agEn) {
    const clean = (raw || "").trim().slice(0, 65);
    return {
      id,
      name: clean ? `${info.en} (${clean})` : info.en,
      name_zh: clean ? `${info.emoji} ${info.zh}（${clean}）` : `${info.emoji} ${info.zh}`,
      category: "forage",
      tier: "sharing",
      threshold: "zero",
      lat,
      lng,
      distance_miles: haversineMiles(olat, olng, lat, lng),
      address,
      offer_zh: `官方/公共登记的可食用果树（${clean || info.zh}），自然结果期可免费合规采摘`,
      offer_en: `Publicly mapped edible fruit tree (${clean || info.en}) — free harvest in season`,
      hours_zh: `白天随时可看 · ${info.szh}`,
      hours_en: `Daylight access · ${info.sen}`,
      tips_zh: `数据来源：${agZh}。请仅采摘公共绿化带/人行道树枝上的成熟果实，切勿翻越私宅，洗净食用。`,
      tips_en: `Source: ${agEn}. Harvest only from public right-of-way; never trespass and wash before eating.`,
      website: "",
      phone: "",
      source: "municipal_tree_opendata",
    };
  }

  async function fetchFeedAmerica(lat, lng, rMi) {
    const allowed = {
      food_pantry: ["food", "aid", "免费食物银行/蔬菜干货包", "Free groceries & pantry box"],
      soup_kitchen: ["food", "aid", "免费热餐/施粥食堂", "Free hot meals"],
      food_bank: ["food", "aid", "大型区域食物银行发放点", "Regional food bank"],
      mobile_pantry: ["food", "aid", "流动免费新鲜蔬果分发车", "Mobile fresh produce pantry"],
      community_fridge: ["food", "sharing", "社区 24 小时免费互助冰箱", "24/7 community fridge"],
      diaper_bank: ["clothing", "aid", "免费婴儿尿布与母婴日用品", "Free diapers & baby goods"],
      free_clinic: ["public", "aid", "免费社区义诊与基础医疗", "Free community clinic"],
      emergency: ["housing", "aid", "应急食物/住宿救助站", "Emergency food & shelter"],
    };
    const d = await fetchJsonTimeout(`https://feedam.org/api/resources/nearby?lat=${lat}&lng=${lng}&radius=${Math.max(2, Math.round(rMi))}&limit=65`, {}, 9000);
    if (!d?.resources) return { spots: [], ok: false };
    const out = [];
    for (const item of d.resources) {
      const rt = (item.resource_type || "").toLowerCase();
      if (!allowed[rt] || item.lat == null || item.lng == null) continue;
      const rawName = (item.name || "Community Food Pantry").trim();
      const nLow = rawName.toLowerCase();
      const req = (item.requirements_text || "").trim();
      const rLow = req.toLowerCase();
      if (RESTRICTED_REQ.some((p) => rLow.includes(p))) continue;
      if (RESTRICTED_NAMES.some((k) => nLow.includes(k)) && !rLow.includes("open to all")) continue;

      const [cat, tier, oZh, oEn] = allowed[rt];
      const isChurch = /(church|parish|st\.|saint |temple|chapel|ministry|salvation army|lutheran|baptist|methodist|catholic|presbyterian)/i.test(rawName);
      let threshold = "residency";
      if (item.requires_id || item.requires_residency || rLow.includes("proof") || rLow.includes("zip") || rLow.includes("county")) threshold = "residency";
      else if (rLow.includes("open to all") || rLow.includes("no id") || rLow.includes("walk-up") || rLow.includes("drive-thru") || item.accepts_walkins === 1 || rt === "soup_kitchen" || rt === "community_fridge") threshold = "zero";

      let hoursZh = "具体发菜时段请提前点击官网或致电确认";
      let hoursEn = "Check website or call ahead for hours";
      if (item.hours_json && item.hours_json !== "{}") {
        try {
          const obj = JSON.parse(item.hours_json);
          const entries = Object.entries(obj).slice(0, 4);
          if (entries.length) {
            hoursZh = entries.map(([k, v]) => `${k}: ${String(v).replace(/time not sure/i, "具体时间见官网/致电")}`).join(" · ");
            hoursEn = entries.map(([k, v]) => `${k}: ${v}`).join(" · ");
          }
        } catch {}
      }

      out.push({
        id: `feedam-${item.id}`,
        name: rawName,
        name_zh: isChurch && (rt === "food_pantry" || rt === "food_bank") ? `⛪ 教堂/公益免费发菜站 · ${rawName}` : rawName,
        category: cat,
        tier,
        threshold,
        lat: Number(item.lat),
        lng: Number(item.lng),
        distance_miles: Math.round((Number(item.distance) || haversineMiles(lat, lng, Number(item.lat), Number(item.lng))) * 100) / 100,
        address: [item.address, item.city, item.state, item.zip].filter(Boolean).join(", "),
        offer_zh: oZh,
        offer_en: oEn,
        hours_zh: hoursZh,
        hours_en: hoursEn,
        tips_zh: `领取条件：${req || "建议出行前电话确认当日余量"}。公益救助资源，请按需领取。`,
        tips_en: `Requirements: ${req || "Call ahead to confirm hours."}`,
        website: item.website || "",
        phone: item.phone || "",
        source: "feedam",
      });
    }
    return { spots: out.slice(0, 28), ok: true };
  }

  async function fetchOverpass(lat, lng, rMi) {
    const rM = Math.round(Math.min(rMi, 12) * 1609.34);
    const bigR = Math.max(rM, 9500);
    const amR = Math.min(rM, 10000);
    const sRe = "^(Costco|Sam's Club|IKEA|Trader Joe's|Whole Foods|Sprouts|99 Ranch|H Mart|Mitsuwa|Safeway|Albertsons|Vons|Kroger|Ralphs)";
    const pRe = "^(Krispy Kreme|Nothing Bundt Cakes|Panera|Taco Bell|Sephora|Starbucks)";
    const q = `[out:json][timeout:14];
(nwr["name"~"${sRe}",i](around:${bigR},${lat},${lng}););out center tags 65;
(nwr["name"~"${pRe}",i](around:${amR},${lat},${lng}););out center tags 55;
(nwr["amenity"~"^(library|public_bookcase|bicycle_repair_station)$"](around:${amR},${lat},${lng}););out center tags 40;
(nwr["amenity"="drinking_water"](around:${Math.min(amR, 3500)},${lat},${lng});nwr["amenity"="social_facility"]["social_facility"~"^(food_bank|soup_kitchen|shelter|clothing_bank)$"](around:${amR},${lat},${lng});nwr["shop"="charity"](around:${amR},${lat},${lng}););out center tags 35;`;

    let d = await fetchJsonTimeout("https://overpass-api.de/api/interpreter", { method: "POST", body: new URLSearchParams({ data: q }) }, 14000);
    if (!d) d = await fetchJsonTimeout("https://overpass.kumi.systems/api/interpreter", { method: "POST", body: new URLSearchParams({ data: q }) }, 12000);
    if (!d?.elements) return { spots: [], ok: false };

    const parsed = d.elements
      .map((el) => {
        const elLat = el.lat ?? el.center?.lat;
        const elLng = el.lon ?? el.center?.lon;
        if (elLat == null || elLng == null) return null;
        return { el, lat: Number(elLat), lng: Number(elLng), dist: haversineMiles(lat, lng, Number(elLat), Number(elLng)) };
      })
      .filter(Boolean)
      .sort((a, b) => a.dist - b.dist);

    const spots = [];
    const bCount = {};
    const tCount = {};
    const seen = new Set();

    for (const { el, lat: elLat, lng: elLng, dist } of parsed) {
      const tags = el.tags || {};
      const name = (tags.name || "").trim();
      const brand = (tags.brand || "").trim();
      const amenity = tags.amenity || "";
      const social = tags.social_facility || "";
      const shop = tags.shop || "";
      const addr = [[tags["addr:housenumber"], tags["addr:street"]].filter(Boolean).join(" "), tags["addr:city"], tags["addr:state"], tags["addr:postcode"]].filter(Boolean).join(", ");
      const key = `${elLat.toFixed(3)}:${elLng.toFixed(3)}:${(name || amenity).toLowerCase().slice(0, 14)}`;
      if (seen.has(key)) continue;

      const comb = `${name} ${brand}`.toLowerCase();
      const rule = BRAND_RULES.find((r) => !r.exclude.some((ex) => comb.includes(ex)) && r.match.some((m) => comb.includes(m)));
      if (rule) {
        if (dist > rMi + 0.5 && !["costco", "sams", "ikea", "ranch99", "hmart"].includes(rule.key)) continue;
        if ((bCount[rule.key] || 0) >= rule.max) continue;
        bCount[rule.key] = (bCount[rule.key] || 0) + 1;
        seen.add(key);
        spots.push({
          id: `osm-${el.type}-${el.id}`,
          name: name || rule.title_en,
          name_zh: ["safeway", "sprouts"].includes(rule.key) && name ? `${rule.title_zh}（${name}）` : rule.title_zh,
          category: rule.category,
          tier: rule.tier,
          threshold: rule.threshold,
          lat: elLat,
          lng: elLng,
          distance_miles: dist,
          address: addr,
          offer_zh: rule.offer_zh,
          offer_en: rule.offer_en,
          hours_zh: tags.opening_hours || rule.hours_zh,
          hours_en: tags.opening_hours || rule.hours_en,
          tips_zh: rule.tips_zh,
          tips_en: rule.tips_en,
          website: tags.website || "",
          phone: tags.phone || "",
          source: "osm_brand_rule",
          priority_boost: rule.boost || 1,
        });
        continue;
      }

      if (dist > rMi + 0.4) continue;

      if (amenity === "library") {
        const nl = name.toLowerCase();
        if (!name || SCHOOL_LIB_EX.some((ex) => nl.includes(ex))) continue;
        if ((tCount.lib || 0) >= 5) continue;
        tCount.lib = (tCount.lib || 0) + 1;
        seen.add(key);
        spots.push({ id: `osm-${el.type}-${el.id}`, name, name_zh: `${name}（免费博物馆通票/借工具/Wi-Fi）`, category: "public", tier: "perk", threshold: "zero", lat: elLat, lng: elLng, distance_miles: dist, address: addr, offer_zh: "免费空调自习、高速 Wi-Fi；免费借书证解锁免费博物馆/州立公园通票与工具借阅", offer_en: "Free Wi-Fi, A/C, museum & state park passes with free library card", hours_zh: tags.opening_hours || "通常周一至周六 10:00–18:00", hours_en: tags.opening_hours || "Mon–Sat 10am–6pm", tips_zh: "美国最强公共零元宝藏！", tips_en: "America's best free civic resource!", website: tags.website || "", phone: tags.phone || "", source: "osm", priority_boost: 2 });
      } else if (amenity === "public_bookcase" && (tCount.book || 0) < 4) {
        tCount.book = (tCount.book || 0) + 1;
        seen.add(key);
        spots.push({ id: `osm-${el.type}-${el.id}`, name: name || "Little Free Library", name_zh: name || "社区街边免费共享书柜", category: "public", tier: "sharing", threshold: "zero", lat: elLat, lng: elLng, distance_miles: dist, address: addr, offer_zh: "24 小时街头共享书柜，免费拿书看", offer_en: "24/7 curbside Little Free Library", hours_zh: "24 小时开放", hours_en: "Open 24/7", tips_zh: "零门槛不记名。", tips_en: "Zero barriers.", website: "", phone: "", source: "osm" });
      } else if (amenity === "bicycle_repair_station" && (tCount.bike || 0) < 4) {
        tCount.bike = (tCount.bike || 0) + 1;
        seen.add(key);
        spots.push({ id: `osm-${el.type}-${el.id}`, name: name || "Public Bike Repair Station", name_zh: name || "公共免费单车维修与打气站", category: "transit", tier: "perk", threshold: "zero", lat: elLat, lng: elLng, distance_miles: dist, address: addr, offer_zh: "免费打气筒、挂车支架与全套修车扳手", offer_en: "Free public bike pump & repair tools 24/7", hours_zh: "24 小时免费", hours_en: "24/7 Free", tips_zh: "自带补胎片即可 0 元修车。", tips_en: "Free street pump & wrenches.", website: "", phone: "", source: "osm" });
      } else if (amenity === "drinking_water" && (tCount.water || 0) < 3) {
        tCount.water = (tCount.water || 0) + 1;
        seen.add(key);
        spots.push({ id: `osm-${el.type}-${el.id}`, name: name || "Public Drinking Water", name_zh: name || "免费直饮水与水壶灌装点", category: "public", tier: "perk", threshold: "zero", lat: elLat, lng: elLng, distance_miles: dist, address: addr, offer_zh: "免费公共直饮水/补水点", offer_en: "Free public drinking water refill", hours_zh: "公园/公共开放时间", hours_en: "Public access hours", tips_zh: "自带水杯随时免费接水。", tips_en: "Bring a reusable bottle.", website: "", phone: "", source: "osm" });
      } else if (amenity === "social_facility" && name && (tCount.soc || 0) < 6) {
        tCount.soc = (tCount.soc || 0) + 1;
        seen.add(key);
        const isSh = social === "shelter" || /shelter|housing|homefirst/i.test(name);
        const isCl = social === "clothing_bank" || /cloth/i.test(name);
        spots.push({ id: `osm-${el.type}-${el.id}`, name, name_zh: name, category: isSh ? "housing" : isCl ? "clothing" : "food", tier: "aid", threshold: "zero", lat: elLat, lng: elLng, distance_miles: dist, address: addr, offer_zh: isSh ? "公益应急庇护所与住宿救助转介" : isCl ? "免费公益衣物发放站" : "社区公益食物救助点", offer_en: isSh ? "Emergency shelter & housing intake" : isCl ? "Free clothing closet" : "Community food aid", hours_zh: tags.opening_hours || "建议电话或拨打 211 确认", hours_en: tags.opening_hours || "Call locally or dial 211", tips_zh: "急需救助可拨打 211 获取 24 小时多语言转介。", tips_en: "Dial 211 anytime for 24/7 referrals.", website: tags.website || "", phone: tags.phone || "", source: "osm" });
      } else if (shop === "charity" && name && (tCount.ch || 0) < 4) {
        tCount.ch = (tCount.ch || 0) + 1;
        seen.add(key);
        spots.push({ id: `osm-${el.type}-${el.id}`, name, name_zh: `${name}（凭公益券免费领衣物/家具）`, category: "clothing", tier: "aid", threshold: "residency", lat: elLat, lng: elLng, distance_miles: dist, address: addr, offer_zh: "公益慈善门店，遇困家庭可联系社工或拨打 211 申领免费领衣券", offer_en: "Nonprofit charity store — ask 211 or branch for free Clothing Voucher", hours_zh: tags.opening_hours || "通常 09:00–18:00", hours_en: tags.opening_hours || "Typically 9am–6pm", tips_zh: "平时超低价公益义卖，遇困可申领免费领用券。", tips_en: "Low-cost thrift; vouchers available via 211.", website: tags.website || "", phone: tags.phone || "", source: "osm" });
      }
    }
    return { spots, ok: true };
  }

  async function fetchFruitTrees(lat, lng, rMi) {
    const [minLat, minLng, maxLat, maxLng] = bbox(lat, lng, rMi);
    const jobs = [];

    // Cupertino Official Tree GIS
    if (lat >= 37.2 && lat <= 37.43 && lng >= -122.16 && lng <= -121.9) {
      const w = "UPPER(Species) LIKE '%ERIOBOTRYA%' OR UPPER(Species) LIKE '%FICUS CARICA%' OR UPPER(Species) LIKE '%MORUS%' OR UPPER(Species) LIKE '%CITRUS%' OR UPPER(Species) LIKE '%PUNICA%' OR UPPER(Species) LIKE '%DIOSPYROS%' OR UPPER(Species) LIKE '%FEIJOA%' OR UPPER(Species) LIKE '%PERSEA%' OR UPPER(Species) LIKE '%OLEA%' OR UPPER(Species) LIKE '%JUGLANS%' OR UPPER(Species) LIKE '%MALUS%' OR UPPER(Species) LIKE '%PRUNUS%'";
      const u = `https://gis.cupertino.org/cupgis/rest/services/Public/Trees/MapServer/29/query?where=${encodeURIComponent(w)}&geometry=${minLng},${minLat},${maxLng},${maxLat}&geometryType=esriGeometryEnvelope&inSR=4326&spatialRel=esriSpatialRelIntersects&outFields=OBJECTID,Location,Species,SpeciesCommonName&outSR=4326&resultRecordCount=35&f=json`;
      jobs.push(
        fetchJsonTimeout(u, {}, 9000).then((d) =>
          (d?.features || [])
            .map((f) => {
              const a = f.attributes || {};
              const g = f.geometry || {};
              const info = classifyEdibleTree(`${a.Species || ""} ${a.SpeciesCommonName || ""}`);
              if (!info || g.x == null || g.y == null) return null;
              return makeTreeSpot(`tree-cup-${a.OBJECTID}`, g.y, g.x, lat, lng, a.SpeciesCommonName || a.Species, info, a.Location ? `${a.Location}, Cupertino, CA` : "Cupertino Public Park Strip, CA", "Cupertino 市政府官方公开行道树库", "City of Cupertino Official Tree GIS");
            })
            .filter(Boolean)
        )
      );
    }

    // San Jose Official DOT Tree GIS
    if (lat >= 37.15 && lat <= 37.48 && lng >= -122.1 && lng <= -121.65) {
      const w = "UPPER(NAMESCIENTIFIC) LIKE '%ERIOBOTRYA%' OR UPPER(NAMESCIENTIFIC) LIKE '%FICUS CARICA%' OR UPPER(NAMESCIENTIFIC) LIKE '%MORUS%' OR UPPER(NAMESCIENTIFIC) LIKE '%CITRUS%' OR UPPER(NAMESCIENTIFIC) LIKE '%PUNICA%' OR UPPER(NAMESCIENTIFIC) LIKE '%DIOSPYROS%' OR UPPER(NAMESCIENTIFIC) LIKE '%OLEA EUROPAEA%' OR UPPER(NAMESCIENTIFIC) LIKE '%JUGLANS%' OR UPPER(NAMESCIENTIFIC) LIKE '%MALUS%' OR UPPER(NAMESCIENTIFIC) LIKE '%PRUNUS CERASIFERA%'";
      const u = `https://geo.sanjoseca.gov/server/rest/services/DOT/DOT_TreeServices/MapServer/0/query?where=${encodeURIComponent(w)}&geometry=${minLng},${minLat},${maxLng},${maxLat}&geometryType=esriGeometryEnvelope&inSR=4326&spatialRel=esriSpatialRelIntersects&outFields=OBJECTID,NAMESCIENTIFIC,ADDRESSNUM,STREETNAME&outSR=4326&resultRecordCount=35&f=json`;
      jobs.push(
        fetchJsonTimeout(u, {}, 9000).then((d) =>
          (d?.features || [])
            .map((f) => {
              const a = f.attributes || {};
              const g = f.geometry || {};
              const info = classifyEdibleTree(a.NAMESCIENTIFIC);
              if (!info || g.x == null || g.y == null) return null;
              const st = [a.ADDRESSNUM, a.STREETNAME].filter(Boolean).join(" ");
              return makeTreeSpot(`tree-sj-${a.OBJECTID}`, g.y, g.x, lat, lng, a.NAMESCIENTIFIC, info, st ? `${st}, San Jose, CA` : "San Jose Public Park Strip, CA", "San Jose 市政府官方公开行道树库", "City of San Jose DOT Official Tree GIS");
            })
            .filter(Boolean)
        )
      );
    }

    // San Francisco DataSF Official Street Trees
    if (lat >= 37.68 && lat <= 37.84 && lng >= -122.53 && lng <= -122.34) {
      const w = `latitude > ${minLat} AND latitude < ${maxLat} AND longitude > ${minLng} AND longitude < ${maxLng} AND (upper(species) LIKE '%ERIOBOTRYA JAPONICA%' OR upper(species) LIKE '%FICUS CARICA%' OR upper(species) LIKE '%CITRUS%' OR upper(species) LIKE '%PRUNUS CERASIFERA%' OR upper(species) LIKE '%OLEA EUROPAEA%' OR upper(species) LIKE '%MALUS%' OR upper(species) LIKE '%MORUS%' OR upper(species) LIKE '%AVOCADO%')`;
      const u = `https://data.sfgov.org/resource/tkzw-k3nq.json?$where=${encodeURIComponent(w)}&$limit=35`;
      jobs.push(
        fetchJsonTimeout(u, {}, 9000).then((rows) =>
          (rows || [])
            .map((r) => {
              const info = classifyEdibleTree(r.species);
              if (!info || !r.latitude || !r.longitude) return null;
              const addr = `${(r.description || r.qaddress || "SF Street").split("|")[0].trim()}, San Francisco, CA`;
              return makeTreeSpot(`tree-sf-${r.treeid}`, Number(r.latitude), Number(r.longitude), lat, lng, (r.species || "").split("::").pop().trim(), info, addr, "旧金山 DataSF 官方公开行道树库", "DataSF Official Street Trees");
            })
            .filter(Boolean)
        )
      );
    }

    // NYC Official Street Tree Census
    if (lat >= 40.48 && lat <= 40.95 && lng >= -74.28 && lng <= -73.68) {
      const w = `latitude > ${minLat} AND latitude < ${maxLat} AND longitude > ${minLng} AND longitude < ${maxLng} AND (spc_common LIKE '%mulberry%' OR spc_common LIKE '%apple%' OR spc_common LIKE '%plum%' OR spc_common LIKE '%walnut%' OR spc_common LIKE '%peach%' OR spc_common LIKE '%fig%')`;
      const u = `https://data.cityofnewyork.us/resource/uvpi-gqnh.json?$where=${encodeURIComponent(w)}&$limit=35`;
      jobs.push(
        fetchJsonTimeout(u, {}, 9000).then((rows) =>
          (rows || [])
            .map((r) => {
              const info = classifyEdibleTree(`${r.spc_latin || ""} ${r.spc_common || ""}`);
              if (!info || !r.latitude || !r.longitude) return null;
              return makeTreeSpot(`tree-nyc-${r.tree_id}`, Number(r.latitude), Number(r.longitude), lat, lng, r.spc_common || r.spc_latin, info, `${r.address || "NYC Street"}, ${r.borough || "New York"}, NY`, "纽约市政府 NYC Open Data 行道树库", "NYC Street Tree Census");
            })
            .filter(Boolean)
        )
      );
    }

    // Nationwide OSM fruit trees
    const rM = Math.round(Math.min(rMi, 7) * 1609.34);
    const osmQ = `[out:json][timeout:10];(node["natural"="tree"]["species"~"Citrus|Ficus carica|Eriobotrya japonica|Malus|Pyrus communis|Prunus|Olea europaea|Punica|Morus|Persea|Juglans|Diospyros|Feijoa",i](around:${rM},${lat},${lng});node["natural"="tree"]["genus"~"Citrus|Eriobotrya|Malus|Juglans|Morus|Punica|Diospyros|Persea",i](around:${rM},${lat},${lng});node["natural"="tree"]["produce"](around:${rM},${lat},${lng}););out tags 30;`;
    jobs.push(
      fetchJsonTimeout("https://overpass-api.de/api/interpreter", { method: "POST", body: new URLSearchParams({ data: osmQ }) }, 11000).then((d) =>
        (d?.elements || [])
          .map((el) => {
            const t = el.tags || {};
            if (t.access === "private" || el.lat == null || el.lon == null) return null;
            const raw = [t.species, t.genus, t["genus:en"], t.produce, t.name].filter(Boolean).join(" ");
            const info = classifyEdibleTree(raw);
            if (!info) return null;
            return makeTreeSpot(`tree-osm-${el.id}`, Number(el.lat), Number(el.lon), lat, lng, t.species || t["genus:en"] || t.genus || t.produce, info, t["addr:street"] || "Public Street / Park (OSM)", "OpenStreetMap 开源公共植物记录", "OpenStreetMap Public Tree Data");
          })
          .filter(Boolean)
      )
    );

    const batches = await Promise.all(jobs);
    const raw = batches.flat().sort((a, b) => a.distance_miles - b.distance_miles);
    const picked = [];
    const grid = new Set();
    const spCnt = {};
    for (const sp of raw) {
      if (sp.distance_miles > rMi + 0.3) continue;
      const gk = `${sp.lat.toFixed(3)}:${sp.lng.toFixed(3)}:${sp.name_zh.slice(0, 8)}`;
      if (grid.has(gk)) continue;
      const b = sp.name_zh.split("（")[0];
      if ((spCnt[b] || 0) >= 4) continue;
      grid.add(gk);
      spCnt[b] = (spCnt[b] || 0) + 1;
      picked.push(sp);
      if (picked.length >= 16) break;
    }
    return { spots: picked, ok: picked.length > 0 };
  }

  function buildRadar(loc) {
    const city = loc.city || "Los Angeles";
    const zip = loc.zip || "";
    const slug = encodeURIComponent(city.toLowerCase().replace(/\s+/g, "-"));
    return [
      { name_zh: "Eventbrite 本地免费带餐活动", name_en: "Eventbrite Free Food Events", desc_zh: "讲座/社区市集/开源聚会免费吃喝", desc_en: "Local talks & mixers with free food", url: `https://www.eventbrite.com/d/${slug}/free--events/?q=free+food` },
      { name_zh: "Trash Nothing 邻居免费送闲置", name_en: "Trash Nothing Neighbor Giveaways", desc_zh: "附近居民免费送家具、衣服、日用品", desc_en: "Free local furniture, clothes & goods", url: `https://trashnothing.com/beta/browse?lat=${loc.lat}&lng=${loc.lng}` },
      { name_zh: "Falling Fruit 公共果树地图", name_en: "Falling Fruit Foraging Map", desc_zh: "更多社区众包可摘果树", desc_en: "Crowdsourced urban foraging map", url: `https://fallingfruit.org/?c=forager%2Cfreegan&z=13&y=${loc.lat}&x=${loc.lng}` },
      { name_zh: "Findhelp (211) 全品类社会救助", name_en: "Findhelp Social Aid Directory", desc_zh: "房租、交通券、水电及医疗援助", desc_en: "Rent, transit vouchers & medical aid", url: `https://www.findhelp.org/search_results/${zip || encodeURIComponent(city)}` },
      { name_zh: "Freedge 全球社区免费冰箱地图", name_en: "Freedge Community Fridge Map", desc_zh: "查询附近 24 小时互助冰箱", desc_en: "Global community fridge directory", url: "https://freedge.org/locations/" },
    ];
  }

  function getCheckinsMap() {
    return lsGet(LS_CHECKINS, {});
  }

  function attachCheckins(spots) {
    const map = getCheckinsMap();
    for (const sp of spots) {
      const arr = map[sp.id];
      if (arr && arr.length) {
        sp.live_status = { latest_status: arr[0].status, latest_note: arr[0].note, latest_at: arr[0].created_at, recent: arr.slice(0, 5) };
      }
    }
  }

  async function search({ q, magicKey, lat, lng, radiusMiles = 5 }) {
    const rMi = Math.max(1, Math.min(Number(radiusMiles) || 5, 15));
    const location = lat != null && lng != null ? await reverseGeocode(lat, lng) : await geocodeAddress(q || "Los Angeles", magicKey || "");
    if (!location) throw new Error("未找到该美国地址，请从输入框下拉提示中选择地址或输入 5 位邮编（如 95051）。");

    const [fa, osm, trees] = await Promise.all([
      fetchFeedAmerica(location.lat, location.lng, rMi),
      fetchOverpass(location.lat, location.lng, rMi),
      fetchFruitTrees(location.lat, location.lng, rMi),
    ]);

    const userSpots = lsGet(LS_SPOTS, []);
    const localSpots = [...userSpots, ...SEED_SPOTS]
      .map((s) => ({ ...s, distance_miles: haversineMiles(location.lat, location.lng, s.lat, s.lng) }))
      .filter((s) => s.distance_miles <= rMi);

    const combined = [...localSpots, ...osm.spots, ...fa.spots, ...trees.spots];
    const dedup = [];
    const seen = new Set();
    for (const sp of combined) {
      const k = `${sp.lat.toFixed(3)}:${sp.lng.toFixed(3)}:${(sp.name || "").toLowerCase().slice(0, 14)}`;
      if (seen.has(k)) continue;
      seen.add(k);
      dedup.push(sp);
    }

    attachCheckins(dedup);
    dedup.sort((a, b) => {
      const boostA = (a.priority_boost || 0) + (a.source === "user_submitted" || a.source === "community_curated" ? 1.5 : 0) + (a.tier === "sharing" ? 0.8 : 0);
      const boostB = (b.priority_boost || 0) + (b.source === "user_submitted" || b.source === "community_curated" ? 1.5 : 0) + (b.tier === "sharing" ? 0.8 : 0);
      return a.distance_miles - boostA * 0.65 - (b.distance_miles - boostB * 0.65);
    });

    return {
      ok: true,
      location,
      radius_miles: rMi,
      sources: { feedam: fa.ok, osm: osm.ok, trees: trees.ok, community_db: true },
      spots: dedup,
      radar_links: buildRadar(location),
    };
  }

  async function createSpot(body) {
    let { lat, lng } = body;
    if ((lat == null || lng == null) && body.address) {
      const geo = await geocodeAddress(body.address);
      if (geo) { lat = geo.lat; lng = geo.lng; }
    }
    if (lat == null || lng == null) throw new Error("请点击地图选点或填写有效的美国地址");
    const spot = {
      id: `ugc-${Date.now().toString(36)}`,
      name: body.name.trim(),
      name_zh: body.name.trim(),
      category: body.category,
      tier: body.tier,
      threshold: body.threshold || "zero",
      lat: Number(lat),
      lng: Number(lng),
      distance_miles: 0,
      address: body.address || "",
      offer_zh: body.offer || "",
      offer_en: body.offer || "",
      hours_zh: body.hours || "以现场为准",
      hours_en: body.hours || "Check on site",
      tips_zh: body.tips || "由你新报料并保存在本地浏览器",
      tips_en: body.tips || "Reported by you",
      website: "",
      phone: "",
      source: "user_submitted",
    };
    const arr = lsGet(LS_SPOTS, []);
    arr.unshift(spot);
    lsSet(LS_SPOTS, arr);
    return { ok: true, spot };
  }

  function addCheckin(spotId, status, note) {
    const map = getCheckinsMap();
    const arr = map[spotId] || [];
    arr.unshift({ status, note: (note || "").trim(), created_at: Math.floor(Date.now() / 1000) });
    map[spotId] = arr.slice(0, 15);
    lsSet(LS_CHECKINS, map);
    return { ok: true, spot_id: spotId, live_status: { latest_status: arr[0].status, latest_note: arr[0].note, latest_at: arr[0].created_at, recent: arr.slice(0, 5) } };
  }

  function getImpactStats() {
    const spots = SEED_SPOTS.length + lsGet(LS_SPOTS, []).length;
    const ciObj = getCheckinsMap();
    const ciCount = Object.values(ciObj).reduce((acc, a) => acc + a.length, 0);
    const sups = lsGet(LS_SUPPORTERS, []).length;
    return { ok: true, stats: { community_spots: spots, live_checkins: ciCount, supporters: sups } };
  }

  function addSupporter(payload) {
    const arr = lsGet(LS_SUPPORTERS, []);
    arr.push({ ...payload, created_at: Math.floor(Date.now() / 1000) });
    lsSet(LS_SUPPORTERS, arr);
    return getImpactStats();
  }

  function downloadKml(spots, location) {
    const esc = (s) => String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    const placemarks = spots
      .map(
        (sp) =>
          `<Placemark><name>${esc(sp.name_zh || sp.name)}</name><description>${esc(`${sp.offer_zh || ""}\n${sp.hours_zh || ""}\n${sp.tips_zh || ""}\n${sp.address || ""}`)}</description><Point><coordinates>${sp.lng},${sp.lat},0</coordinates></Point></Placemark>`
      )
      .join("");
    const kml = `<?xml version="1.0" encoding="UTF-8"?><kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>ZeroMap — ${esc(location?.label || "US")}</name>${placemarks}</Document></kml>`;
    const blob = new Blob([kml], { type: "application/vnd.google-earth.kml+xml" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "zeromap-google-maps-layer.kml";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  global.ZeroMapEngine = { suggestAddresses, search, createSpot, addCheckin, getImpactStats, addSupporter, downloadKml };
})(window);
