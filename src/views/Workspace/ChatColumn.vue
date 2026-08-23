<template>
  <!--
    R-69 · 对话栏

    **本轮直接嵌现有 `AgentPanel`，一行都没改它。**

    理由不是省事：那个文件 1470 行，日志渲染带一套分组折叠逻辑
    （`groupStartOf` / `isGroupOpen` / `expandedEntries`），条目与分组是耦合的。
    改它属于 UI 接线改动，而 R-68 刚用四个 bug 证明了这类坑**只在浏览器里现形**，
    类型检查和单测都拦不住。所以顺序是：先建判据（`npm run theme-sheet`
    这类「看它的方式」），R-70 带着判据拆它 —— 而不是现在盲改。

    过渡期靠两件事撑住：
    1. 外面包一层浅色孤岛，深色外壳下不会花（docs/17 §九）
    2. `:deep()` 把它那个 320px 固定宽撑满 —— 它原本是侧栏，现在是一整栏
  -->
  <section class="chat-host flex h-full min-w-0 flex-col bg-white">
    <AgentPanel :deckId="currentDeckId" />
  </section>
</template>

<script lang="ts" setup>
import { inject } from 'vue'
import AgentPanel from '../Editor/AgentPanel.vue'

const currentDeckId = inject<number | null>('currentDeckId', null)
</script>

<style lang="scss" scoped>
/**
 * AgentPanel 是按「右侧可折叠侧栏」写的：固定 320px、带一条折叠拉手。
 * 在工作区里它是一整栏，所以撑满并把拉手藏掉。
 *
 * 这段是**过渡代码**，R-70 把面板拆成 Tailwind 组件之后整段删掉。
 */
.chat-host {
  :deep(.agent-panel) {
    width: 100%;
    height: 100%;
    border-left: none;
  }

  :deep(.panel-toggle) {
    display: none;
  }
}
</style>
