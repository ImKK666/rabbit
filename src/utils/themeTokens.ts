/**
 * R-69 · design token 的解析与对比度计算（docs/17-frontend-workspace.md §七）
 *
 * `assets/styles/theme.css` 是 token 的**唯一权威**。这里只提供读它和判它的纯函数 ——
 * 值绝不在 TS 里再写一份，否则以后只会改一边。
 *
 * 纯函数、零依赖：判据要能在 vitest 里裸跑。
 */

/** 一套主题：token 名（不含 `--` 前缀）→ 值 */
export type TokenMap = Record<string, string>

/** 剥掉块注释。注释里出现 `--color-xxx` 是常事，不剥会被当成定义收进去 */
export const stripComments = (css: string): string => css.replace(/\/\*[\s\S]*?\*\//g, '')

/**
 * 取出某个块里的自定义属性。
 *
 * `selector` 是块的开头（`@theme` / `.dark`）。块内不允许嵌套花括号 ——
 * token 定义本来就是平的，真嵌套了应该改写法而不是让解析器变复杂。
 *
 * **只认行首的选择器 + 紧跟的 `{`**，不是随便 `indexOf`。第一版用的是
 * `indexOf('.dark')`，命中的却是 `@custom-variant dark (&:where(.dark, .dark *))`
 * 那一行，于是往后找到的 `{` 是 `@theme` 的 —— 两套主题解析成同一份，
 * 「键集合一致」永远绿，而深色下的值全是浅色的。判据自己抓出来的。
 */
export const parseTokenBlock = (css: string, selector: string): TokenMap => {
  const clean = stripComments(css)
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const found = clean.match(new RegExp(`(?:^|\\n)\\s*${escaped}\\s*\\{`))
  if (!found || found.index === undefined) return {}

  const open = clean.indexOf('{', found.index)
  const close = clean.indexOf('}', open)
  if (open < 0 || close < 0) return {}

  const body = clean.slice(open + 1, close)
  const out: TokenMap = {}

  for (const line of body.split(';')) {
    const m = line.match(/--([\w-]+)\s*:\s*(.+)/)
    if (m) out[m[1]] = m[2].trim().replace(/\s+/g, ' ')
  }

  return out
}

/** 只要颜色 token（`color-` 前缀），圆角字体那些不参与对比度判定 */
export const colorTokens = (tokens: TokenMap): TokenMap =>
  Object.fromEntries(Object.entries(tokens).filter(([k]) => k.startsWith('color-')))

/**
 * `#rgb` / `#rrggbb` → [r, g, b]。不认的返回 null，交给调用方当作非法值报出来。
 *
 * 收 `undefined` 也要能走 —— token 少一个键时判据会取到 undefined，
 * 那时该让「键集合一致」那条干净地报出来，而不是在这里抛 TypeError
 * 把真正的失败埋进一堆栈里。
 */
export const parseHex = (value: string | undefined): [number, number, number] | null => {
  const m = value?.trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i)
  if (!m) return null

  const hex = m[1].length === 3 ? m[1].split('').map(c => c + c).join('') : m[1]
  return [
    parseInt(hex.slice(0, 2), 16),
    parseInt(hex.slice(2, 4), 16),
    parseInt(hex.slice(4, 6), 16),
  ]
}

/** WCAG 2.1 相对亮度 */
export const relativeLuminance = (rgb: [number, number, number]): number => {
  const [r, g, b] = rgb.map(c => {
    const s = c / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/**
 * WCAG 对比度，1 ~ 21。传进来的不是合法颜色时返回 0 ——
 * **不抛异常**：判据里 0 会直接把断言判红，比抛异常更容易看出是哪一对出的事。
 */
export const contrastRatio = (fg: string | undefined, bg: string | undefined): number => {
  const a = parseHex(fg)
  const b = parseHex(bg)
  if (!a || !b) return 0

  const la = relativeLuminance(a)
  const lb = relativeLuminance(b)
  const [hi, lo] = la > lb ? [la, lb] : [lb, la]
  return (hi + 0.05) / (lo + 0.05)
}

/**
 * 必须达到正文门槛（4.5:1）的前景 / 背景配对。
 *
 * 「哪些组合真的会同时出现」是设计契约，只能人来定 —— 所以列在这里，
 * 而不是让判据去笛卡尔积所有 token（那样会为一堆永远不会相邻的组合白报错）。
 */
export const TEXT_PAIRS: [fg: string, bg: string][] = [
  ['color-ink-primary', 'color-surface-base'],
  ['color-ink-primary', 'color-surface-raised'],
  ['color-ink-secondary', 'color-surface-base'],
  ['color-ink-secondary', 'color-surface-raised'],
  ['color-ink-muted', 'color-surface-base'],
  ['color-ink-muted', 'color-surface-raised'],
  ['color-accent-default', 'color-surface-base'],
  ['color-accent-contrast', 'color-accent-default'],
  ['color-state-success', 'color-surface-base'],
  ['color-state-warning', 'color-surface-base'],
  ['color-state-danger', 'color-surface-base'],
  ['color-state-info', 'color-surface-base'],
  // agent 七种事件的身份色都渲染在浮起的面板上
  ['color-agent-text', 'color-surface-raised'],
  ['color-agent-reasoning', 'color-surface-raised'],
  ['color-agent-tool', 'color-surface-raised'],
  ['color-agent-plan', 'color-surface-raised'],
  ['color-agent-ask', 'color-surface-raised'],
  ['color-agent-asset', 'color-surface-raised'],
  ['color-agent-status', 'color-surface-raised'],
]

/**
 * 只需达到非文本门槛（3:1）的配对：失效态文字与强调边框。
 *
 * `border-subtle` **刻意不在这里** —— 它是细分隔线，WCAG 的 3:1 是给
 * 「UI 组件边界与状态指示」定的，拿它卡分隔线会逼出一堆过重的线条。
 */
export const NON_TEXT_PAIRS: [fg: string, bg: string][] = [
  ['color-ink-disabled', 'color-surface-base'],
  ['color-line-strong', 'color-surface-base'],
  ['color-line-strong', 'color-surface-raised'],
]

export const TEXT_MIN = 4.5
export const NON_TEXT_MIN = 3
