# IdentiDeck（身份卡包）项目交接文档

> 最后更新：2026-12-03（主分支最新功能与 GitHub README / 实拍截图已全量同步）

## 1. 项目概览
- **路径**：`c:\Users\User\OneDrive\Desktop\hi\Projects\Web\identideck`
- **GitHub 仓库**：`https://github.com/BANANAROCKET12345/identideck.git`（分支 `main`）
- **技术栈**：React 19 + TypeScript (Strict) + Vite 6 + Tailwind CSS v4 + Framer Motion + Zustand + `@dnd-kit` + `vite-plugin-pwa` (Workbox) + Web Crypto API (`AES-256-GCM` / `PBKDF2-SHA256` 250k)
- **核心边界**：零密码策略（`ZeroPasswordPolicyError` 拦截 20+ 敏感字段）、本地 `IndexedDB` 优先、纯正马来西亚 `MYR` 默认演示数据（Gmail `MYR 189.80/月`、Maybank `MYR 201.70/月`、GXBank `MYR 20.80/月`、总计 `MYR 222.50/月`）、`prefers-reduced-motion` 无障碍降级、125/125 本地真实 WebP 资产（52/52 银行真标 + 52/52 实体银行卡面 + 21/21 邮箱与 5G SIM 真标）。

## 2. 最新架构与视觉工艺（Apple Wallet × Linear × Leica）
- **主界面去营销化（Editorial Calm）**：
  - 将 18 家真实 Logo 无缝 GPU 跑马灯与 10 张实体银行卡横向画廊抽离至独立液态玻璃抽屉 [EcosystemAtlasModal.tsx](file:///c:/Users/User/OneDrive/Desktop/hi/Projects/Web/identideck/src/components/EcosystemAtlasModal.tsx)，通过顶栏 `52 银行生态`、设置菜单或页脚入口打开，主卡包保持干净留白。
  - 全站骨架单色钛金属化（[WalletDeck.tsx](file:///c:/Users/User/OneDrive/Desktop/hi/Projects/Web/identideck/src/components/WalletDeck.tsx)、[Sidebar.tsx](file:///c:/Users/User/OneDrive/Desktop/hi/Projects/Web/identideck/src/components/Sidebar.tsx)、[TopBar.tsx](file:///c:/Users/User/OneDrive/Desktop/hi/Projects/Web/identideck/src/components/TopBar.tsx)、[RelationshipGraph.tsx](file:///c:/Users/User/OneDrive/Desktop/hi/Projects/Web/identideck/src/components/RelationshipGraph.tsx)），暗色去刺眼纯白实心块，将色彩聚焦在真实银行卡面与 App 官方图标上。
  - 虚拟邮箱卡升级为 **Apple Card 阳极氧化钛金属质感**（[IdentityCardVisual.tsx](file:///c:/Users/User/OneDrive/Desktop/hi/Projects/Web/identideck/src/components/IdentityCardVisual.tsx)）。
- **6 大微机械交互组件**（[MicroMechanical.tsx](file:///c:/Users/User/OneDrive/Desktop/hi/Projects/Web/identideck/src/components/MicroMechanical.tsx) + [index.css](file:///c:/Users/User/OneDrive/Desktop/hi/Projects/Web/identideck/src/index.css)）：
  1. `OpticalFocusRuler`：桌面卡堆与手机横向滑卡下方的高斯曲线徕卡光学焦距刻度尺。
  2. `SplitFlapValue`：月度金额机械 3D 翻页牌（带隐形基线锚点与 `65ms` 交错折落）。
  3. 桌面 3D 卡片栈无限洗牌弧线动画（`identideck-card-shuffle-arc` + `deck-shuffle-next-btn`）。
  4. `SelectionFloatCapsule`：全局选区悬浮丝绒黑胶囊（`复制` / `搜索` 并直传 `CommandSearchModal`）。
  5. `SwissPrecisionDial`：收纳在 [SubscriptionOverviewModal.tsx](file:///c:/Users/User/OneDrive/Desktop/hi/Projects/Web/identideck/src/components/SubscriptionOverviewModal.tsx) 内的 270° 60 刻度瑞士精密旋钮表盘。
  6. `VariableWeightWave`：基于 `Inter:wght@200..800` 的零霓虹可变字体字重光波（[VibeCodingIntro.tsx](file:///c:/Users/User/OneDrive/Desktop/hi/Projects/Web/identideck/src/components/VibeCodingIntro.tsx) 与 [TopBar.tsx](file:///c:/Users/User/OneDrive/Desktop/hi/Projects/Web/identideck/src/components/TopBar.tsx)）。
- **开场遮罩展开 + 吸顶液态玻璃导航 + 悬停快捷菜单**：
  - [VibeCodingIntro.tsx](file:///c:/Users/User/OneDrive/Desktop/hi/Projects/Web/identideck/src/components/VibeCodingIntro.tsx) 支持 Beat 3 `clip-path` 遮罩展开与 Beat 4 卷帘离场（支持 `?intro=1` 重播）。
  - [TopBar.tsx](file:///c:/Users/User/OneDrive/Desktop/hi/Projects/Web/identideck/src/components/TopBar.tsx) 支持滚动液态玻璃抬升、`1.5px` 液态银阅读进度条、手机端滚动卡包上下文胶囊（点击丝滑回顶）与桌面非重复双入口悬停菜单（`速切卡片` / `52 银行生态`）。

## 3. 验证记录
- `npm run typecheck`：**0 错误**
- `npm run test`：**34 / 34 通过**（[vault.test.ts](file:///c:/Users/User/OneDrive/Desktop/hi/Projects/Web/identideck/src/__tests__/vault.test.ts)）
- `npm run build`：**0 错误**（PWA Workbox 16 项预缓存生成）
- 真浏览器复核：Desktop `1440×900`（深/浅色、生态图鉴、瑞士表盘、关系图谱）与 iPhone 17 Pro Max `430×932`（深/浅色首屏 4 条 App 全部位于底栏之上、手机端关系图谱）全部 `0` Console 报错、`0` HTTP 失败、`0px` 横向溢出。
- GitHub 首页截图目录 `docs/screenshots/` 已全部更新为最新版实拍（6 张 PNG）。

## 4. 常用命令（Windows PowerShell 5.1）
```powershell
Set-Location 'c:\Users\User\OneDrive\Desktop\hi\Projects\Web\identideck'
npm run typecheck; if ($LASTEXITCODE -eq 0) { npm run test }; if ($LASTEXITCODE -eq 0) { npm run build }
npm run preview -- --port 4173 --strictPort --host 127.0.0.1
```
