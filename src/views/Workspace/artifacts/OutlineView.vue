<template>
  <!--
    R-69 · 大纲

    deck 里没有标题字段，标题是从元素里推出来的（`utils/slideOutline.ts` 有近似的理由）。
    推不出来就显示「第 N 页」，不编。
  -->
  <div class="h-full overflow-y-auto p-3">
    <ol class="space-y-1" v-if="outline.length">
      <li v-for="item in outline" :key="item.id">
        <button
          class="flex w-full items-start gap-3 rounded-md px-3 py-2 text-left hover:bg-surface-sunken"
          :class="item.index === slideIndex ? 'bg-surface-sunken' : ''"
          @click="slidesStore.updateSlideIndex(item.index)"
        >
          <span
            class="w-6 shrink-0 pt-0.5 text-right text-xs tabular-nums"
            :class="item.index === slideIndex ? 'text-accent-default' : 'text-ink-muted'"
          >{{ item.index + 1 }}</span>
          <span class="min-w-0 flex-1">
            <span class="block truncate text-sm" :class="item.title ? 'text-ink-primary' : 'text-ink-muted italic'">
              {{ item.title || `第 ${item.index + 1} 页` }}
            </span>
            <span class="block text-xs text-ink-muted">{{ item.elementCount }} 个元素</span>
          </span>
        </button>
      </li>
    </ol>

    <p class="px-3 py-6 text-center text-sm text-ink-muted" v-else>
      这份文稿还没有页面
    </p>
  </div>
</template>

<script lang="ts" setup>
import { computed } from 'vue'
import { storeToRefs } from 'pinia'
import { useSlidesStore } from '@/store/slides'
import { buildOutline } from '@/utils/slideOutline'

const slidesStore = useSlidesStore()
const { slides, slideIndex } = storeToRefs(slidesStore)

const outline = computed(() => buildOutline(slides.value))
</script>
