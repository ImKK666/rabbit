# 前端工作区重做 —— 双模式、深色外壳、全量 Tailwind

> 状态：**R-69 起实施**。本文是决策记录 + 实施计划，随轮次更新。
> 来源：决策者指定借鉴 Manus 的 Agent 工作区范式，参照
> `Simpleyyt/ai-manus`（Vue 3，双栏 + noVNC 沙箱）、`All-Hands-AI/OpenHands`
> （React，左规划右 Tab：浏览器 / 终端 / Monaco）、`OpenManusWeb`（轻量思维流）、
> `browser-use/web-ui`（动作回放）。
> **只搬交互范式，不搬沙箱**——理由见 §三。
> 红线不变：deck 只能经 kernel 变更；版式几何由代码确定；单一权威写者。

## 一、现状（量出来的，不是印象）

| 项 | 数 |
|---|---|
| Vue 组件 | **208 个 / 36625 行** |
| 样式 | vue 内 `<style>` **约 10949 行** + 独立 scss **818 行**（9 个文件） |
| 设计变量 | `variable.scss` 里 **4 个** |
| Editor | 95 个组件 / 18125 行 |
| 上游 PPTist 代码（Canvas / Toolbar / Thumbnails） | 65 个组件 / 10838 行 |
| 数据驱动的 `:style` 绑定 | 全项目 229 处，其中 `views/components/element/` **90 处** |
| AgentPanel | **单文件 1470 行**，宽 320px（折叠 32px） |

两个判断：

1. **左栏能力已经有了，缺的是形态。** agent 日志已经在渲染 7 种结构化事件 ——
   `reasoning`（思维链，done 后自动收起）、`tool`（调用 + 结果）、`plan`（R-63 策划稿卡）、
   `ask`（R-61 确认闸门）、`asset`（搜图 / 生图三阶段）、`text`（含 R-68 图片）、`status`，
   外加会话列表与**消息级分叉**。Manus 左栏该有的基本都有，只是全挤在 320px 侧栏里，
   而且挤在一个 1470 行的单文件里。
2. **「设计系统」几乎不存在。** 4 个 Sass 变量撑着 11767 行样式。所以全量迁 Tailwind
   不是「替换一套 token」，是**第一次建立一套**——这也是本次重构真正的收益所在，
   比布局改版更重要。

## 二、目标形状：双模式

不是「把编辑器改成 Manus」，是**两种模式各自最优**——生成阶段和精修阶段的注意力本来就不在一处。

```
【对话模式】默认                       【编辑模式】一键切换
┌──┬───────────────┬──────────────┐    ┌──┬──┬─────────┬────┬──┐
│导│               │[画布][大纲]  │    │导│缩│         │属性│Ag│
│航│ 对话 / 思维链  │[素材][导出]  │ ⇄  │航│略│  画布   │栏  │面│
│栏│ 计划步骤       │┌────────────┐│    │栏│图│         │    │板│
│  │ 工具调用折叠   ││  实时画布  ││    │  │  │         │    │  │
│  │ 确认闸门       │└────────────┘│    │  │  │         │    │  │
└──┴───────────────┴──────────────┘    └──┴──┴─────────┴────┴──┘
```

- **对话模式**：agent 在干活时看的。右栏是产物，左栏是过程
- **编辑模式**：人自己精修时看的。就是现在的四栏，但外壳重写过
- 切换是**同一份 deck 的两个视图**，不是两个页面：`slidesStore` / `agentStore` 共用，
  切换不重载、不丢滚动位置、不断 WebSocket

**为什么不做单一双栏**（ai-manus / OpenHands 的形状）：PPT 精修离不开属性面板，
而属性面板需要常驻的横向空间。硬塞进右栏 Tab 会让「改个字号」变成三次点击 ——
Manus 的产物是文件和网页，rabbit 的产物是**需要逐元素调的画布**，这一点不能照抄。

## 三、右栏放什么：为什么不是沙箱

Manus / OpenHands 右栏的三件套是 noVNC 浏览器、终端、代码树。rabbit 的 agent 工具是
`applyLayout` / `setTheme` / 搜图生图 / `reflectRender` —— **它不跑 shell 也不开网页**。
硬做沙箱等于给后端长一层全新能力，而用户在这个产品里想看的是**幻灯片在长出来**，
不是终端在滚。

所以映射如下，四个 Tab 全部由**现有后端事件**驱动，本次**零后端改动**：

| Tab | 内容 | 数据来源（已存在） |
|---|---|---|
| **画布** | 实时预览，agent 改一页动一页 | `slidesStore`，agent 写入经 kernel |
| **大纲** | 页级检查清单：每页目的 / keyMessage / 完成态 | `plan` 事件（R-63 策划稿）+ deck 现状 |
| **素材** | 本轮搜到 / 生成的图，含来源署名 | `asset` 事件（ticket 三阶段） |
| **导出** | 导出前预览与产物下载 | 现有 `useExport` |

将来真要沙箱，右栏按「可插拔视图」设计，加 Tab 不用重构 ——
但那属于**后端路线**（见 04-changes 待完成表的「调研摄入」），不在本次范围。

## 四、Design token：深色外壳 + 浅色画布

### 为什么画布必须是浅色孤岛

幻灯片本身是白底的。整屏深色 + 白色画布，画布会被「裱」出来 ——
这是 Figma / Keynote 的做法。反过来把画布也调暗，等于让用户在一个
**颜色不真实**的环境里调配色，导出后必然翻车。

所以 token 分两层，**画布区不参与主题切换**：

```
外壳（可切主题）              画布（永远真实）
surface / panel / border  ×  slide 区固定白底
text / muted / accent        元素颜色 = deck 数据
```

### 语义层（不是颜色名）

token 一律按**用途**命名，禁止 `gray-800` 这种直接出现在组件里 ——
否则换主题时得逐个文件找。清单落在 `src/configs/theme.ts`，两套主题各一份值：

```
surface.base / surface.raised / surface.sunken     底、浮起、凹陷
border.subtle / border.strong                      分隔、强调
text.primary / text.secondary / text.disabled      正文、次要、失效
accent.default / accent.hover / accent.contrast    主色与其上的文字
state.success / warning / danger / info            语义状态
agent.thinking / agent.tool / agent.plan / agent.ask   日志条目的身份色
```

最后一组是这个产品特有的：**七种事件必须一眼可分**，
而它们的区分度在深浅两套主题下都要成立。

## 五、Tailwind 接入与共存

- **Tailwind 4.3.3**（v4，CSS-first）。用 `@tailwindcss/vite` 插件，**不需要 postcss**
- token 用 v4 的 `@theme` 定义成 CSS 变量；主题切换用 `@custom-variant dark`
  挂 `.dark` 类，不用 `prefers-color-scheme`（要能手动切）
- 与现有 11767 行 Sass **共存**：vite 的 `css.preprocessorOptions.additionalData`
  照旧给 scss 注入变量，Tailwind 走自己的插件管线，两者互不干涉。
  迁完最后一个组件时才移除 `additionalData` 和 `variable.scss`

### `views/components/element/` 不迁

那 90 处 `:style` 是 `left / top / width / height / rotate`，**值来自 deck 数据**，
Tailwind 的原子类对它无能为力（不可能有 `left-[${x}px]` 的静态类）。
硬迁只会把渲染层搞脆，而收益是零。**这一层永久保留内联样式驱动**，
Tailwind 只管它外面的容器、外壳、面板、控件。

这条要写进注释，否则以后会有人「顺手补齐」。

## 六、组件分层

```
src/views/Workspace/         新增 · 对话模式外壳
  NavRail.vue                常驻窄导航（文稿 + 会话，可折叠）
  ChatColumn.vue             对话栏
  ArtifactPane.vue           右栏 Tab 容器
  artifacts/                 画布 / 大纲 / 素材 / 导出四个视图
src/components/agent/        新增 · 日志条目组件（两种模式共用）
  LogText / LogTool / LogReasoning / LogPlan / LogAsk / LogAsset / LogStatus
src/views/Editor/            现有 · 编辑模式，逐轮迁移
```

**日志条目组件必须是共用的，不能复制一份给对话模式** —— 否则两套渲染并存，
改一边忘一边（`assetIngest` 提取时踩过的同一个坑：「复制一份以后只会改一边」）。

**这件事排在 R-70，R-69 不做。** 理由不是省事：`AgentPanel` 的 157 行渲染模板
带一套分组折叠逻辑（`groupStartOf` / `isGroupOpen` / `expandedEntries`），
条目与分组是耦合的，拆它属于 UI 接线改动 —— 而 R-68 刚用四个 bug 证明
这类坑**只在浏览器里现形**，类型检查和单测全都拦不住。

所以顺序是：R-69 先把新外壳和判据立起来、对话栏**原样嵌**现有面板
（一行都不改它），R-70 带着截图基线拆。中间这一轮里对话栏是能用的，
只是长得还是老样子。

## 七、判据：前端重构怎么机器判

样式迁移最典型的失败是**「看着像做完了」**。五道判据，全部机器可判：

### 1. token 契约（纯函数，vitest）

`configs/theme.ts` 的语义 token 清单是权威。断言：两套主题的键集合**完全一致**、
每个值是合法颜色、没有组件直接引用非语义色。
**负对照**：删掉 dark 里的一个键 → 必须红。

### 2. 对比度（纯函数，vitest）

按 WCAG 相对亮度算前景 / 背景配对的对比度：正文 ≥ 4.5、大字与边框 ≥ 3.0。
七种 agent 事件的身份色在**两套主题下**都要过。
**负对照**：把 `text.secondary` 调到接近底色 → 必须红。

这条特别重要：深色主题最常见的翻车就是「次要文字看不清」，而它在设计稿里看着没事。

### 3. 模式状态机（store 测试）

`workspaceMode` 的切换、持久化、非法值回落；切换时 deck / 会话 / WebSocket **不重建**。
**负对照**：让切换清空 `activeConversationId` → 必须红。

### 4. 迁移进度计量（`npm run style-audit`）

第 1 条工作方式：**看不出来就先做一个看它的方式**。脚本输出「还有多少 vue 带
`<style>`、多少行、按目录分布」，每轮把数字记进 04-changes。

**R-69 立的基线**（`npm run style-audit -- --by-dir`）：

```
vue 组件总数        216
其中还带 <style>    192  (88.9%)
这些 <style> 的行数  10582
独立 .scss 文件      9 个 / 827 行
待迁总行数          11409
```

大头是 `src/views/Editor` 5100 行、`src/components` 1636 行、
`src/views/components` 1443 行。终点是 0（R-75）。

没有这个脚本，「迁移进度」就只能靠感觉，而感觉一定是偏乐观的。

### 5. 关键界面截图（`npm run ui-shots`）—— **R-70 建**

照抄 `shoot-layout-sheet.mjs` / `render-probe.mjs` 那套无头浏览器截图：
两种模式 × 两套主题各截一张，尺寸与关键元素位置做断言，图留档人工扫一眼。
**类型检查和单测都证明不了「界面没被改坏」**，R-68 那四个只在浏览器里现形的 bug
就是证据。

**为什么不在 R-69 建**：截图判据的价值全在「基线 → 对比」上，而 R-69 的界面
是刚长出来的，拿它当基线等于把「第一版长什么样」固定成正确答案。
R-70 要拆 `AgentPanel`，那时才有真正需要保护的东西 —— 判据跟着被保护的对象走。

## 八、分轮

| 轮 | 内容 | 验收 |
|---|---|---|
| **R-69** ✅ | 本文档 + Tailwind 接入 + token 体系 + 双模式外壳 + 常驻导航 + 四个产物 Tab + style-audit | 判据 1~4 建立（92 条）；基线 11409 行 |
| R-70 | 拆 `AgentPanel` 成共用日志组件 + 截图判据（判据 5）+ 素材库接真端点 | style-audit 数字下降；截图基线建立 |
| R-71 | 编辑模式重写：Toolbar / Thumbnails 迁 Tailwind（`src/views/Editor` 5100 行的大头）；去掉 `ChatColumn` 的浅色孤岛过渡层 | style-audit 数字下降 |
| R-72 | Canvas 外壳 + `components/` 公共组件迁移 | 同上 |
| R-73 | Settings / Auth / DeckList 迁移 | 同上 |
| R-74 | Mobile + Screen 放映迁移 | 同上 |
| R-75 | 收口：删 `variable.scss`、移除 `additionalData`、Sass 依赖退役 | style-audit **归零** |

**每轮独立可验收、独立可回退。** 中途叫停不会留下半个界面。

## 九、风险

| 风险 | 处置 |
|---|---|
| 迁移中途视觉断裂（一半深色一半浅色） | 未迁组件外面包一层「浅色孤岛」容器，视觉上归入画布区 |
| 208 个组件迁完之前老代码没人维护 | style-audit 每轮记数，谁也赖不掉 |
| 与 PPTist 上游彻底分道 | **已确认接受**（决策者选「全部可动」）。`refs/PPTist` 从此只是历史参考 |
| 深色下 agent 七种事件的身份色糊成一团 | 判据 2 覆盖；且身份色不只靠色相，同时用左边框 + 图标区分 |
| Tailwind 原子类与现有紧凑写法风格冲突 | lint 本来就不在闸门里（HEAD 自身 127 errors），不新增约束，但**不许把 lint --fix 跑在全仓库上** |
