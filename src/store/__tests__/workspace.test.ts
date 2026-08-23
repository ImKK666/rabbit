/**
 * R-69 · 工作区状态机的判据（docs/17-frontend-workspace.md §七-3）
 *
 * 守两件事：
 * 1. **存储里的垃圾不能把工作区变成空白** —— 读回来的东西一律不可信
 * 2. **切模式不能顺手清掉别的东西** —— 它是同一份 deck 的两个视图。
 *    这条最要紧：一旦切模式把会话或画布重建了，用户会在 agent 跑到一半时
 *    丢掉整轮上下文，而且现场极难复现
 *
 * 用真 pinia 跑真路径，与 `deckWriter.test.ts` 同一条纪律：不搓假对象。
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import {
  useWorkspaceStore, normalizeMode, normalizeTheme, normalizeTab, resolveTheme,
  DEFAULT_MODE, DEFAULT_THEME, DEFAULT_TAB,
} from '@/store/workspace'
import { useAgentStore } from '@/store/agent'

/**
 * 手工装一个 localStorage —— vitest 跑在 node 环境里，全局没有它。
 * 不用 `vi.stubGlobal`：R-68 那个坑之后，这个仓库的测试一律不依赖 runner 专属 API。
 */
const realStorage = globalThis.localStorage
const installStorage = (seed: Record<string, string> = {}) => {
  const map = new Map(Object.entries(seed))
  Object.defineProperty(globalThis, 'localStorage', {
    value: {
      getItem: (k: string) => map.get(k) ?? null,
      setItem: (k: string, v: string) => void map.set(k, v),
      removeItem: (k: string) => void map.delete(k),
    },
    configurable: true,
    writable: true,
  })
  return map
}

beforeEach(() => setActivePinia(createPinia()))

afterEach(() => {
  Object.defineProperty(globalThis, 'localStorage', {
    value: realStorage, configurable: true, writable: true,
  })
})

describe('存储值归一', () => {
  it('认识的值原样通过', () => {
    expect(normalizeMode('editor')).toBe('editor')
    expect(normalizeTheme('light')).toBe('light')
    expect(normalizeTab('assets')).toBe('assets')
  })

  it('不认识的一律回落默认，不抛', () => {
    for (const junk of ['', 'CHAT', null, undefined, 0, {}, []]) {
      expect(normalizeMode(junk)).toBe(DEFAULT_MODE)
      expect(normalizeTheme(junk)).toBe(DEFAULT_THEME)
      expect(normalizeTab(junk)).toBe(DEFAULT_TAB)
    }
  })

  it('system 主题按系统偏好落到具体值', () => {
    expect(resolveTheme('system', true)).toBe('dark')
    expect(resolveTheme('system', false)).toBe('light')
    // 显式指定时系统偏好不参与
    expect(resolveTheme('light', true)).toBe('light')
    expect(resolveTheme('dark', false)).toBe('dark')
  })
})

describe('init', () => {
  it('没存过时用默认值', () => {
    installStorage()
    const ws = useWorkspaceStore()
    ws.init()

    expect(ws.mode).toBe(DEFAULT_MODE)
    expect(ws.theme).toBe(DEFAULT_THEME)
    expect(ws.navCollapsed).toBe(false)
    expect(ws.artifactTab).toBe(DEFAULT_TAB)
  })

  it('读回上次的偏好', () => {
    installStorage({
      'rabbit-workspace': JSON.stringify({
        mode: 'editor', theme: 'light', navCollapsed: true, artifactTab: 'export',
      }),
    })
    const ws = useWorkspaceStore()
    ws.init()

    expect(ws.mode).toBe('editor')
    expect(ws.theme).toBe('light')
    expect(ws.navCollapsed).toBe(true)
    expect(ws.artifactTab).toBe('export')
  })

  it('存的是坏 JSON 时回落默认，不抛', () => {
    installStorage({ 'rabbit-workspace': '{不是 JSON' })
    const ws = useWorkspaceStore()

    expect(() => ws.init()).not.toThrow()
    expect(ws.mode).toBe(DEFAULT_MODE)
  })

  it('存的是合法 JSON 但字段是垃圾时逐个回落', () => {
    installStorage({
      'rabbit-workspace': JSON.stringify({ mode: 'x', theme: 42, artifactTab: null }),
    })
    const ws = useWorkspaceStore()
    ws.init()

    expect(ws.mode).toBe(DEFAULT_MODE)
    expect(ws.theme).toBe(DEFAULT_THEME)
    expect(ws.artifactTab).toBe(DEFAULT_TAB)
  })

  it('没有 localStorage 时（node / 隐私模式）照样能起来', () => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: undefined, configurable: true, writable: true,
    })
    const ws = useWorkspaceStore()

    expect(() => ws.init()).not.toThrow()
    expect(ws.mode).toBe(DEFAULT_MODE)
  })
})

describe('切模式', () => {
  it('来回切都落到合法值', () => {
    installStorage()
    const ws = useWorkspaceStore()

    ws.toggleMode()
    expect(ws.mode).toBe('editor')
    ws.toggleMode()
    expect(ws.mode).toBe('chat')
  })

  it('写进 localStorage', () => {
    const map = installStorage()
    const ws = useWorkspaceStore()
    ws.setMode('editor')

    expect(JSON.parse(map.get('rabbit-workspace')!).mode).toBe('editor')
  })

  /**
   * 核心判据：切模式**只动 mode 一个字段**。
   * 右栏 Tab、导航状态、主题都得原样留着 —— 否则用户每切一次视图，
   * 手上打开的东西就被重置一次。
   */
  it('只动 mode，外壳其余状态原样不动', () => {
    installStorage()
    const ws = useWorkspaceStore()
    ws.setArtifactTab('assets')
    ws.setTheme('light')
    ws.toggleNav()

    const before = { theme: ws.theme, nav: ws.navCollapsed, tab: ws.artifactTab }
    ws.toggleMode()

    expect(ws.mode).toBe('editor')
    expect({ theme: ws.theme, nav: ws.navCollapsed, tab: ws.artifactTab }).toEqual(before)
  })

  /**
   * 更核心的一条：切模式**不碰 deck 与会话**。
   * 这是「同一份 deck 的两个视图」这句话唯一的机器证明 ——
   * 拿真 agentStore 跑，不搓假对象。
   */
  it('不碰会话：activeConversationId 与日志原样留着', () => {
    installStorage()
    const ws = useWorkspaceStore()
    const agent = useAgentStore()

    agent.activeConversationId = 42
    agent.log = [{ type: 'text', role: 'user', content: '把第三页改成对比版式' }]
    agent.currentDeckId = 7

    ws.toggleMode()
    ws.setArtifactTab('outline')
    ws.toggleMode()

    expect(agent.activeConversationId).toBe(42)
    expect(agent.currentDeckId).toBe(7)
    expect(agent.log).toHaveLength(1)
    expect(agent.log[0]).toMatchObject({ type: 'text', content: '把第三页改成对比版式' })
  })
})

describe('主题', () => {
  it('activeTheme 把 system 解析成具体值', () => {
    installStorage()
    const ws = useWorkspaceStore()

    ws.setTheme('light')
    expect(ws.activeTheme).toBe('light')
    ws.setTheme('dark')
    expect(ws.activeTheme).toBe('dark')
  })

  it('没有 matchMedia 时（node）system 不抛，默认按深色算', () => {
    installStorage()
    const ws = useWorkspaceStore()
    ws.setTheme('system')

    expect(() => ws.activeTheme).not.toThrow()
    expect(ws.activeTheme).toBe('dark')
  })
})
