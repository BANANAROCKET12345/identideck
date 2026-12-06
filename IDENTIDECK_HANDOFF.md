# IdentiDeck（身份卡包）项目交接文档

> 最后更新：2026-12-06（12-05 的 8 轮迭代已全部合并进 `main` 并推送；README 截图已重拍）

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

## 2.5 2026-12-05 迭代（8 轮，24 个提交，已合并进 `main`）
| 轮次 | 分支（保留作回退点） | 内容 |
|---|---|---|
| 1 | `ui-polish-glass` | 统一毛玻璃系统与体验打磨 |
| 2 | `ui-calm` | 降低视觉噪音：更少字体/颜色/抢眼元素 |
| 3 | `core-fixes` | 同步按 vault 时间戳定版本防误冲突、同步 Token 落盘加密（不可导出设备密钥）、语义色 token、拆分 WalletDeck、批量添加逐 App 价格/续费日、README 重写 |
| 4 | `polish-round-3` | 图谱配色降噪、懒加载与分包、本地库落盘加密、撤销/导入修复、弹层统一层栈（Esc/焦点/滚动锁）、粘贴识别、滑动下划线/列表错峰/触感、组件拆分、e2e 真浏览器巡检脚本、生产环境毛玻璃失效修复 |
| 4.5 | `interactions-round-4` | 列表交互（排序/左滑/右键菜单）、弹层重开与首开卡顿修复 |
| 5 | `color-meaning-round-5` | 颜色只承担含义：品牌支出条、续费紧急度、卡片强调色 |
| 6 | `useful-components-round-6` | 免费试用提醒、.ics 续费日历导出、桌面 30 天时间线 |
| 7 | `bugfix-round-7` | 数据安全、同步与显示类 bug |
| 8 | `mobile-ux-round-8` | 移动端：返回手势先关弹层、触屏 44px 点击区、输入框 16px 防聚焦放大并恢复双指缩放、正确键盘类型、有效期自动补斜杠、搜索弹层"取消"、弹层滚动不穿透、空间不足时菜单向上展开 |

**仍未做 / 已知局限**
- 底部弹层不支持下拉关闭（可用返回手势、关闭按钮、点背景）。
- 只做过 Chrome 模拟 iPhone，未在真机验证 iOS 边缘右滑与键盘遮挡。
- 少数 chip/按钮为 34–36px（高于 WCAG 24px 下限）。
- 弹层开着时刷新，刷新后第一次按返回键可能无反应。

## 3. 验证记录（2026-12-06，合并前于 `mobile-ux-round-8` 复核）
- `npm run typecheck`：**0 错误**
- `npm run test`：**129 / 129 通过**（10 个测试文件，`src/__tests__/`）
- `npm run build`：**0 错误**（PWA 预缓存 150 项）
- `npm run e2e`（[scripts/e2e-tour.mjs](scripts/e2e-tour.mjs)，真 Chrome）：Desktop `1440×900` 与 iPhone 17 Pro Max `430×932@3x`，深/浅色 + 新用户流程，共 **114 屏 0 失败**（无 Console 报错、无请求失败、无横向溢出）；114 张截图已逐屏人工查看。
- `docs/screenshots/` 6 张 README 截图已按最新界面重拍（桌面 2× 像素）。

## 4. 常用命令（Windows PowerShell 5.1）
```powershell
Set-Location 'c:\Users\User\OneDrive\Desktop\hi\Projects\Web\identideck'
npm run typecheck; if ($LASTEXITCODE -eq 0) { npm run test }; if ($LASTEXITCODE -eq 0) { npm run build }
npm run preview -- --port 4173 --strictPort --host 127.0.0.1
```
