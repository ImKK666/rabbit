<template>
  <!--
    R-69 · 素材

    数据来自日志里的 `asset` 条目（搜图 / 生图的三阶段 ticket），**不另外请求后端**。
    所以它是「本轮会话用到的图」，不是整个资产库 —— 后者要新端点，排在 R-70。
  -->
  <div class="h-full overflow-y-auto p-3">
    <div class="grid grid-cols-2 gap-3" v-if="assets.length">
      <figure
        v-for="asset in assets"
        :key="asset.ticket"
        class="overflow-hidden rounded-md border border-line-subtle bg-surface-raised"
      >
        <div class="flex aspect-video items-center justify-center bg-canvas-backdrop">
          <img
            v-if="asset.state === 'ready' && asset.src"
            :src="resolveAssetUrl(asset.src)"
            :alt="asset.prompt"
            class="h-full w-full object-contain"
          />
          <span class="text-xs text-ink-muted" v-else-if="asset.state === 'pending'">
            {{ asset.kind === 'generate' ? '生成中…' : '搜索中…' }}
          </span>
          <span class="text-xs text-state-danger" v-else>取不到</span>
        </div>

        <figcaption class="space-y-0.5 p-2">
          <p class="truncate text-xs text-ink-primary" :title="asset.prompt">{{ asset.prompt }}</p>
          <p class="text-xs text-ink-muted">
            <span :class="asset.kind === 'generate' ? 'text-agent-asset' : 'text-agent-tool'">
              {{ asset.kind === 'generate' ? '生成' : '搜索' }}
            </span>
            <span v-if="asset.detail"> · {{ asset.detail }}</span>
          </p>
        </figcaption>
      </figure>
    </div>

    <p class="px-3 py-6 text-center text-sm text-ink-muted" v-else>
      这一轮还没有用到图片
    </p>
  </div>
</template>

<script lang="ts" setup>
import { computed } from 'vue'
import { useAgentStore } from '@/store/agent'
import { resolveAssetUrl } from '@/utils/assetUrl'
import type { AgentLogEntry } from '@/store/agent'

const agent = useAgentStore()

type AssetEntry = Extract<AgentLogEntry, { type: 'asset' }>

/** 新的排在前面 —— agent 刚配的那张才是用户此刻在找的 */
const assets = computed<AssetEntry[]>(() =>
  agent.log.filter((e): e is AssetEntry => e.type === 'asset').slice().reverse(),
)
</script>
