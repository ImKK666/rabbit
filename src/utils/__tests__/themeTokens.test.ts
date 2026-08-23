/**
 * R-69 · design token 的判据（docs/17-frontend-workspace.md §七-1、§七-2）
 *
 * 守两件事：
 * 1. **两套主题的 token 键集合完全一致** —— 少一个键，深色下那处就会回落成浅色值，
 *    表现是「深色界面里突然一块白」，而且只在切到深色时才看得见
 * 2. **对比度达标** —— 深色主题最常见的翻车是「次要文字看不清」，
 *    它在设计稿里看着没事，只有算出来才知道
 *
 * 测试直接读 `theme.css` 那个唯一权威，不在这里复制一份值。
 */

import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import {
  stripComments, parseTokenBlock, colorTokens, parseHex,
  relativeLuminance, contrastRatio,
  TEXT_PAIRS, NON_TEXT_PAIRS, TEXT_MIN, NON_TEXT_MIN,
} from '../themeTokens'

const css = readFileSync(
  fileURLToPath(new URL('../../assets/styles/theme.css', import.meta.url)),
  'utf-8',
)

const light = colorTokens(parseTokenBlock(css, '@theme'))
const dark = colorTokens(parseTokenBlock(css, '.dark'))

describe('解析', () => {
  it('剥掉注释，注释里的 --color- 不算定义', () => {
    const out = parseTokenBlock('@theme { /* --color-fake: red; */ --color-real: #fff; }', '@theme')
    expect(out['color-fake']).toBeUndefined()
    expect(out['color-real']).toBe('#fff')
  })

  it('找不到块时给空表，不抛', () => {
    expect(() => parseTokenBlock('body { color: red }', '@theme')).not.toThrow()
    expect(parseTokenBlock('body { color: red }', '@theme')).toEqual({})
  })

  /**
   * 固定住第一版的坏行为：`indexOf('.dark')` 会命中 `@custom-variant` 那行里的
   * `.dark`，于是往后找到的 `{` 是 `@theme` 的，两套主题解析成同一份。
   * 这条红了就说明有人把匹配改回了宽松写法。
   */
  it('.dark 不会被 @custom-variant 那行里的 .dark 骗走', () => {
    const sample = [
      '@custom-variant dark (&:where(.dark, .dark *));',
      '@theme { --color-x: #111111; }',
      '.dark { --color-x: #eeeeee; }',
    ].join('\n')

    expect(parseTokenBlock(sample, '.dark')['color-x']).toBe('#eeeeee')
    expect(parseTokenBlock(sample, '@theme')['color-x']).toBe('#111111')
  })

  it('只留 color- 前缀的 token', () => {
    const out = colorTokens({ 'color-a': '#fff', 'radius-sm': '2px' })
    expect(out).toEqual({ 'color-a': '#fff' })
  })

  it('stripComments 不吃掉正常内容', () => {
    expect(stripComments('a /* x */ b')).toBe('a  b')
  })
})

describe('对比度计算', () => {
  it('黑白是 21:1', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 1)
  })

  it('同色是 1:1', () => {
    expect(contrastRatio('#7f7f7f', '#7f7f7f')).toBeCloseTo(1, 5)
  })

  it('与前后顺序无关', () => {
    expect(contrastRatio('#123456', '#abcdef')).toBeCloseTo(contrastRatio('#abcdef', '#123456'), 6)
  })

  it('三位简写等同于六位', () => {
    expect(parseHex('#fff')).toEqual(parseHex('#ffffff'))
  })

  it('非法颜色返回 0 而不是抛异常 —— 0 会把断言判红，比异常更容易定位', () => {
    expect(contrastRatio('var(--x)', '#fff')).toBe(0)
    expect(parseHex('rgb(1,2,3)')).toBeNull()
  })

  it('相对亮度：白 1、黑 0', () => {
    expect(relativeLuminance([255, 255, 255])).toBeCloseTo(1, 6)
    expect(relativeLuminance([0, 0, 0])).toBeCloseTo(0, 6)
  })
})

describe('token 契约', () => {
  it('两套主题都解析到了 token', () => {
    expect(Object.keys(light).length).toBeGreaterThan(20)
    expect(Object.keys(dark).length).toBeGreaterThan(20)
  })

  // 少一个键 = 深色下那处回落成浅色值 = 深色界面里突然一块白
  it('深浅两套的颜色 token 键集合完全一致', () => {
    expect(Object.keys(dark).sort()).toEqual(Object.keys(light).sort())
  })

  /**
   * 安全网：解析器要是把同一个块读了两遍，上面那条「键集合一致」永远绿，
   * 而对比度也会拿浅色的值去冒充深色测一遍 —— 全绿，且全是假的。
   * 所以必须有一条盯着「两套值真的不一样」。
   */
  it('深浅两套的值必须真的不同 —— 防解析器把同一个块读两遍', () => {
    const differing = Object.keys(light).filter(k => light[k] !== dark[k])
    expect(differing.length).toBeGreaterThan(Object.keys(light).length / 2)
    expect(light['color-surface-base']).not.toBe(dark['color-surface-base'])
    expect(light['color-ink-primary']).not.toBe(dark['color-ink-primary'])
  })

  it('每个值都是合法的 hex 颜色', () => {
    for (const [name, value] of [...Object.entries(light), ...Object.entries(dark)]) {
      expect(parseHex(value), `${name} = ${value}`).not.toBeNull()
    }
  })

  it('七种 agent 事件身份色齐全', () => {
    const agents = Object.keys(light).filter(k => k.startsWith('color-agent-'))
    expect(agents.sort()).toEqual([
      'color-agent-ask', 'color-agent-asset', 'color-agent-plan',
      'color-agent-reasoning', 'color-agent-status', 'color-agent-text',
      'color-agent-tool',
    ])
  })
})

describe.each([['浅色', light], ['深色', dark]])('%s 主题的对比度', (_name, tokens) => {
  it.each(TEXT_PAIRS)('%s 在 %s 上达到正文门槛 4.5', (fg, bg) => {
    const ratio = contrastRatio(tokens[fg], tokens[bg])
    expect(ratio, `${fg}(${tokens[fg]}) on ${bg}(${tokens[bg]}) = ${ratio.toFixed(2)}`)
      .toBeGreaterThanOrEqual(TEXT_MIN)
  })

  it.each(NON_TEXT_PAIRS)('%s 在 %s 上达到非文本门槛 3', (fg, bg) => {
    const ratio = contrastRatio(tokens[fg], tokens[bg])
    expect(ratio, `${fg}(${tokens[fg]}) on ${bg}(${tokens[bg]}) = ${ratio.toFixed(2)}`)
      .toBeGreaterThanOrEqual(NON_TEXT_MIN)
  })
})
