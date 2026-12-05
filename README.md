<div align="center">

# IdentiDeck · 身份卡包

**记录"哪个邮箱 / 手机号注册了哪些 App、用什么方式登录、由哪张卡扣费"的本地优先 PWA**
**A local-first PWA that maps which email / phone number each app is registered with, how you sign in, and which card pays for it**

![React 19](https://img.shields.io/badge/React-19-111113?style=flat-square&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-Strict-111113?style=flat-square&logo=typescript&logoColor=3178C6)
![Vite 6](https://img.shields.io/badge/Vite-6-111113?style=flat-square&logo=vite&logoColor=BD34FE)
![Tailwind CSS v4](https://img.shields.io/badge/Tailwind_CSS-v4-111113?style=flat-square&logo=tailwindcss&logoColor=06B6D4)
![Vitest 110 tests](https://img.shields.io/badge/Vitest-110_tests-111113?style=flat-square)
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
| 绑定与订阅 | 从 171 个内置服务中多选添加，也可以自定义；付费订阅记录方案、价格、周期、续费日（年付还有续费月份）和扣款卡。批量添加付费 App 时可以每个单独填价格和续费日 |
| 粘贴识别 | 在"添加 App"里粘贴 App 清单、扣款短信或账单行，本机识别出 App、价格（RM / S$ / US$ / $ / ¥ / 元）、周期和续费日，勾选确认后预填到每个 App；不联网 |
| 关系图 | 同一屏显示"身份 → App"登录链路和"银行卡 → App"扣款链路，点任意节点可以只看它的完整路径 |
| 订阅账单 | 按卡汇总月支出，显示最近续费 |
| 免费试用 | 付费 App 可以记下"免费试用到期日"。试用期内，行上直接显示"试用剩 N 天"（7 天内琥珀、2 天内玫红，和续费同一套颜色），到期后自动回到正常续费日 |
| 续费日历 | 在订阅账单或 `Ctrl/⌘+K`（搜"日历"）导出 `.ics`，导入 Google / Apple / Outlook 日历：每个订阅一条重复日程，扣款前一天 9:00 提醒；试用到期提前 3 天和 1 天提醒。本机生成，不含账号名、卡号和备注 |
| 30 天时间线 | 桌面卡包下方：所有卡未来 30 天的扣款按日期排在一条轴上，点一项跳到对应卡和那一行 |
| 迁移清单 | 换号或换卡时，逐项勾选需要改绑的服务，进度保存在本地；可以复制成 Markdown |
| 搜索 | `Cmd/Ctrl + K` 或 `/`，按 App、邮箱、卡号后四位反查 |
| 快捷键 | `[` `]` 上一张 / 下一张卡，`1-9` 直达，`N` 添加 App，`G` 卡包 ⇄ 关系图，`P` 隐私模式；弹窗打开时单键快捷键不生效，`Esc` 只关最上层 |
| 撤销与恢复 | 删除后 6 秒内可撤销；导入、拉取云端、重置示例数据前会自动存一份快照，可在"备份"里一键恢复 |
| 列表操作 | 应用列表可按默认 / 金额 / 最近续费 / 名称排序（记住选择）；手机上左滑一行露出"编辑 / 删除"，点别处或滚动即收起；桌面右键（或 `Shift+F10`）打开行菜单：复制账号、展开、编辑、在关系图中查看、删除（可撤销） |
| 搜索里的命令 | `Ctrl/⌘+K` 输入"深色""备份""添加""隐私"等即可直接执行操作，中英文关键词都认 |
| 图鉴 | 内置 52 家银行（马来西亚 30、国际/新加坡 13、中国 9）的 logo 和卡面图，以及常见邮箱与运营商图标，共 125 张本地 webp |
| 离线 | PWA，全部静态资源（含 125 张图）预缓存，离线可打开 |
| 隐私模式 | 一键遮盖邮箱、手机号和卡号 |

### 数据与安全（如实说明）

| 项目 | 做法 | 边界 |
| :--- | :--- | :--- |
| 本地存储 | 数据存在 IndexedDB 并镜像到 localStorage；保存前用一把**不可导出**的设备密钥（WebCrypto，只存在 IndexedDB）以 AES-256-GCM 加密，存储里没有明文 | 防的是存储文件被拷走后直接读出；**防不了**页面被注入恶意脚本（XSS），也防不了有人直接用你已解锁的设备打开页面。设备密钥丢失（如清除站点数据）后本地数据无法解开，旧密文会另存一份备份而不是被覆盖 |
| 云同步 | 可选。浏览器内用 `PBKDF2-SHA256`（25 万次迭代）派生密钥，`AES-256-GCM` 加密后，上传到你自己的 GitHub 或 Gitee **私有 Gist** | 服务器只能看到密文。同步口令只在内存里，不保存；忘记口令就无法解密云端数据 |
| 同步冲突 | 以数据自身的版本时间判断谁变了，不依赖服务器时间或设备时钟；两边都改过时会让你选择保留哪一份；拉取前会先保存本地快照 | 不做字段级自动合并 |
| 同步 Token | 用一把**不可导出**的设备密钥（WebCrypto，只存在 IndexedDB）以 AES-256-GCM 加密后保存，存储里没有明文 | 能防止存储文件被复制后读出 Token；**防不了**页面本身被注入恶意脚本（XSS） |
| 敏感字段 | `password`、`pin`、`cvv`、`cardNumber`、`seed_phrase` 等 20+ 字段在运行时被拦截（`ZeroPasswordPolicyError`） | — |
| 导入 | 明文 JSON 导入前会先显示"将替换 X 张卡 / Y 个绑定"并要求确认；未知币种、周期、续费月份会被丢弃 | — |
| 网络 | 只有你主动同步时才会请求 `api.github.com` / `gitee.com`；部分未内置 logo 的服务会从 Google favicon 服务加载图标 | 不经过任何自建服务器 |

### 本地开发

```bash
npm install
npm run dev          # 开发服务器
npm run typecheck    # 类型检查（tsconfig.app.json + tsconfig.node.json）
npm run test         # 110 个测试（加密、同步决策与 store 级同步、Token/本地加密存储、撤销、粘贴识别、弹层、排序/左滑/右键菜单/命令与组件、免费试用、.ics 日历、30 天时间线）
npm run e2e -- --url http://127.0.0.1:4173   # 真浏览器巡检：桌面 + iPhone 17 Pro Max，深浅色（需先 build + preview，使用本机 Chrome，可用 CHROME_PATH 指定）
npm run build        # 生产构建（含 PWA）
npm run preview      # 预览生产构建
```

### 在 iPhone 上安装

用 Safari 打开部署后的 HTTPS 地址 → 分享 → 添加到主屏幕。从主屏幕启动后全屏显示，离线也能打开。

### 已知局限

- 只支持 MYR / USD / CNY / SGD 四种币种，周期只有月付、年付、买断。
- 粘贴识别是基于规则的本地解析，不是 AI；写法太随意的账单行可能认不出，需要手动补。不能直接连接邮箱或银行。
- 震动反馈用的是 Web Vibration API，iPhone 的 Safari 不支持，在 iPhone 上没有震动。
- 年付订阅如果没填续费月份，就不显示倒计时（不知道具体日期，不会假装按月算）。
- 续费日历是一次性导出的文件，不会自动同步：改了价格或续费日要重新导出（同一订阅的日程 UID 不变，日历一般会覆盖旧的）。iPhone 上点导出后需要手动点"添加到日历"。每月 29 / 30 日续费没有各家日历都支持的重复规则，所以写成未来 12 个月的单独日程。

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
| Bindings & subscriptions | Multi-select from 171 built-in services or add custom ones. Paid subscriptions store plan, price, cycle, renewal day (plus month for yearly plans) and billing card. Batch-adding paid apps lets you enter each price and renewal day separately |
| Paste to recognise | In "Add apps", paste a list of apps, receipt texts or statement lines. Apps, prices (RM / S$ / US$ / $ / ¥ / 元), cycles and renewal days are recognised on the device, previewed with checkboxes, then pre-filled per app. No network |
| Relationship graph | Sign-in links (identity → app) and billing links (card → app) on one screen; tap any node to isolate its path |
| Subscription overview | Monthly spend per card, plus the next renewal |
| Free trials | Paid apps can record a free-trial end date. While the trial runs, the row says "Trial Nd" (amber within 7 days, rose within 2, the same scale as renewals); afterwards it falls back to the regular renewal day |
| Renewal calendar | Export an `.ics` from the subscription overview or `Ctrl/⌘+K` ("calendar") for Google / Apple / Outlook: one repeating event per subscription with a 09:00 reminder the day before, and 3-day + 1-day reminders for trial ends. Built on the device; no account names, card numbers or notes |
| 30-day timeline | Desktop, under the wallet: every charge in the next 30 days across all cards on one date axis. Click one to jump to its card and row |
| Migration checklist | When you change a number or card, tick off each service to re-link. Progress is saved locally and can be copied as Markdown |
| Search | `Cmd/Ctrl + K` or `/`, by app, email or last four card digits |
| Shortcuts | `[` `]` previous / next card, `1-9` jump, `N` add apps, `G` wallet ⇄ graph, `P` privacy. Single-key shortcuts are off while a dialog is open; `Esc` closes only the top layer |
| Undo & restore | Deletes can be undone for 6 seconds. Import, cloud pull and demo reset save a snapshot first, restorable from Backup |
| List actions | Sort the app list by default / amount / next renewal / name (remembered). On phones, swipe a row left for Edit / Delete; tap elsewhere or scroll to close. On desktop, right-click (or `Shift+F10`) a row for Copy, Expand, Edit, View in graph, Delete (undoable) |
| Commands in search | In `Ctrl/⌘+K`, type "dark", "backup", "add", "privacy"… to run an action directly; Chinese and English keywords both work |
| Atlas | Logos and card art for 52 banks (30 Malaysia, 13 global/Singapore, 9 China) plus common email and carrier marks: 125 bundled webp files |
| Offline | PWA. All static assets, including the 125 images, are precached |
| Privacy mode | Masks emails, phone numbers and card digits in one tap |

### Data & security

| Area | How it works | Limits |
| :--- | :--- | :--- |
| Local storage | IndexedDB, mirrored to localStorage. Sealed with AES-256-GCM under a **non-extractable** WebCrypto device key kept only in IndexedDB; no plaintext in storage | Protects copied storage files. It does **not** protect against script injected into the live page (XSS) or someone using your unlocked device. If the device key is lost (e.g. site data cleared) local data can't be opened; the old ciphertext is backed up rather than overwritten |
| Cloud sync | Optional. Encrypted in the browser (`PBKDF2-SHA256`, 250k iterations, then `AES-256-GCM`) and stored in your own **private** GitHub or Gitee Gist | The server only sees ciphertext. The passphrase lives in memory only; lose it and the cloud copy cannot be decrypted |
| Conflicts | Decided by the vault's own version timestamp, not server time or device clocks. If both sides changed, you choose which one to keep. A local snapshot is saved before every pull | No field-level auto-merge |
| Sync token | Sealed with AES-256-GCM under a **non-extractable** WebCrypto device key kept only in IndexedDB. No plaintext token in storage | Protects copied storage files; it does **not** protect against script injected into the live page (XSS) |
| Sensitive fields | 20+ fields such as `password`, `pin`, `cvv`, `cardNumber` and `seed_phrase` are rejected at runtime (`ZeroPasswordPolicyError`) | — |
| Import | Plain JSON import shows "replace X cards / Y bindings" and asks first. Unknown currencies, cycles and renewal months are dropped | — |
| Network | Requests go to `api.github.com` / `gitee.com` only when you sync. Icons for services without a bundled logo load from Google's favicon service | No self-hosted backend |

### Development

```bash
npm install
npm run dev          # dev server
npm run typecheck    # type-check (tsconfig.app.json + tsconfig.node.json)
npm run test         # 110 tests (crypto, sync decisions + store-level sync, sealed token/vault storage, undo, paste parser, dialog layers, sort/swipe/context menu/commands, components, free trials, .ics calendar, 30-day timeline)
npm run e2e -- --url http://127.0.0.1:4173   # real-browser tour: desktop + iPhone 17 Pro Max, dark/light (build + preview first; uses local Chrome, override with CHROME_PATH)
npm run build        # production build incl. PWA
npm run preview      # preview the production build
```

### Known limitations

- Currencies: MYR, USD, CNY and SGD only. Cycles: monthly, yearly and lifetime.
- Paste-to-recognise is a rule-based local parser, not AI. Loosely written lines may be missed and need manual entry. There is no direct email or bank connection.
- Haptics use the Web Vibration API, which iPhone Safari does not support.
- Yearly plans without a renewal month show no countdown (the date is unknown, so it is not faked as monthly).
- The renewal calendar is a one-off file, not a live feed: re-export after changing a price or renewal day (event UIDs stay the same, so calendars usually replace the old ones). On iPhone, tap "Add to Calendar" after exporting. Monthly renewals on day 29/30 have no repeat rule every calendar supports, so they are written as the next 12 months of single events.

### Tech stack

React 19 · TypeScript (strict) · Vite 6 · Tailwind CSS v4 · Framer Motion · Zustand · idb · @dnd-kit · vite-plugin-pwa (Workbox) · Web Crypto API · Vitest + Testing Library · playwright-core (real-browser tour)
