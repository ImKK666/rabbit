/**
 * R-69 · 工作区外壳的状态（docs/17-frontend-workspace.md §二）
 *
 * 这里只有**外壳**的状态：哪种模式、什么主题、导航收没收、右栏开在哪个 Tab。
 * deck 与会话分别归 `slides` / `agent` 两个 store ——
 * **切模式是同一份 deck 的两个视图，不是两个页面**，所以这个 store
 * 一个字段都不该碰它们。判据里有一条专门盯着这件事。
 */

import { defineStore } from 'pinia'

/** 对话模式 = agent 在干活时看的；编辑模式 = 人自己精修时看的 */
export type WorkspaceMode = 'chat' | 'editor'
export type ThemePreference = 'light' | 'dark' | 'system'
export type ArtifactTab = 'canvas' | 'outline' | 'assets' | 'export'

export const DEFAULT_MODE: WorkspaceMode = 'chat'
export const DEFAULT_THEME: ThemePreference = 'dark'
export const DEFAULT_TAB: ArtifactTab = 'canvas'

const STORAGE_KEY = 'rabbit-workspace'

const MODES: WorkspaceMode[] = ['chat', 'editor']
const THEMES: ThemePreference[] = ['light', 'dark', 'system']
const TABS: ArtifactTab[] = ['canvas', 'outline', 'assets', 'export']

/**
 * 从存储里读回来的东西一律当**不可信**处理：用户改过、版本升级过、
 * 或者干脆是别的项目留在同一个域名下的垃圾。认不出来就回落默认值，
 * 绝不能让一个坏字符串把工作区变成空白。
 */
export const normalizeMode = (v: unknown): WorkspaceMode =>
  MODES.includes(v as WorkspaceMode) ? v as WorkspaceMode : DEFAULT_MODE

export const normalizeTheme = (v: unknown): ThemePreference =>
  THEMES.includes(v as ThemePreference) ? v as ThemePreference : DEFAULT_THEME

export const normalizeTab = (v: unknown): ArtifactTab =>
  TABS.includes(v as ArtifactTab) ? v as ArtifactTab : DEFAULT_TAB

/** `system` 要落到一个具体值才能挂 `.dark` 类 */
export const resolveTheme = (pref: ThemePreference, prefersDark: boolean): 'light' | 'dark' =>
  pref === 'system' ? (prefersDark ? 'dark' : 'light') : pref

/**
 * localStorage 在这三种情况下取不到：SSR、隐私模式、以及 vitest 的 node 环境。
 * 全部按「没存过」处理 —— 工作区偏好丢了只是回到默认，不该让整个界面起不来。
 */
const readStored = (): Record<string, unknown> => {
  try {
    const raw = globalThis.localStorage?.getItem(STORAGE_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === 'object' ? parsed as Record<string, unknown> : {}
  }
  catch {
    return {}
  }
}

const writeStored = (value: Record<string, unknown>): void => {
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(value))
  }
  catch {
    // 写不进去就算了，下次打开回到默认值而已
  }
}

/** 把解析出来的主题挂到 <html> 上。没有 document 时（测试）静默跳过 */
export const applyThemeClass = (theme: 'light' | 'dark'): void => {
  const root = globalThis.document?.documentElement
  if (!root) return
  root.classList.toggle('dark', theme === 'dark')
}

export interface WorkspaceState {
  mode: WorkspaceMode
  theme: ThemePreference
  /** 常驻窄导航收起时只留图标 */
  navCollapsed: boolean
  artifactTab: ArtifactTab
}

export const useWorkspaceStore = defineStore('workspace', {
  state: (): WorkspaceState => ({
    mode: DEFAULT_MODE,
    theme: DEFAULT_THEME,
    navCollapsed: false,
    artifactTab: DEFAULT_TAB,
  }),

  getters: {
    /** 系统偏好在这里读一次，纯函数 `resolveTheme` 负责判断 */
    activeTheme: (state): 'light' | 'dark' => {
      const prefersDark = globalThis.matchMedia?.('(prefers-color-scheme: dark)').matches ?? true
      return resolveTheme(state.theme, prefersDark)
    },
  },

  actions: {
    /** 读回上次的偏好。**只在应用启动时调一次** */
    init() {
      const stored = readStored()
      this.mode = normalizeMode(stored.mode)
      this.theme = normalizeTheme(stored.theme)
      this.navCollapsed = stored.navCollapsed === true
      this.artifactTab = normalizeTab(stored.artifactTab)
      applyThemeClass(this.activeTheme)
    },

    persist() {
      writeStored({
        mode: this.mode,
        theme: this.theme,
        navCollapsed: this.navCollapsed,
        artifactTab: this.artifactTab,
      })
    },

    /**
     * 换模式。**只写 mode 这一个字段** —— 右栏 Tab、导航状态、主题都留着，
     * 切回来时还是原样；deck 与会话更是一个都不碰。
     */
    setMode(mode: WorkspaceMode) {
      this.mode = normalizeMode(mode)
      this.persist()
    },

    toggleMode() {
      this.setMode(this.mode === 'chat' ? 'editor' : 'chat')
    },

    setTheme(theme: ThemePreference) {
      this.theme = normalizeTheme(theme)
      applyThemeClass(this.activeTheme)
      this.persist()
    },

    toggleNav() {
      this.navCollapsed = !this.navCollapsed
      this.persist()
    },

    setArtifactTab(tab: ArtifactTab) {
      this.artifactTab = normalizeTab(tab)
      this.persist()
    },
  },
})
