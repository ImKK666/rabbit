/**
 * R-69 · 大纲提取的判据
 *
 * 这是个**近似**：deck 里没有标题字段，只能取最靠上的那段文字。
 * 所以判据要钉死的是它的边界 —— 取不到时给空串（让调用方显示「第 N 页」），
 * 而不是编一个看起来像标题的东西出来。
 */

import { describe, it, expect } from 'vitest'
import { stripHtml, elementText, extractSlideTitle, buildOutline } from '../slideOutline'
import type { Slide, PPTElement } from '@/types/slides'

const text = (id: string, top: number, content: string) => ({
  type: 'text', id, top, left: 0, width: 100, height: 50, content, rotate: 0,
} as unknown as PPTElement)

const slide = (elements: PPTElement[]): Slide => ({ id: 's1', elements } as Slide)

describe('stripHtml', () => {
  it('去掉标签只留文字', () => {
    expect(stripHtml('<p><strong>季度回顾</strong></p>')).toBe('季度回顾')
  })

  it('<br> 变空格而不是粘在一起', () => {
    expect(stripHtml('上半年<br/>下半年')).toBe('上半年 下半年')
  })

  it('常见实体还原', () => {
    expect(stripHtml('A&nbsp;&amp;&nbsp;B')).toBe('A & B')
    expect(stripHtml('&lt;标签&gt;')).toBe('<标签>')
  })

  it('空白折叠并去掉首尾', () => {
    expect(stripHtml('<p>  多   空格  </p>')).toBe('多 空格')
  })

  it('纯标签给空串', () => {
    expect(stripHtml('<p><br></p>')).toBe('')
  })
})

describe('elementText', () => {
  it('文本框读 content', () => {
    expect(elementText(text('t1', 0, '<p>标题</p>'))).toBe('标题')
  })

  it('形状读 text.content', () => {
    const shape = { type: 'shape', id: 'sh1', top: 0, text: { content: '<p>形状里的字</p>' } } as unknown as PPTElement
    expect(elementText(shape)).toBe('形状里的字')
  })

  it('图片之类没有文字，给空串不抛', () => {
    const image = { type: 'image', id: 'i1', top: 0, src: 'asset://x' } as unknown as PPTElement
    expect(elementText(image)).toBe('')
  })

  it('形状没有 text 字段时不抛', () => {
    const shape = { type: 'shape', id: 'sh2', top: 0 } as unknown as PPTElement
    expect(() => elementText(shape)).not.toThrow()
    expect(elementText(shape)).toBe('')
  })
})

describe('extractSlideTitle', () => {
  it('取最靠上的那段文字，不是数组里的第一个', () => {
    expect(extractSlideTitle(slide([
      text('body', 200, '<p>正文在数组里排前面</p>'),
      text('title', 40, '<p>真正的标题</p>'),
    ]))).toBe('真正的标题')
  })

  it('跳过空文本框', () => {
    expect(extractSlideTitle(slide([
      text('empty', 10, '<p><br></p>'),
      text('title', 50, '<p>标题</p>'),
    ]))).toBe('标题')
  })

  it('一页没有任何文字时给空串 —— 不编一个假标题', () => {
    const image = { type: 'image', id: 'i1', top: 0, src: 'asset://x' } as unknown as PPTElement
    expect(extractSlideTitle(slide([image]))).toBe('')
  })

  it('空页不抛', () => {
    expect(() => extractSlideTitle(slide([]))).not.toThrow()
    expect(extractSlideTitle({ id: 's' } as Slide)).toBe('')
  })

  it('过长的截断并加省略号', () => {
    const long = '很长的标题'.repeat(20)
    const out = extractSlideTitle(slide([text('t', 0, `<p>${long}</p>`)]), 10)
    expect(out).toHaveLength(11)
    expect(out.endsWith('…')).toBe(true)
  })

  it('没有 top 的元素排到最后，不会抢走标题', () => {
    const noTop = { type: 'text', id: 'x', content: '<p>没有 top</p>' } as unknown as PPTElement
    expect(extractSlideTitle(slide([noTop, text('t', 100, '<p>有 top</p>')]))).toBe('有 top')
  })
})

describe('buildOutline', () => {
  it('index 从 0 起，与 slideIndex 对齐', () => {
    const out = buildOutline([
      slide([text('a', 0, '<p>第一页</p>')]),
      slide([text('b', 0, '<p>第二页</p>')]),
    ])
    expect(out.map(o => o.index)).toEqual([0, 1])
    expect(out.map(o => o.title)).toEqual(['第一页', '第二页'])
  })

  it('带上元素个数，空页也在列表里', () => {
    const out = buildOutline([slide([])])
    expect(out).toEqual([{ index: 0, id: 's1', title: '', elementCount: 0 }])
  })

  it('空 deck 给空数组', () => {
    expect(buildOutline([])).toEqual([])
  })
})
