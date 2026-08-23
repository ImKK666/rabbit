<template>
  <!--
    R-69 · 产物区（docs/17-frontend-workspace.md §三）

    Manus 右栏那三件套（noVNC 浏览器 / 终端 / 代码树）在这里**刻意没有对应物**：
    rabbit 的 agent 不跑 shell 也不开网页，用户想看的是幻灯片在长出来。
    四个 Tab 全部由现有后端事件驱动，本轮**零后端改动**。
  -->
  <section class="flex h-full min-w-0 flex-col bg-surface-base">
    <div class="flex shrink-0 items-center gap-1 border-b border-line-subtle px-2 py-1.5">
      <button
        v-for="tab in TABS"
        :key="tab.key"
        class="flex items-center gap-1.5 rounded-md px-2.5 py-1 text-sm transition-colors"
        :class="workspace.artifactTab === tab.key
          ? 'bg-surface-sunken text-ink-primary'
          : 'text-ink-secondary hover:bg-surface-sunken hover:text-ink-primary'"
        @click="workspace.setArtifactTab(tab.key)"
      >
        <span class="text-ink-muted">{{ tab.icon }}</span>
        <span>{{ tab.label }}</span>
        <span
          class="rounded-xs bg-surface-raised px-1 text-xs text-ink-muted"
          v-if="tab.count !== undefined && tab.count > 0"
        >{{ tab.count }}</span>
      </button>

      <span class="ml-auto pr-1 text-xs text-ink-muted" v-if="isRunning">
        agent 正在改这份文稿
      </span>
    </div>

    <div class="min-h-0 flex-1">
      <CanvasPreview v-if="workspace.artifactTab === 'canvas'" />
      <OutlineView v-else-if="workspace.artifactTab === 'outline'" />
      <AssetsView v-else-if="workspace.artifactTab === 'assets'" />
      <ExportView v-else />
    </div>
  </section>
</template>

<script lang="ts" setup>
import { computed } from 'vue'
import { storeToRefs } from 'pinia'
import { useWorkspaceStore, type ArtifactTab } from '@/store/workspace'
import { useAgentStore } from '@/store/agent'
import { useSlidesStore } from '@/store/slides'

import CanvasPreview from './artifacts/CanvasPreview.vue'
import OutlineView from './artifacts/OutlineView.vue'
import AssetsView from './artifacts/AssetsView.vue'
import ExportView from './artifacts/ExportView.vue'

const workspace = useWorkspaceStore()
const agent = useAgentStore()
const slidesStore = useSlidesStore()

const { isRunning } = storeToRefs(agent)
const { slides } = storeToRefs(slidesStore)

/** 本轮搜到 / 生成的图。数到的是日志里的 asset 条目，不另外请求后端 */
const assetCount = computed(() => agent.log.filter(e => e.type === 'asset').length)

const TABS = computed<{ key: ArtifactTab, label: string, icon: string, count?: number }[]>(() => [
  { key: 'canvas', label: '画布', icon: '▣' },
  { key: 'outline', label: '大纲', icon: '☰', count: slides.value.length },
  { key: 'assets', label: '素材', icon: '◨', count: assetCount.value },
  { key: 'export', label: '导出', icon: '⬓' },
])
</script>
