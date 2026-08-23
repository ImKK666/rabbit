<template>
  <!--
    R-69 · 常驻窄导航（docs/17-frontend-workspace.md §二）

    在这之前换一份文稿必须先退回列表页，而退回列表就把编辑器整个卸掉了。
    这条导航让文稿与会话都留在手边 —— 这是 Manus 那种「任务常驻」感觉的来源，
    不是右边那块沙箱。
  -->
  <nav
    class="flex h-full shrink-0 flex-col border-r border-line-subtle bg-surface-raised transition-[width] duration-200"
    :class="workspace.navCollapsed ? 'w-14' : 'w-60'"
  >
    <div class="flex items-center gap-2 px-3 py-2.5">
      <span class="text-lg leading-none">🐇</span>
      <span class="flex-1 truncate text-sm font-medium" v-if="!workspace.navCollapsed">Rabbit</span>
      <button
        class="rounded-sm px-1 text-ink-muted hover:text-ink-primary"
        :title="workspace.navCollapsed ? '展开' : '收起'"
        @click="workspace.toggleNav()"
      >{{ workspace.navCollapsed ? '»' : '«' }}</button>
    </div>

    <div class="min-h-0 flex-1 overflow-y-auto">
      <!-- 文稿 -->
      <div class="flex items-center px-3 pb-1 pt-2 text-xs font-medium text-ink-muted" v-if="!workspace.navCollapsed">
        文稿
      </div>
      <ul class="px-2 pb-2">
        <li v-for="deck in decks" :key="deck.id">
          <button
            class="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-surface-sunken"
            :class="deck.id === currentDeckId ? 'bg-surface-sunken text-ink-primary' : 'text-ink-secondary'"
            :title="deck.title"
            @click="emit('selectDeck', deck.id)"
          >
            <span class="shrink-0 text-ink-muted">▤</span>
            <span class="truncate" v-if="!workspace.navCollapsed">{{ deck.title || '未命名' }}</span>
          </button>
        </li>
        <li class="px-2 py-1 text-xs text-ink-muted" v-if="!decks.length && !loading && !workspace.navCollapsed">
          还没有文稿
        </li>
      </ul>

      <!-- 当前文稿的会话 -->
      <template v-if="!workspace.navCollapsed">
        <div class="flex items-center px-3 pb-1 pt-2 text-xs font-medium text-ink-muted">
          会话
          <button
            class="ml-auto rounded-sm px-1 text-ink-muted hover:text-accent-default"
            title="开一条新会话（记忆从零开始）"
            @click="agent.startNewConversation()"
          >＋</button>
        </div>
        <ul class="px-2 pb-2">
          <li v-for="cv in agent.conversations" :key="cv.id">
            <button
              class="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-surface-sunken"
              :class="cv.id === agent.activeConversationId ? 'bg-surface-sunken text-ink-primary' : 'text-ink-secondary'"
              :title="cv.title"
              @click="agent.switchConversation(cv.id)"
            >
              <span class="shrink-0 text-ink-muted">◇</span>
              <span class="flex-1 truncate">{{ cv.title || '未命名会话' }}</span>
              <span class="shrink-0 text-xs text-ink-muted">{{ cv.messageCount }}</span>
            </button>
          </li>
          <li class="px-2 py-1 text-xs text-ink-muted" v-if="!agent.conversations.length">
            还没有会话记录
          </li>
        </ul>
      </template>
    </div>

    <!-- 底部：模式 / 主题 / 设置 -->
    <div class="border-t border-line-subtle p-2" :class="workspace.navCollapsed ? 'space-y-1' : 'flex flex-wrap gap-1'">
      <button
        class="flex items-center gap-1.5 rounded-md px-2 py-1.5 text-sm text-ink-secondary hover:bg-surface-sunken"
        :title="workspace.mode === 'chat' ? '切到编辑器精修' : '切回对话工作区'"
        @click="workspace.toggleMode()"
      >
        <span>{{ workspace.mode === 'chat' ? '▦' : '💬' }}</span>
        <span v-if="!workspace.navCollapsed">{{ workspace.mode === 'chat' ? '编辑器' : '对话' }}</span>
      </button>
      <button
        class="flex items-center gap-1.5 rounded-md px-2 py-1.5 text-sm text-ink-secondary hover:bg-surface-sunken"
        title="深色 / 浅色"
        @click="workspace.setTheme(workspace.activeTheme === 'dark' ? 'light' : 'dark')"
      >
        <span>{{ workspace.activeTheme === 'dark' ? '☾' : '☀' }}</span>
      </button>
      <button
        class="flex items-center gap-1.5 rounded-md px-2 py-1.5 text-sm text-ink-secondary hover:bg-surface-sunken"
        title="设置"
        @click="emit('openSettings')"
      >
        <span>⚙</span>
      </button>
      <button
        class="flex items-center gap-1.5 rounded-md px-2 py-1.5 text-sm text-ink-secondary hover:bg-surface-sunken"
        title="回到文稿列表"
        @click="emit('backToList')"
      >
        <span>⤶</span>
      </button>
    </div>
  </nav>
</template>

<script lang="ts" setup>
import { ref, inject, onMounted } from 'vue'
import { useWorkspaceStore } from '@/store/workspace'
import { useAgentStore } from '@/store/agent'
import { deckApi } from '@/services'

const workspace = useWorkspaceStore()
const agent = useAgentStore()

/**
 * `App.vue` provide 进来的是个 ref，但模板会自动解包，所以这里按**解包后的类型**
 * 声明 —— 与 `Editor/index.vue:105` 同一种写法。只在模板里用它，不在 script 里读。
 */
const currentDeckId = inject<number | null>('currentDeckId', null)

interface DeckBrief { id: number, title: string }
const decks = ref<DeckBrief[]>([])
const loading = ref(true)

/**
 * `deckApi` 走的是带响应拦截器的 axios 实例，**拿到的就是响应体**，
 * 没有 `.data` 那一层（R-68 在这上面栽过一次，App.vue:199 也记着同一条）。
 */
const loadDecks = async () => {
  loading.value = true
  try {
    const res = await deckApi.list() as { decks?: DeckBrief[] }
    decks.value = res?.decks ?? []
  }
  catch (err) {
    // 失败不该让导航整块消失，但也不能一声不吭 —— 否则又是「列表空的，没有线索」
    console.warn('[nav] 文稿列表拉取失败', err)
    decks.value = []
  }
  finally {
    loading.value = false
  }
}

onMounted(loadDecks)

const emit = defineEmits<{
  (event: 'backToList'): void
  (event: 'openSettings'): void
  (event: 'selectDeck', id: number): void
}>()
</script>
