# ZeroMap 零元地图 — 路线 3 非营利开源可持续运营手册

> **核心理念（对标 Falling Fruit + Wikipedia）**：
> 网页端永远 100% 免费、零隐私追踪、代码开源；靠 **小额月捐（\$5/月）+ 手机 App 支持版（\$2.99 一次性）+ 自媒体实测引流 + 湾区基金会种子 Grant** 实现长期健康运转与维护者合法薪资。

---

## 第一阶段（第 1–2 周）：公网免费部署 + 手机实测

### 1. 一键免费上线到 Render（或 Fly.io / Railway）
本目录已内置 `Dockerfile`、`requirements.txt` 与 `render.yaml`：
1. 在 GitHub 新建开源仓库（推荐 MIT 协议），把 `zeromap_mvp/` 推上去。
2. 登录 [render.com](https://render.com) → **New + → Blueprint** → 选择你的 GitHub 仓库 → 自动识别 `render.yaml` 一键免费部署（自带 HTTPS 域名，支持手机浏览器 GPS 定位与 PWA 安装！）。
3. 绑定自定义域名（例如 `zeromap.org` 或 `0map.org`，Namecheap/Cloudflare 约 \$10/年）。
4. 把 `chrome_extension/sidepanel.html` 和 `manifest.json` 里的 `http://127.0.0.1:8787` 换成你的公网 HTTPS 域名，即可打包上架 Chrome Web Store（一次性开发者费 \$5）。

### 2. 用短视频验证真实流量（零广告费冷启动）
拿着部署好的手机 PWA，出门实拍 3 条高信息密度实测内容：
- **视频 1**：《实测在硅谷 Cupertino 街头免费摘柠檬和牛油果！我把全美市政府公开果树接进了免费地图》
- **视频 2**：《在硅谷花 \$0 活一天：Costco/大华试吃 + 公立图书馆免费门票 + 社区冰箱全实测》
- **视频 3**：《年入 12 万在硅谷都算低收入？30 秒自测 2026 免费医保、电费降 35% 和保障房抽签》

---

## 第二阶段（第 3–6 周）：零成本挂靠非营利（合法收抵税月捐）

不要一上来花几千美元找律师单独注册 501(c)(3)！最省钱省心的方法是挂靠 **Fiscal Sponsor（财政托管机构）**：
- **Open Collective Foundation / Open Source Collective**（开源项目首选，全账本公开透明，自带 \$3 / \$5 / \$15 月捐页面）
- **Community Partners / Hack Club / Civic Tech Fiscal Sponsors**（适合申请美国政府/湾区基金会 501(c)(3) Grant）

开通后，只需把 `frontend/app.js` 顶部的 `SUPPORT_CONFIG.donateUrl` 填入你的捐款页链接，点击「❤️ 支持开源」即可直接跳转合法收款！

---

## 第三阶段（第 2–3 个月）：打包 \$2.99 支持版手机 App + 申请首笔 Grant

1. **\$2.99 支持版 App（像 Falling Fruit 一样）**：
   - 使用 **Capacitor**（把现有响应式前端直接包装成原生 iOS/Android App，代码复用率 95%+），保留离线收藏与快捷定位，上架 App Store / Google Play 定价 \$2.99，说明“网页版永久免费，购买 App 即支持开源公益服务器维护”。
2. **申请硅谷第一笔种子 Grant（\$25,000–\$50,000）**：
   - 拿着 GitHub 开源地址 + 公网月活数据 + 视频播放量 + 社区打卡数，向 **Silicon Valley Community Foundation、Google.org、Chan Zuckerberg Initiative、Mozilla Foundation** 提交 Civic Tech / Anti-Hunger 资助申请。
3. **合法薪资机制**：
   - 组建至少 3 名无亲属关系的独立董事会成员，按 IRS Reasonable Compensation 标准审批全职运营/开发薪资，实现真正合法、长久、不怕失业的公益事业托底。
