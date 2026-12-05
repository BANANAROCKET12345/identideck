<div align="center">

# IdentiDeck · 身份卡包

**记录"哪个邮箱 / 手机号注册了哪些 App、用什么方式登录、由哪张卡扣费"的本地优先 PWA**
**A local-first PWA that maps which email / phone number each app is registered with, how you sign in, and which card pays for it**

![React 19](https://img.shields.io/badge/React-19-111113?style=flat-square&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-Strict-111113?style=flat-square&logo=typescript&logoColor=3178C6)
![Vite 6](https://img.shields.io/badge/Vite-6-111113?style=flat-square&logo=vite&logoColor=BD34FE)
![Tailwind CSS v4](https://img.shields.io/badge/Tailwind_CSS-v4-111113?style=flat-square&logo=tailwindcss&logoColor=06B6D4)
![Vitest 48 tests](https://img.shields.io/badge/Vitest-48_tests-111113?style=flat-square)
![License MIT](https://img.shields.io/badge/License-MIT-52525B?style=flat-square)

[**截图 / Screenshots**](#-截图--screenshots) · [**简体中文**](#-简体中文) · [**English**](#-english)

<br />

<img src="docs/screenshots/desktop-wallet-dark.png" alt="IdentiDeck desktop, dark mode" width="100%" />

</div>

---

## 📸 截图 / Screenshots

<table>
  <tr>
    <td align="center" width="50%">
      <img src="docs/screenshots/desktop-wallet-light.png" alt="Desktop, light mode" width="100%" />
      <br /><b>桌面浅色 / Desktop, light</b>
    </td>
    <td align="center" width="50%">
      <img src="docs/screenshots/desktop-graph.png" alt="Relationship graph" width="100%" />
      <br /><b>关系图：登录链路 + 扣款链路 / Relationship graph</b>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="docs/screenshots/desktop-swiss-dial.png" alt="Subscription overview" width="100%" />
      <br /><b>订阅账单总览 / Subscription overview</b>
    </td>
    <td align="center" width="50%">
      <img src="docs/screenshots/desktop-bank-cards.png" alt="Bank and identity atlas" width="100%" />
      <br /><b>银行与身份图鉴 / Bank &amp; identity atlas</b>
    </td>
  </tr>
  <tr>
    <td align="center" colspan="2">
      <img src="docs/screenshots/mobile-iphone-17-pro-max.png" alt="iPhone 17 Pro Max" width="260" />
      <br /><b>iPhone 17 Pro Max (430×932)</b>
    </td>
  </tr>
</table>

---

## 🇨🇳 简体中文

### 解决什么问题

密码管理器存密码，但很难快速回答这三个问题：

1. 我的某个邮箱 / 手机号到底注册了哪些 App？
2. 这个 App 当初是邮箱直接注册，还是用 Google / Apple 授权登录？
3. 哪些订阅绑在哪张银行卡上？换卡或挂失时要改哪些？

IdentiDeck 记录的是**身份（邮箱 / 手机号）→ 登录方式 → App → 付费订阅 → 扣款银行卡**之间的关系。**它不保存任何密码、完整卡号、CVV 或 PIN**，类型层和运行时都会拦截这类字段。默认演示数据以马来西亚 `MYR` 计价。

### 功能

| 功能 | 说明 |
| :--- | :--- |
| 卡包 | 邮箱、手机号（SIM）、银行卡三类身份卡；桌面是可拖拽排序的叠卡，手机是横向滑动 |
| 绑定与订阅 | 从 171 个内置服务中多选添加，也可以自定义；付费订阅记录方案、价格、周期、续费日和扣款卡。批量添加付费 App 时可以每个单独填价格和续费日 |
| 关系图 | 同一屏显示"身份 → App"登录链路和"银行卡 → App"扣款链路，点任意节点可以只看它的完整路径 |
| 订阅账单 | 按卡汇总月支出，显示最近续费 |
| 迁移清单 | 换号或换卡时，逐项勾选需要改绑的服务，进度保存在本地；可以复制成 Markdown |
| 搜索 | `Cmd/Ctrl + K` 或 `/`，按 App、邮箱、卡号后四位反查 |
| 图鉴 | 内置 52 家银行（马来西亚 30、国际/新加坡 13、中国 9）的 logo 和卡面图，以及常见邮箱与运营商图标，共 125 张本地 webp |
| 离线 | PWA，全部静态资源（含 125 张图）预缓存，离线可打开 |
| 隐私模式 | 一键遮盖邮箱、手机号和卡号 |

### 数据与安全（如实说明）

| 项目 | 做法 | 边界 |
| :--- | :--- | :--- |
| 本地存储 | 数据存在浏览器 IndexedDB，并镜像到 localStorage 作为备份 | 本地数据**本身不加密**；它们只是"关系"，不含密码和完整卡号 |
| 云同步 | 可选。浏览器内用 `PBKDF2-SHA256`（25 万次迭代）派生密钥，`AES-256-GCM` 加密后，上传到你自己的 GitHub 或 Gitee **私有 Gist** | 服务器只能看到密文。同步口令只在内存里，不保存；忘记口令就无法解密云端数据 |
| 同步冲突 | 以数据自身的版本时间判断谁变了，不依赖服务器时间或设备时钟；两边都改过时会让你选择保留哪一份；拉取前会先保存本地快照 | 不做字段级自动合并 |
| 同步 Token | 用一把**不可导出**的设备密钥（WebCrypto，只存在 IndexedDB）以 AES-256-GCM 加密后保存，存储里没有明文 | 能防止存储文件被复制后读出 Token；**防不了**页面本身被注入恶意脚本（XSS） |
| 敏感字段 | `password`、`pin`、`cvv`、`cardNumber`、`seed_phrase` 等 20+ 字段在运行时被拦截（`ZeroPasswordPolicyError`） | — |
| 网络 | 只有你主动同步时才会请求 `api.github.com` / `gitee.com`；部分未内置 logo 的服务会从 Google favicon 服务加载图标 | 不经过任何自建服务器 |

### 本地开发

```bash
npm install
npm run dev          # 开发服务器
npm run typecheck    # 类型检查（tsconfig.app.json + tsconfig.node.json）
npm run test         # 48 个测试（加密、同步决策、Token 存储、存储与组件）
npm run build        # 生产构建（含 PWA）
npm run preview      # 预览生产构建
```

### 在 iPhone 上安装

用 Safari 打开部署后的 HTTPS 地址 → 分享 → 添加到主屏幕。从主屏幕启动后全屏显示，离线也能打开。

### 已知局限

- 主 JS 包约 800 kB（gzip 约 234 kB），尚未做代码分割。
- 只支持 MYR / USD / CNY / SGD 四种币种，周期只有月付、年付、买断。
- 数据需要手动录入，没有从邮箱或银行账单自动导入。

---

## 🇬🇧 English

### The problem

Password managers store credentials, but they rarely answer these questions quickly:

1. Which apps are registered under this email address or phone number?
2. Did I sign up with email directly, or with Google / Apple sign-in?
3. Which subscriptions are billed to which card, and what do I need to update if I replace that card?

IdentiDeck records the links between **identities (email / phone) → sign-in method → app → paid subscription → billing card**. **It never stores passwords, full card numbers, CVVs or PINs**; those fields are rejected at the type level and at runtime. Demo data is priced in Malaysian `MYR`.

### Features

| Feature | Details |
| :--- | :--- |
| Wallet | Email, phone (SIM) and bank identity cards: a draggable stack on desktop and a swipe carousel on mobile |
| Bindings & subscriptions | Multi-select from 171 built-in services or add custom ones. Paid subscriptions store plan, price, cycle, renewal day and billing card. Batch-adding paid apps lets you enter each price and renewal day separately |
| Relationship graph | Sign-in links (identity → app) and billing links (card → app) on one screen; tap any node to isolate its path |
| Subscription overview | Monthly spend per card, plus the next renewal |
| Migration checklist | When you change a number or card, tick off each service to re-link. Progress is saved locally and can be copied as Markdown |
| Search | `Cmd/Ctrl + K` or `/`, by app, email or last four card digits |
| Atlas | Logos and card art for 52 banks (30 Malaysia, 13 global/Singapore, 9 China) plus common email and carrier marks: 125 bundled webp files |
| Offline | PWA. All static assets, including the 125 images, are precached |
| Privacy mode | Masks emails, phone numbers and card digits in one tap |

### Data & security

| Area | How it works | Limits |
| :--- | :--- | :--- |
| Local storage | IndexedDB, mirrored to localStorage as a fallback | Local data is **not encrypted**. It holds relationships only, never passwords or full card numbers |
| Cloud sync | Optional. Encrypted in the browser (`PBKDF2-SHA256`, 250k iterations, then `AES-256-GCM`) and stored in your own **private** GitHub or Gitee Gist | The server only sees ciphertext. The passphrase lives in memory only; lose it and the cloud copy cannot be decrypted |
| Conflicts | Decided by the vault's own version timestamp, not server time or device clocks. If both sides changed, you choose which one to keep. A local snapshot is saved before every pull | No field-level auto-merge |
| Sync token | Sealed with AES-256-GCM under a **non-extractable** WebCrypto device key kept only in IndexedDB. No plaintext token in storage | Protects copied storage files; it does **not** protect against script injected into the live page (XSS) |
| Sensitive fields | 20+ fields such as `password`, `pin`, `cvv`, `cardNumber` and `seed_phrase` are rejected at runtime (`ZeroPasswordPolicyError`) | — |
| Network | Requests go to `api.github.com` / `gitee.com` only when you sync. Icons for services without a bundled logo load from Google's favicon service | No self-hosted backend |

### Development

```bash
npm install
npm run dev          # dev server
npm run typecheck    # type-check (tsconfig.app.json + tsconfig.node.json)
npm run test         # 48 tests (crypto, sync decisions, token storage, store, components)
npm run build        # production build incl. PWA
npm run preview      # preview the production build
```

### Known limitations

- The main JS bundle is about 800 kB (about 234 kB gzipped) and is not yet code-split.
- Currencies: MYR, USD, CNY and SGD only. Cycles: monthly, yearly and lifetime.
- All data is entered by hand; there is no import from email or bank statements.

### Tech stack

React 19 · TypeScript (strict) · Vite 6 · Tailwind CSS v4 · Framer Motion · Zustand · idb · @dnd-kit · vite-plugin-pwa (Workbox) · Web Crypto API · Vitest + Testing Library
