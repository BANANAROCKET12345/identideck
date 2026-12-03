<div align="center">

# IdentiDeck · 身份卡包

**Apple Wallet × Linear × Leica 极简拟物账号身份、5G SIM 与银行卡订阅图谱 PWA**  
**Apple Wallet-Style Account Identity, 5G SIM & Bank Card Subscription Vault PWA**

![React 19](https://img.shields.io/badge/React-19-111113?style=flat-square&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-Strict-111113?style=flat-square&logo=typescript&logoColor=3178C6)
![Vite 6](https://img.shields.io/badge/Vite-6-111113?style=flat-square&logo=vite&logoColor=BD34FE)
![Tailwind CSS v4](https://img.shields.io/badge/Tailwind_CSS-v4-111113?style=flat-square&logo=tailwindcss&logoColor=06B6D4)
![Vitest 34/34](https://img.shields.io/badge/Vitest-34%2F34_Passed-059669?style=flat-square)
![Zero Password](https://img.shields.io/badge/Zero_Passwords-AES--256--GCM-059669?style=flat-square)
![License MIT](https://img.shields.io/badge/License-MIT-52525B?style=flat-square)

[**界面实拍 / Screenshots**](#-界面实拍--screenshots) · [**简体中文**](#-简体中文) · [**English**](#-english)

<br />

<img src="docs/screenshots/desktop-wallet-dark.png" alt="IdentiDeck Luxury Dark Mode — 3D Apple Wallet Stack, Apple Card Titanium, Leica Optical Focus Ruler & Mechanical Split-Flap Spend Counter" width="100%" />

*Apple Wallet × Linear × Leica 极简黑曜深色模式 · 3D 立体叠卡 + 徕卡光学焦距刻度尺 + 机械 3D 翻页金额 + 单色钛金属骨架*  
*Apple Wallet × Linear × Leica Obsidian Dark Mode · 3D Depth Stack + Optical Focus Ruler + 3D Split-Flap Counter + Monochrome Titanium Chrome*

</div>

---

## 📸 界面实拍 / Screenshots

<table>
  <tr>
    <td align="center" width="50%">
      <img src="docs/screenshots/desktop-bank-cards.png" alt="52 Real Banks & 21 Identity Assets Liquid Glass Atlas Modal" width="100%" />
      <br />
      <b>52 家真实银行与 21 家身份资产图鉴（液态玻璃抽屉）</b><br />
      <sub>Liquid Glass Atlas Modal: GPU Real-Logo Marquee &amp; 1:1 Physical Bank Card Gallery</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/screenshots/desktop-swiss-dial.png" alt="Subscription Overview with Swiss 270-Degree 60-Tick Precision Dial" width="100%" />
      <br />
      <b>订阅支出总览 × 瑞士 270° 60 刻度精密旋钮表盘</b><br />
      <sub>Subscription Burn-Rate Overview with Interactive 270° 60-Tick Swiss Precision Dial</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="docs/screenshots/desktop-wallet-light.png" alt="Apple Ceramic Light Mode Wallet Deck" width="100%" />
      <br />
      <b>Apple 陶瓷浅色模式（View Transitions 圆形扩散切换）</b><br />
      <sub>Apple Ceramic Light Mode with Circular View Transitions Theme Switch</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/screenshots/desktop-graph.png" alt="Single-Screen Dual-Link Relationship Graph" width="100%" />
      <br />
      <b>单屏双链路账号关系图谱（登录身份 + 银行自动扣款）</b><br />
      <sub>Single-Screen Dual-Link Relationship Graph (Login Identities + Bank Auto-Debits)</sub>
    </td>
  </tr>
  <tr>
    <td align="center" colspan="2">
      <img src="docs/screenshots/mobile-iphone-17-pro-max.png" alt="iPhone 17 Pro Max Apple Wallet x Revolut Standalone PWA" width="260" />
      <br />
      <b>iPhone 17 Pro Max（430×932）原生级单手卡包 PWA</b><br />
      <sub>iPhone 17 Pro Max Standalone PWA: Horizontal Snap Carousel, Leica Focus Ruler, Split-Flap MYR &amp; 4-Tile Action Hub</sub>
    </td>
  </tr>
</table>

---

## 🇨🇳 简体中文

### 核心解决什么痛点？

传统密码管理器帮你存密码，但很难在 1 秒内回答这三个高频问题：
1. **「我的某个邮箱 / 马来西亚 `+60` 手机号到底注册了哪些 App？」**
2. **「这个 App 当初是邮箱直注，还是 `Sign in with Google` / `Apple ID` 授权登录？」**
3. **「ChatGPT Plus / Claude Pro / Spotify 到底绑在哪张银行卡自动扣款？换卡或挂失时有哪些订阅必须改绑？」**

**IdentiDeck（身份卡包）** 专注记录「**身份（邮箱 / SIM 卡） ↔ 扣款银行卡 ↔ App 服务 ↔ OAuth 登录链路 ↔ 付费订阅**」的清晰双链路图谱，在类型层与运行时严格禁止保存任何密码、完整卡号或 CVV/PIN（零密码 & 零敏感卡密策略），默认演示数据全面本地化为纯正马来西亚 **`MYR`** 计价体系。

---

### 核心亮点

- **125 / 125 本地高清真标与 1:1 真实实体卡面（离线零 404）**
  - **52 / 52 真实银行 & 18 家数字银行**：覆盖马来西亚 30 家（含全部 5 家 BNM 持牌数字银行 `GXBank / AEON Bank / Boost Bank / Ryt Bank / KAF Digital Bank`）+ 13 家国际/新加坡银行 + 9 家中国主流银行；内置 **52 个官方高清 Logo** 与 **52 张 1:1 真实实体银行卡面**，支持 3D 倾斜反光、Wise / KAF / Bank Rakyat 盲文缺口与 GXBank 彩边。
  - **21 / 21 邮箱与 5G SIM 真实官方图标**：覆盖 11 家 1:1 三合一实体 5G USIM（`Maxis / Hotlink / CelcomDigi / U Mobile / Unifi / Yes 5G / Tune Talk / Singtel / 中国三大运营商`）与 10 家主流邮箱；邮箱虚拟卡采用 **Apple Card 阳极氧化钛金属工艺**（微噪点纹理 + `0.5px` 顶部斜向高光边 + 激光防伪同心纹）。
- **Editorial Calm 克制高级感 & 6 大微机械交互体系**
  - **1. 光学焦距刻度尺（`OpticalFocusRuler`）**：参考苹果相机与徕卡镜头，高斯曲线动态拉长点亮中心刻度，两端柔滑羽化，支持拖拽/点击切卡。
  - **2. 机械 3D 翻页牌（`SplitFlapValue`）**：切换卡包时月度金额（如 `MYR 189.80`）上下独立翻板带阴影折落，配合 `65ms` 交错节奏。
  - **3. 3D 卡片栈无限洗牌**：桌面 3D 立体卡堆支持景深层叠、`@dnd-kit` 拖拽排序与「切卡」弧线洗牌绕回栈底。
  - **4. 上下文选区悬浮胶囊（`SelectionFloatCapsule`）**：平时 100% 隐形零噪音，拖选任意账号或备注文字即刻弹簧浮现丝绒黑操作条（一键 `复制` / `搜索`）。
  - **5. 瑞士 270° 60 刻度精密旋钮表盘（`SwissPrecisionDial`）**：收纳于「订阅支出总览」弹窗内，60 条放射细刻度随悬停银行卡占比实时跳动。
  - **6. 可变字体字重光波（`VariableWeightWave`）**：基于 `Inter:wght@200..800` 可变字重轴，在开场遮罩动画与品牌标题悬停时零霓虹纯净呼吸。
- **独立液态玻璃「52 银行与身份资产图鉴」& 全链路丝滑动效**
  - 保留极致安静的主卡包留白，将 **18 家真实 Logo 无缝 GPU 跑马灯** 与 **10 张无遮挡真实实体银行卡横向画廊** 收纳于独立液态玻璃抽屉（点顶栏 `52 银行生态` 或页脚入口即开）。
  - 配备 **`clip-path` 遮罩展开开场动效**、**滚动响应式吸顶液态玻璃顶栏与进度条**、**手机端滚动卡片上下文胶囊**、**桌面弹簧悬停快捷菜单**，全站遵循 `prefers-reduced-motion` 无障碍降级。
- **单屏双链路关系图谱（`RelationshipGraph`）+ 179 服务库 + 换号/换卡迁移清单**
  - 同步绘制「登录身份链路」与「银行自动扣款链路」光滑三次贝塞尔曲线，点击任意节点即刻隔离高亮完整路径；内置重复订阅防买错守卫、换号/换卡迁移进度环清单与 `Cmd/Ctrl + K` / `/` Spotlight 极速反查。
- **零信任端到端加密同步**
  - 本地 `IndexedDB` 优先存储 + Workbox 全量离线缓存；浏览器原生 `Web Crypto API` 执行随机 16-byte Salt + `PBKDF2-SHA256`（250,000 次迭代）+ 随机 12-byte IV + `AES-256-GCM` 认证加密，直连个人 **GitHub Private Gist** 或 **Gitee Private Gist**。

---

### 本地开发与校验

```bash
# 1. 安装依赖
npm install

# 2. 启动本地开发服务器
npm run dev

# 3. 严格类型检查 + 34 项单元测试 + 生产 PWA 构建
npm run typecheck
npm run test
npm run build

# 4. 本地预览生产 PWA 构建
npm run preview
```

### iPhone 17 Pro Max 安装全屏 PWA

1. 使用 **iPhone Safari** 打开部署后的 HTTPS 网址（如 Netlify 链接）。
2. 点击底部工具栏 **「分享（Share）」** → **「添加到主屏幕（Add to Home Screen）」** → **「添加」**。
3. 从主屏幕启动 **IdentiDeck**：全屏无地址栏（`display: standalone` + `viewport-fit=cover` 安全区适配），无网状态下依旧毫秒级打开本地卡包。

### 零密码安全边界

- `src/types/vault.ts` 在运行时强制拦截 `password`、`passcode`、`pin`、`secret`、`private_key`、`cvv`、`cvc`、`cardNumber`、`pan`、`seed_phrase`、`mnemonic` 等 20+ 敏感字段，发现即抛出 `ZeroPasswordPolicyError`。
- 端到端加密口令仅驻留于内存 React 状态中，**永不写入 `localStorage` / `IndexedDB` 或上传云端**。
- 所有同步请求仅在用户主动触发时直连 `api.github.com` 或 `gitee.com`，无任何第三方服务器中转。

---

## 🇬🇧 English

### What Problem Does It Solve?

Password managers store credentials, yet rarely answer these three everyday questions in one second:
1. **"Which apps and websites are registered under this email address or my `+60` SIM number?"**
2. **"Did I sign up directly with email, or via `Sign in with Google` / `Apple ID` OAuth?"**
3. **"Which bank card is auto-debiting ChatGPT Plus, Claude Pro, or Spotify — and what must I update if I replace or lose that card?"**

**IdentiDeck** maps your complete dual-link graph — **Identities (Email / 5G SIM) ↔ Billing Bank Cards ↔ Bound Apps ↔ OAuth Chains ↔ Paid Subscriptions** — while enforcing a strict compile-time & runtime **Zero-Password & Zero-Card-Secret Policy** (no passwords, no full PANs, no CVV/PIN ever stored), localized cleanly in **Malaysia `MYR`** by default.

---

### Key Highlights

- **125 / 125 Bundled Official Logos & 1:1 Physical Card Artworks (Offline-Ready, Zero 404s)**
  - **52 / 52 Real Banks & 18 Digital Banks**: 30 Malaysian banks (including all 5 BNM-licensed digital banks: `GXBank`, `AEON Bank`, `Boost Bank`, `Ryt Bank`, `KAF Digital Bank`), 13 Global/Singapore banks, and 9 major Chinese banks — featuring **52 bundled official logos** and **52 real 1:1 physical bank card artworks**.
  - **21 / 21 Official Email & 5G SIM Marks**: 11 authentic Triple-Cut 5G USIM cards + 10 email providers styled with **Apple Card anodized titanium craft** (SVG micro-grain, `0.5px` angled specular rim, laser-etched guilloché).
- **Editorial Calm Craft & 6 Micro-Mechanical Interactions**
  - **Optical Focus Ruler**: Leica / Apple Camera Gaussian-illuminated hairline tick scale with feathered edges for scrubbing cards on both Desktop & iPhone.
  - **3D Mechanical Split-Flap Counter**: Changing spend digits fold cleanly with top/bottom flaps and `65ms` stagger.
  - **3D Card Stack Infinite Shuffle**: Depth-layered Desktop stack with tilted arc shuffle cycling + `@dnd-kit` drag sorting.
  - **Contextual Selection Float Capsule**: Invisible until text is highlighted — springs a velvet-black `Copy / Search` toolbar above the selection with zero layout shift.
  - **Swiss 270° 60-Tick Precision Dial**: Lives cleanly inside the Subscription Overview Modal, dynamically illuminating per-bank spend shares on hover.
  - **Variable Font `wght` Wave**: Powered by `Inter:wght@200..800` for pure neon-free typographic weight ripples on the Intro reveal and TopBar brand hover.
- **Liquid Glass Ecosystem Atlas & Refined Motion System**
  - Main Wallet stays calm and breathable while the **GPU Real-Logo Marquee** and **10-Card Physical Bank Gallery** live inside a dedicated Liquid Glass sheet (`EcosystemAtlasModal`).
  - Includes a **`clip-path` mask reveal intro**, **scroll-reactive sticky glass header & monochrome progress hairline**, **iPhone scrolled card context pill**, and **Desktop spring hover quick-jump menu** — all respecting `prefers-reduced-motion`.
- **Single-Screen Dual-Link Relationship Graph + 179 Curated Services + Zero-Trust E2EE Sync**
  - Real-time cubic Bézier login & billing curves with tap-to-isolate focus, duplicate subscription guard, swap-SIM / card-replacement checklist (`MigrationDrawer`), `Cmd/Ctrl + K` Spotlight search, and native Web Crypto `PBKDF2-SHA256` (250k) + `AES-256-GCM` sync to GitHub / Gitee Private Gists.

---

### Tech Stack / 技术栈

| Layer / 层级 | Stack / 选型 |
| :--- | :--- |
| Frontend / 前端框架 | React 19 + TypeScript (Strict) + Vite 6 |
| Styling & Motion / 样式与动效 | Tailwind CSS v4 (`@tailwindcss/vite`) + Framer Motion + `lucide-react` |
| State & Offline / 状态与离线存储 | Zustand + `idb` (IndexedDB w/ `localStorage` fallback) + `vite-plugin-pwa` (Workbox) |
| Drag & Drop / 拖拽交互 | `@dnd-kit/core` + `@dnd-kit/sortable` |
| Crypto & Sync / 加密与同步 | Native Web Crypto API (`PBKDF2-SHA256` + `AES-256-GCM`) + GitHub / Gitee Gist REST API |
| QA & Hosting / 测试与部署 | Vitest (34/34 unit tests) + Netlify (`netlify.toml` SPA & PWA headers preconfigured) |

---

### Local Development / Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Start local dev server
npm run dev

# 3. Strict typecheck + unit tests + production PWA build
npm run typecheck
npm run test
npm run build

# 4. Preview production PWA build locally
npm run preview
```

### Install as Fullscreen PWA on iPhone 17 Pro Max

1. Open your deployed HTTPS URL (e.g., Netlify) in **iPhone Safari**.
2. Tap **Share** → **Add to Home Screen** → **Add**.
3. Launch **IdentiDeck** from your Home Screen for an edge-to-edge standalone experience with full offline support.

### Zero-Password Security Model

- `src/types/vault.ts` blocks 20+ sensitive fields (`password`, `passcode`, `pin`, `secret`, `private_key`, `cvv`, `cvc`, `cardNumber`, `pan`, `seed_phrase`, `mnemonic`, etc.) at runtime with `ZeroPasswordPolicyError`.
- Your E2EE sync passphrase lives strictly in React memory and is **never persisted** to `localStorage`, `IndexedDB`, or any remote server.
- All sync requests communicate directly with `api.github.com` or `gitee.com` only when explicitly initiated by the user.
