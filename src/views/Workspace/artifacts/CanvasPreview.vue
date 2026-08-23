<template>
  <!--
    R-69 · 画布实时预览

    用 `ThumbnailSlide` 而不是把整个 `Canvas` 搬过来，是因为对话模式**本来就该是只读的**：
    要动手就切编辑模式（双模式的意义正在这里）。只读渲染没有选中态、没有快捷键、
    没有写入路径，agent 跑着时它就是一块安静的取景器。

    底色用 `canvas-backdrop` —— 深色下只压暗一档，幻灯片本体永远是它自己的白。
    在一个颜色不真实的环境里调配色，导出后必然翻车（docs/17 §四）。
  -->
  <div class="flex h-full flex-col bg-canvas-backdrop">
    <div class="flex min-h-0 flex-1 items-center justify-center overflow-hidden p-4" ref="stageRef">
      <div
        class="shadow-lg ring-1 ring-black/10"
        v-if="currentSlide && previewWidth > 0"
      >
        <ThumbnailSlide :slide="currentSlide" :size="previewWidth" />
      </div>
      <p class="text-sm text-ink-muted" v-else-if="!currentSlide">这份文稿还没有页面</p>
    </div>

    <div
      class="flex shrink-0 items-center justify-center gap-3 border-t border-line-subtle px-3 py-2"
      v-if="slides.length"
    >
      <button
        class="rounded-md px-2 py-1 text-sm text-ink-secondary hover:bg-surface-sunken disabled:text-ink-disabled"
        :disabled="slideIndex <= 0"
        @click="slidesStore.updateSlideIndex(slideIndex - 1)"
      >‹</button>
      <span class="text-sm tabular-nums text-ink-secondary">
        {{ slideIndex + 1 }} / {{ slides.length }}
      </span>
      <button
        class="rounded-md px-2 py-1 text-sm text-ink-secondary hover:bg-surface-sunken disabled:text-ink-disabled"
        :disabled="slideIndex >= slides.length - 1"
        @click="slidesStore.updateSlideIndex(slideIndex + 1)"
      >›</button>
    </div>
  </div>
</template>

<script lang="ts" setup>
import { ref, onMounted, onBeforeUnmount } from 'vue'
import { storeToRefs } from 'pinia'
import { useSlidesStore } from '@/store/slides'
import ThumbnailSlide from '@/views/components/ThumbnailSlide/index.vue'

const slidesStore = useSlidesStore()
const { slides, slideIndex, currentSlide, viewportRatio } = storeToRefs(slidesStore)

const stageRef = ref<HTMLElement>()
const previewWidth = ref(0)

/**
 * `ThumbnailSlide` 要一个像素宽度，不吃百分比。所以得量。
 *
 * 同时受宽和高的约束：只按宽算的话，窗口矮下来会把幻灯片顶出可视区
 * （而这块是不滚动的）。
 */
const measure = () => {
  const el = stageRef.value
  if (!el) return

  const padding = 32
  const availableW = el.clientWidth - padding
  const availableH = el.clientHeight - padding
  previewWidth.value = Math.max(0, Math.min(availableW, availableH / viewportRatio.value))
}

let observer: ResizeObserver | undefined

onMounted(() => {
  measure()
  observer = new ResizeObserver(measure)
  if (stageRef.value) observer.observe(stageRef.value)
})

onBeforeUnmount(() => observer?.disconnect())
</script>
