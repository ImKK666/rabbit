<template>
  <!--
    R-69 · 工作区外壳（docs/17-frontend-workspace.md §二）

    导航**常驻在两种模式之上**：切模式只换右边那一块，导航、会话、主题都不动。
    编辑模式直接嵌现有 `Editor` —— 它一行都没改，迁移排在 R-71。
  -->
  <div class="flex h-full font-sans bg-surface-base text-ink-primary">
    <NavRail
      @backToList="emit('backToList')"
      @openSettings="emit('openSettings')"
      @selectDeck="id => emit('selectDeck', id)"
    />

    <div class="flex min-w-0 flex-1">
      <template v-if="workspace.mode === 'chat'">
        <ChatColumn class="w-[420px] shrink-0 border-r border-line-subtle" />
        <ArtifactPane class="min-w-0 flex-1" />
      </template>

      <!--
        编辑模式。**外面包一层浅色孤岛**：Editor 及其 65 个上游组件还是老样式，
        深色外壳下直接放会花掉（docs/17 §九 的迁移期处置）。
        R-71 迁完这一层就可以去掉。
      -->
      <div class="min-w-0 flex-1 bg-white text-[#41464b]" v-else>
        <Editor
          @backToList="emit('backToList')"
          @openSettings="emit('openSettings')"
          @saveDeck="emit('saveDeck')"
        />
      </div>
    </div>
  </div>
</template>

<script lang="ts" setup>
import { onMounted } from 'vue'
import { useWorkspaceStore } from '@/store/workspace'

import NavRail from './NavRail.vue'
import ChatColumn from './ChatColumn.vue'
import ArtifactPane from './ArtifactPane.vue'
import Editor from '../Editor/index.vue'

const workspace = useWorkspaceStore()

// 读回上次的偏好。放在这里而不是 main.ts：工作区是唯一用得上它的地方
onMounted(() => workspace.init())

const emit = defineEmits<{
  (event: 'backToList'): void
  (event: 'openSettings'): void
  (event: 'saveDeck'): void
  (event: 'selectDeck', id: number): void
}>()
</script>
