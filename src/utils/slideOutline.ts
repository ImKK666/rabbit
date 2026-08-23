/**
 * R-69 · 从一页里取出「这页在讲什么」（docs/17-frontend-workspace.md §三）
 *
 * deck 的数据结构里**没有标题字段** —— 一页就是一堆绝对定位的元素。
 * 大纲视图要显示每页讲什么，只能从元素里推。
 *
 * 推法：**取最靠上的那段非空文字**。不按字号排是因为字号散落在
 * `defaultFontSize` 与富文本 `content` 的内联样式里两处，取值口径不统一；
 * 而「标题在最上面」对现有 13 个版式全部成立（`applyLayout` 的几何由代码确定，
 * 不是模型随手摆的）。哪天版式引擎允许标题居中压图，这里要跟着改。
 *
 * 纯函数、不碰 store：判据要能裸跑。
 */

import type { Slide, PPTElement } from '@/types/slides'

/** 去掉富文本标签，只留可读文字。实体只处理最常见的几个 —— 这是给人看的摘要，不是解析器 */
export const stripHtml = (html: string): string =>
  html
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim()

/** 一个元素身上的文字：文本框在 `content`，形状在 `text.content`，其余没有 */
export const elementText = (el: PPTElement): string => {
  if (el.type === 'text') return stripHtml(el.content)
  if (el.type === 'shape' && el.text?.content) return stripHtml(el.text.content)
  return ''
}

/**
 * 这页的标题。取不到就给空串 —— 调用方显示「第 N 页」，
 * 不要在这里编一个假标题出来。
 */
export const extractSlideTitle = (slide: Slide, maxLength = 40): string => {
  const candidates = (slide.elements ?? [])
    .map(el => ({ top: typeof el.top === 'number' ? el.top : Number.MAX_SAFE_INTEGER, text: elementText(el) }))
    .filter(item => item.text.length > 0)
    .sort((a, b) => a.top - b.top)

  const title = candidates[0]?.text ?? ''
  return title.length > maxLength ? `${title.slice(0, maxLength)}…` : title
}

/** 整份文稿的大纲。`index` 从 0 起，与 `slideIndex` 对齐 */
export interface OutlineItem {
  index: number
  id: string
  title: string
  elementCount: number
}

export const buildOutline = (slides: Slide[]): OutlineItem[] =>
  slides.map((slide, index) => ({
    index,
    id: slide.id,
    title: extractSlideTitle(slide),
    elementCount: slide.elements?.length ?? 0,
  }))
