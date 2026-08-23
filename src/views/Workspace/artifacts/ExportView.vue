<template>
  <!--
    R-69 · 导出

    复用现有导出对话框（`ExportDialog`）—— 它在 `Editor` 里挂着，
    这里只负责把它叫起来。**不复制一份导出逻辑**：R-67 刚在
    「图片没有扩展名 → PowerPoint 判整份损坏」上花过一轮，
    那些边角只能有一处实现。
  -->
  <div class="flex h-full flex-col items-center justify-center gap-4 p-6 text-center">
    <div class="space-y-1">
      <p class="text-sm text-ink-primary">{{ slides.length }} 页，可以导出了</p>
      <p class="text-xs text-ink-muted">
        导出对话框里可以选「替换为系统字体」—— 对方没装这些字体时不会提示缺失
      </p>
    </div>

    <div class="flex gap-2">
      <button
        class="rounded-md bg-accent-default px-4 py-1.5 text-sm text-accent-contrast hover:bg-accent-hover disabled:opacity-50"
        :disabled="!slides.length"
        @click="openExport('pptx')"
      >导出 PPTX</button>
      <button
        class="rounded-md border border-line-strong px-4 py-1.5 text-sm text-ink-secondary hover:bg-surface-sunken disabled:opacity-50"
        :disabled="!slides.length"
        @click="openExport('image')"
      >导出图片</button>
    </div>

    <p class="text-xs text-ink-muted">
      导出面板会开在编辑模式上 —— 那里能逐页预览
    </p>
  </div>
</template>

<script lang="ts" setup>
import { storeToRefs } from 'pinia'
import { useMainStore, useSlidesStore } from '@/store'
import { useWorkspaceStore } from '@/store/workspace'
import type { DialogForExportTypes } from '@/types/export'

const mainStore = useMainStore()
const slidesStore = useSlidesStore()
const workspace = useWorkspaceStore()

const { slides } = storeToRefs(slidesStore)

/**
 * 导出对话框挂在 `Editor` 里，对话模式下那棵树没渲染 —— 直接 setDialogForExport
 * 会得到一个「什么都没发生」的按钮。所以先切到编辑模式再开。
 */
const openExport = (type: DialogForExportTypes) => {
  workspace.setMode('editor')
  mainStore.setDialogForExport(type)
}
</script>
