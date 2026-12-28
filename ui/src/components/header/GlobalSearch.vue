// Licensed to the Apache Software Foundation (ASF) under one
// or more contributor license agreements.  See the NOTICE file
// distributed with this work for additional information
// regarding copyright ownership.  The ASF licenses this file
// to you under the Apache License, Version 2.0 (the
// "License"); you may not use this file except in compliance
// with the License.  You may obtain a copy of the License at
//
//   http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing,
// software distributed under the License is distributed on an
// "AS IS" BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY
// KIND, either express or implied.  See the License for the
// specific language governing permissions and limitations
// under the License.

<template>
  <a-modal
    :visible="visible"
    :footer="null"
    :closable="false"
    :maskClosable="true"
    :width="640"
    :maskStyle="{ backgroundColor: $store.getters.darkMode ? 'rgba(0, 0, 0, 0.30)' : 'rgba(0, 0, 0, 0.18)' }"
    wrapClassName="global-search-modal"
    @cancel="closeModal">
      <div class="gs-container" @keydown="handleModalKeydown">
        <div class="gs-input-bar">
          <search-outlined class="gs-input-icon" />
          <input
            ref="searchInput"
            v-model="query"
            type="text"
            class="gs-input"
            :placeholder="$t('label.global.search.placeholder')"
            autocomplete="off"
            spellcheck="false" />
          <a-spin v-if="loadingResources" size="small" class="gs-input-spin" />
          <button
            v-if="query"
            type="button"
            class="gs-clear-btn"
            :aria-label="$t('label.clear')"
            @click="clearQuery">
            <close-circle-outlined />
          </button>
          <button type="button" class="gs-esc-btn" @click="closeModal">
            <kbd class="global-search-kbd">Esc</kbd>
          </button>
        </div>

        <div class="gs-tabs" role="tablist">
          <button
            v-for="tab in tabs"
            :key="tab.key"
            type="button"
            role="tab"
            :aria-selected="activeTab === tab.key"
            :class="['gs-tab', { 'gs-tab--active': activeTab === tab.key }]"
            @click="setActiveTab(tab.key)">
            <span>{{ tab.label }}</span>
            <span v-if="trimmedQuery && tab.count > 0" class="gs-tab-count">{{ tab.count }}</span>
          </button>
        </div>

        <div ref="resultsList" class="gs-results">
          <div
            v-if="showMinCharsHint"
            class="gs-hint-banner">
            <info-circle-outlined />
            <span>{{ $t('message.global.search.min.chars') }}</span>
          </div>

          <div v-for="group in displayGroups" :key="group.key" class="gs-group">
            <div class="gs-group-header">
              <span>{{ group.title }}</span>
              <span v-if="group.count !== undefined" class="gs-group-count">{{ group.count }}</span>
            </div>
            <button
              v-for="item in group.items"
              :key="item.id"
              type="button"
              :data-gs-index="item.flatIndex"
              :class="['gs-item', { 'gs-item--active': item.flatIndex === activeIndex, 'gs-item--view-all': item.type === 'viewAll' }]"
              @mouseenter="activeIndex = item.flatIndex"
              @click="selectItem(item)">
              <span class="gs-item-icon">
                <render-icon v-if="typeof item.icon === 'string' && item.icon" :icon="item.icon" />
                <font-awesome-icon v-else-if="Array.isArray(item.icon)" :icon="item.icon" />
                <render-icon v-else-if="item.icon && typeof item.icon === 'object'" :svgIcon="item.icon" />
                <arrow-right-outlined v-else />
              </span>
              <span class="gs-item-content">
                <span class="gs-item-title">{{ item.title }}</span>
                <span v-if="item.subtitle" class="gs-item-subtitle">{{ item.subtitle }}</span>
              </span>
              <span v-if="item.state" class="gs-item-state">
                <status :text="item.state" :displayText="true" />
              </span>
              <span v-if="item.type === 'action'" class="gs-item-badge">
                {{ $t('label.action') }}
              </span>
              <span v-else-if="item.type === 'viewAll'" class="gs-item-arrow">
                <arrow-right-outlined />
              </span>
            </button>
          </div>

          <div v-if="showNoResults" class="gs-empty">
            <search-outlined class="gs-empty-icon" />
            <span>{{ $t('message.global.search.no.results') }}</span>
          </div>
        </div>

        <div class="gs-footer">
          <div class="gs-footer-hints">
            <span class="gs-footer-hint">
              <kbd class="global-search-kbd global-search-kbd--icon" aria-label="Up">
                <arrow-up-outlined />
              </kbd>
              <kbd class="global-search-kbd global-search-kbd--icon" aria-label="Down">
                <arrow-down-outlined />
              </kbd>
              <span class="gs-footer-hint-label">{{ $t('label.keyboard.navigate') }}</span>
            </span>
            <span class="gs-footer-hint">
              <kbd class="global-search-kbd global-search-kbd--icon" aria-label="Enter">
                <enter-outlined />
              </kbd>
              <span class="gs-footer-hint-label">{{ $t('label.open') }}</span>
            </span>
            <span class="gs-footer-hint">
              <kbd class="global-search-kbd">Tab</kbd>
              <span class="gs-footer-hint-label">{{ $t('label.keyboard.filter') }}</span>
            </span>
            <span class="gs-footer-hint">
              <kbd class="global-search-kbd">Esc</kbd>
              <span class="gs-footer-hint-label">{{ $t('label.close') }}</span>
            </span>
          </div>
          <div v-if="activeProjectName" class="gs-footer-scope" :title="activeProjectName">
            <project-outlined />
            <span>{{ activeProjectName }}</span>
          </div>
        </div>
      </div>
  </a-modal>
</template>

<script>
import { EnterOutlined } from '@ant-design/icons-vue'
import { getAPI } from '@/api'
import eventBus from '@/config/eventBus'
import Status from '@/components/widgets/Status'
import {
  DEBOUNCE_MS,
  MAX_SUGGESTED_PAGES,
  MIN_REMOTE_QUERY_LENGTH,
  REMOTE_PAGE_SIZE,
  SUGGESTED_PAGE_PATHS
} from '@/config/globalSearch'
import {
  flattenAccessiblePages,
  getAccessibleQuickActions,
  getAccessibleResourceProviders,
  isEditableTarget,
  scoreMatch
} from '@/utils/globalSearch'

const TAB_KEYS = ['all', 'resources', 'pages', 'actions']

export default {
  name: 'GlobalSearch',
  components: {
    EnterOutlined,
    Status
  },
  data () {
    return {
      visible: false,
      query: '',
      activeTab: 'all',
      activeIndex: 0,
      loadingResources: false,
      resourceGroups: [],
      debounceTimer: null,
      searchRequestId: 0
    }
  },
  computed: {
    trimmedQuery () {
      return (this.query || '').trim()
    },
    apis () {
      return this.$store.getters.apis || {}
    },
    roleType () {
      return (this.$store.getters.userInfo && this.$store.getters.userInfo.roletype) || ''
    },
    activeProjectName () {
      const project = this.$store.getters.project
      return (project && project.id) ? (project.name || project.displaytext || '') : ''
    },
    accessiblePages () {
      const routes = (this.$store.state.permission && this.$store.state.permission.addRouters) || []
      return flattenAccessiblePages(routes, key => this.$t(key))
    },
    accessibleActions () {
      return getAccessibleQuickActions(this.apis).map(action => ({
        id: `action:${action.key}`,
        type: 'action',
        title: this.$t(action.label),
        subtitle: '',
        icon: action.icon,
        route: action.route,
        aliases: action.aliases || [],
        keywords: action.keywords || ''
      }))
    },
    suggestedPages () {
      const byPath = new Map(this.accessiblePages.map(page => [page.path, page]))
      const picks = []
      for (const path of SUGGESTED_PAGE_PATHS) {
        if (byPath.has(path)) {
          picks.push(byPath.get(path))
        }
        if (picks.length >= MAX_SUGGESTED_PAGES) {
          break
        }
      }
      return (picks.length > 0 ? picks : this.accessiblePages.slice(0, MAX_SUGGESTED_PAGES)).map(page => ({
        id: page.id,
        type: 'page',
        title: page.title,
        subtitle: page.sectionTitle || '',
        icon: page.icon,
        route: { path: page.path }
      }))
    },
    scoredPages () {
      if (!this.trimmedQuery) {
        return this.suggestedPages.map(page => ({ item: page, score: 1 }))
      }
      return this.accessiblePages
        .map(page => ({
          item: {
            id: page.id,
            type: 'page',
            title: page.title,
            subtitle: page.sectionTitle || '',
            icon: page.icon,
            route: { path: page.path }
          },
          score: scoreMatch(this.trimmedQuery, page.title, `${page.sectionTitle} ${page.keywords}`)
        }))
        .filter(entry => entry.score > 0)
        .sort((a, b) => b.score - a.score || a.item.title.localeCompare(b.item.title))
        .slice(0, 8)
    },
    matchedPages () {
      return this.scoredPages.map(entry => entry.item)
    },
    scoredActions () {
      if (!this.trimmedQuery) {
        return this.accessibleActions.map(action => ({ item: action, score: 1 }))
      }
      return this.accessibleActions
        .map(action => ({
          item: action,
          score: scoreMatch(this.trimmedQuery, action.title, action.keywords, action.aliases)
        }))
        .filter(entry => entry.score > 0)
        .sort((a, b) => b.score - a.score || a.item.title.localeCompare(b.item.title))
    },
    matchedActions () {
      return this.scoredActions.map(entry => entry.item)
    },
    resourceTotalCount () {
      return this.resourceGroups.reduce((sum, group) => sum + group.items.length, 0)
    },
    tabs () {
      return [
        {
          key: 'all',
          label: this.$t('label.all'),
          count: this.resourceTotalCount + this.matchedPages.length + this.matchedActions.length
        },
        {
          key: 'resources',
          label: this.$t('label.resources'),
          count: this.resourceTotalCount
        },
        {
          key: 'pages',
          label: this.$t('label.pages'),
          count: this.matchedPages.length
        },
        {
          key: 'actions',
          label: this.$t('label.actions'),
          count: this.matchedActions.length
        }
      ]
    },
    rawGroups () {
      const groups = []
      const showResources = this.activeTab === 'all' || this.activeTab === 'resources'
      const showPages = this.activeTab === 'all' || this.activeTab === 'pages'
      const showActions = this.activeTab === 'all' || this.activeTab === 'actions'

      if (showResources && this.trimmedQuery.length >= MIN_REMOTE_QUERY_LENGTH) {
        for (const group of this.resourceGroups) {
          const items = [...group.items]
          if (group.count > group.items.length) {
            items.push({
              id: `viewall:${group.key}`,
              type: 'viewAll',
              title: `${this.$t('label.view.all')} (${group.count})`,
              subtitle: this.$t(group.label),
              icon: '',
              route: {
                path: group.listPath,
                query: { keyword: this.trimmedQuery }
              }
            })
          }
          groups.push({
            key: `resource:${group.key}`,
            title: this.$t(group.label),
            count: group.count,
            items
          })
        }
      }

      const pagesGroup = (showPages && this.matchedPages.length > 0)
        ? {
          key: 'pages',
          title: this.trimmedQuery ? this.$t('label.pages') : this.$t('label.suggested.pages'),
          items: this.matchedPages
        }
        : null

      const actionsGroup = (showActions && this.matchedActions.length > 0)
        ? {
          key: 'actions',
          title: this.$t('label.quick.actions'),
          items: this.matchedActions
        }
        : null

      const topActionScore = this.scoredActions.length > 0 ? this.scoredActions[0].score : 0
      const topPageScore = this.scoredPages.length > 0 ? this.scoredPages[0].score : 0
      const prioritizeActions = Boolean(this.trimmedQuery) && topActionScore >= 75 && topActionScore > topPageScore

      if (prioritizeActions) {
        if (actionsGroup) groups.push(actionsGroup)
        if (pagesGroup) groups.push(pagesGroup)
      } else {
        if (pagesGroup) groups.push(pagesGroup)
        if (actionsGroup) groups.push(actionsGroup)
      }

      return groups
    },
    displayGroups () {
      let flatIndex = 0
      return this.rawGroups.map(group => ({
        ...group,
        items: group.items.map(item => ({
          ...item,
          flatIndex: flatIndex++
        }))
      }))
    },
    flatItems () {
      const items = []
      for (const group of this.displayGroups) {
        for (const item of group.items) {
          items.push(item)
        }
      }
      return items
    },
    showMinCharsHint () {
      if (this.activeTab !== 'all' && this.activeTab !== 'resources') {
        return false
      }
      return this.trimmedQuery.length < MIN_REMOTE_QUERY_LENGTH
    },
    showNoResults () {
      if (!this.trimmedQuery) {
        return false
      }
      if (this.loadingResources && (this.activeTab === 'all' || this.activeTab === 'resources')) {
        return false
      }
      if (this.activeTab === 'resources' && this.trimmedQuery.length < MIN_REMOTE_QUERY_LENGTH) {
        return false
      }
      return this.flatItems.length === 0
    }
  },
  watch: {
    query () {
      this.activeIndex = 0
      this.scheduleResourceSearch()
    },
    activeTab () {
      this.activeIndex = 0
    },
    visible (isOpen) {
      if (isOpen) {
        this.activeIndex = 0
        this.$nextTick(() => {
          if (this.$refs.searchInput && typeof this.$refs.searchInput.focus === 'function') {
            this.$refs.searchInput.focus()
            this.$refs.searchInput.select()
          }
        })
      } else {
        this.cancelPendingSearch()
      }
    }
  },
  mounted () {
    window.addEventListener('keydown', this.handleGlobalKeydown)
    eventBus.on('open-global-search', this.openModal)
  },
  beforeUnmount () {
    window.removeEventListener('keydown', this.handleGlobalKeydown)
    eventBus.off('open-global-search', this.openModal)
    this.cancelPendingSearch()
  },
  methods: {
    openModal () {
      this.visible = true
    },
    closeModal () {
      this.visible = false
    },
    clearQuery () {
      this.query = ''
      this.resourceGroups = []
      this.activeIndex = 0
      this.cancelPendingSearch()
      this.$nextTick(() => {
        if (this.$refs.searchInput && typeof this.$refs.searchInput.focus === 'function') {
          this.$refs.searchInput.focus()
        }
      })
    },
    setActiveTab (tabKey) {
      this.activeTab = tabKey
      this.$nextTick(() => {
        if (this.$refs.searchInput && typeof this.$refs.searchInput.focus === 'function') {
          this.$refs.searchInput.focus()
        }
      })
    },
    handleGlobalKeydown (event) {
      const key = (event.key || '').toLowerCase()
      if ((event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && key === 'k') {
        event.preventDefault()
        if (this.visible) {
          this.closeModal()
        } else {
          this.openModal()
        }
        return
      }
      if (!this.visible && event.key === '/' && !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey) {
        if (isEditableTarget(event.target)) {
          return
        }
        event.preventDefault()
        this.openModal()
      }
    },
    handleModalKeydown (event) {
      if (event.key === 'ArrowDown') {
        event.preventDefault()
        this.moveActive(1)
      } else if (event.key === 'ArrowUp') {
        event.preventDefault()
        this.moveActive(-1)
      } else if (event.key === 'Enter') {
        if (this.flatItems.length > 0) {
          event.preventDefault()
          const target = this.flatItems[this.activeIndex] || this.flatItems[0]
          this.selectItem(target)
        }
      } else if (event.key === 'Tab') {
        event.preventDefault()
        const currentIdx = TAB_KEYS.indexOf(this.activeTab)
        const step = event.shiftKey ? -1 : 1
        const nextIdx = (currentIdx + step + TAB_KEYS.length) % TAB_KEYS.length
        this.setActiveTab(TAB_KEYS[nextIdx])
      } else if (event.key === 'Escape') {
        event.preventDefault()
        this.closeModal()
      }
    },
    moveActive (delta) {
      const total = this.flatItems.length
      if (total === 0) {
        return
      }
      this.activeIndex = (this.activeIndex + delta + total) % total
      this.$nextTick(() => {
        const listEl = this.$refs.resultsList
        if (!listEl || typeof listEl.querySelector !== 'function') {
          return
        }
        const activeEl = listEl.querySelector(`[data-gs-index="${this.activeIndex}"]`)
        if (activeEl && typeof activeEl.scrollIntoView === 'function') {
          activeEl.scrollIntoView({ block: 'nearest' })
        }
      })
    },
    selectItem (item) {
      if (!item || !item.route) {
        return
      }
      this.closeModal()
      this.$router.push(item.route).catch(() => {})
    },
    cancelPendingSearch () {
      if (this.debounceTimer) {
        clearTimeout(this.debounceTimer)
        this.debounceTimer = null
      }
      this.searchRequestId += 1
      this.loadingResources = false
    },
    scheduleResourceSearch () {
      this.cancelPendingSearch()
      const q = this.trimmedQuery
      if (q.length < MIN_REMOTE_QUERY_LENGTH) {
        this.resourceGroups = []
        return
      }
      this.loadingResources = true
      this.debounceTimer = setTimeout(() => {
        this.debounceTimer = null
        this.executeResourceSearch(q)
      }, DEBOUNCE_MS)
    },
    async executeResourceSearch (keyword) {
      const requestId = ++this.searchRequestId
      const providers = getAccessibleResourceProviders(this.apis, this.roleType)
      if (providers.length === 0) {
        if (requestId === this.searchRequestId) {
          this.resourceGroups = []
          this.loadingResources = false
        }
        return
      }

      this.loadingResources = true

      const settled = await Promise.allSettled(
        providers.map(provider => {
          const params = {
            ...provider.params,
            keyword,
            page: 1,
            pagesize: REMOTE_PAGE_SIZE
          }
          return getAPI(provider.api, params).then(json => {
            const response = json && json[provider.responseKey]
            const rawItems = (response && response[provider.itemsKey]) || []
            const count = (response && typeof response.count === 'number') ? response.count : rawItems.length
            if (!Array.isArray(rawItems) || rawItems.length === 0) {
              return null
            }
            return {
              key: provider.key,
              label: provider.label,
              listPath: provider.listPath,
              count,
              items: rawItems.map(item => ({
                id: `resource:${provider.key}:${item.id}`,
                type: 'resource',
                title: provider.getTitle(item),
                subtitle: provider.getSubtitle(item),
                state: provider.getState(item),
                icon: provider.icon,
                route: { path: `${provider.listPath}/${item.id}` }
              }))
            }
          })
        })
      )

      if (requestId !== this.searchRequestId) {
        return
      }

      this.resourceGroups = settled
        .filter(result => result.status === 'fulfilled' && result.value)
        .map(result => result.value)
      this.loadingResources = false
    }
  }
}
</script>

<style lang="less">
.global-search-kbd {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 22px;
  height: 22px;
  padding: 0 6px;
  border-radius: 5px;
  border: 1px solid rgba(0, 0, 0, 0.14);
  background-color: rgba(0, 0, 0, 0.04);
  color: rgba(0, 0, 0, 0.65);
  font-family: inherit;
  font-size: 11px;
  font-weight: 500;
  line-height: 1;
  letter-spacing: 0.01em;
  vertical-align: middle;

  &--icon {
    width: 22px;
    padding: 0;
    font-size: 11px;

    .anticon {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      line-height: 1;
    }
  }
}

.global-search-modal {
  .ant-modal {
    top: 72px;
    padding-bottom: 24px;
    max-width: calc(100vw - 24px);
  }

  .ant-modal-content {
    border-radius: 12px;
    overflow: hidden;
    background-color: rgba(255, 255, 255, 0.65);
    border: 1px solid rgba(255, 255, 255, 0.55);
    backdrop-filter: blur(18px) saturate(160%);
    -webkit-backdrop-filter: blur(18px) saturate(160%);
    box-shadow: 0 16px 48px rgba(0, 0, 0, 0.14);
  }

  .ant-modal-body {
    padding: 0;
  }

  .gs-container {
    display: flex;
    flex-direction: column;
  }

  .gs-input-bar {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 12px 16px;
    border-bottom: 1px solid rgba(0, 0, 0, 0.06);
  }

  .gs-input-icon {
    flex-shrink: 0;
    font-size: 16px;
    color: rgba(0, 0, 0, 0.45);
  }

  .gs-input {
    flex: 1;
    min-width: 0;
    border: none;
    outline: none;
    background: transparent;
    font-size: 15px;
    line-height: 24px;
    color: rgba(0, 0, 0, 0.85);

    &::placeholder {
      color: rgba(0, 0, 0, 0.4);
    }
  }

  .gs-input-spin {
    flex-shrink: 0;
  }

  .gs-clear-btn,
  .gs-esc-btn {
    border: none;
    background: transparent;
    padding: 0;
    cursor: pointer;
    flex-shrink: 0;
    display: inline-flex;
    align-items: center;
    color: rgba(0, 0, 0, 0.45);

    &:hover {
      color: rgba(0, 0, 0, 0.75);
    }
  }

  .gs-tabs {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 8px 16px;
    border-bottom: 1px solid rgba(0, 0, 0, 0.06);
    overflow-x: auto;
  }

  .gs-tab {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    height: 28px;
    padding: 0 12px;
    border-radius: 14px;
    border: 1px solid #e8e8e8;
    background-color: #fafafa;
    color: rgba(0, 0, 0, 0.65);
    font-size: 12px;
    font-weight: 500;
    cursor: pointer;
    white-space: nowrap;
    transition: all 0.15s ease;

    &:hover {
      border-color: #f6871f;
      color: #d46b08;
    }

    &--active {
      border-color: #f6871f;
      background-color: rgba(246, 135, 31, 0.1);
      color: #d46b08;
    }
  }

  .gs-tab-count {
    font-size: 11px;
    opacity: 0.78;
  }

  .gs-results {
    max-height: 55vh;
    overflow-y: auto;
    padding: 8px 0;
  }

  .gs-hint-banner {
    display: flex;
    align-items: center;
    gap: 8px;
    margin: 2px 16px 8px;
    padding: 8px 12px;
    border-radius: 8px;
    background-color: #fafafa;
    border: 1px dashed #e8e8e8;
    color: rgba(0, 0, 0, 0.55);
    font-size: 12px;
  }

  .gs-group {
    &:not(:last-child) {
      margin-bottom: 8px;
    }
  }

  .gs-group-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 4px 16px;
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: rgba(0, 0, 0, 0.45);
  }

  .gs-group-count {
    font-weight: 500;
  }

  .gs-item {
    display: flex;
    align-items: center;
    gap: 10px;
    width: 100%;
    padding: 8px 16px;
    border: none;
    background: transparent;
    color: rgba(0, 0, 0, 0.85);
    text-align: left;
    cursor: pointer;
    transition: background-color 0.1s ease;

    &--active {
      background-color: rgba(246, 135, 31, 0.1);
    }

    &--view-all {
      color: #d46b08;
      font-size: 13px;
    }
  }

  .gs-item-icon {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    width: 24px;
    height: 24px;
    border-radius: 6px;
    background-color: #f5f5f5;
    color: rgba(0, 0, 0, 0.65);
    font-size: 14px;
  }

  .gs-item--active .gs-item-icon {
    background-color: rgba(246, 135, 31, 0.16);
    color: #d46b08;
  }

  .gs-item-content {
    display: flex;
    flex-direction: column;
    min-width: 0;
    flex: 1;
  }

  .gs-item-title {
    font-size: 14px;
    font-weight: 500;
    line-height: 1.3;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .gs-item-subtitle {
    font-size: 12px;
    line-height: 1.3;
    color: rgba(0, 0, 0, 0.45);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .gs-item-state {
    flex-shrink: 0;
    font-size: 12px;
  }

  .gs-item-badge {
    flex-shrink: 0;
    padding: 1px 6px;
    border-radius: 4px;
    background-color: #f5f5f5;
    color: rgba(0, 0, 0, 0.55);
    font-size: 11px;
  }

  .gs-item-arrow {
    flex-shrink: 0;
    font-size: 12px;
  }

  .gs-empty {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 8px;
    padding: 36px 16px;
    color: rgba(0, 0, 0, 0.45);
    font-size: 13px;
  }

  .gs-empty-icon {
    font-size: 24px;
    opacity: 0.6;
  }

  .gs-footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 10px 16px;
    border-top: 1px solid rgba(0, 0, 0, 0.06);
    background-color: rgba(250, 250, 250, 0.5);
    font-size: 12px;
    color: rgba(0, 0, 0, 0.5);
  }

  .gs-footer-hints {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 14px;
  }

  .gs-footer-hint {
    display: inline-flex;
    align-items: center;
    gap: 5px;
  }

  .gs-footer-hint-label {
    font-size: 12px;
    font-weight: 500;
    line-height: 1;
  }

  .gs-footer-scope {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    max-width: 180px;
    padding: 2px 8px;
    border-radius: 10px;
    background-color: rgba(246, 135, 31, 0.12);
    color: #d46b08;
    font-size: 11px;
    font-weight: 500;
    overflow: hidden;
    white-space: nowrap;

    span:last-child {
      overflow: hidden;
      text-overflow: ellipsis;
    }
  }
}

.dark-mode {
  .global-search-kbd {
    background-color: rgba(255, 255, 255, 0.08);
    border-color: rgba(255, 255, 255, 0.16);
    color: rgba(255, 255, 255, 0.8);
  }

  .global-search-modal {
    .ant-modal-content {
      background-color: rgba(22, 27, 34, 0.62);
      border: 1px solid rgba(255, 255, 255, 0.14);
      backdrop-filter: blur(18px) saturate(160%);
      -webkit-backdrop-filter: blur(18px) saturate(160%);
      box-shadow: 0 16px 48px rgba(0, 0, 0, 0.5);
    }

    .gs-input-bar,
    .gs-tabs,
    .gs-footer {
      border-color: rgba(255, 255, 255, 0.08);
    }

    .gs-input-icon,
    .gs-clear-btn,
    .gs-esc-btn {
      color: rgba(255, 255, 255, 0.55);

      &:hover {
        color: rgba(255, 255, 255, 0.85);
      }
    }

    .gs-input {
      color: rgba(255, 255, 255, 0.94);

      &::placeholder {
        color: rgba(255, 255, 255, 0.42);
      }
    }

    .gs-tab {
      background-color: #1f242c;
      border-color: #30363d;
      color: rgba(255, 255, 255, 0.72);

      &:hover,
      &--active {
        border-color: #ff9d42;
        background-color: rgba(246, 135, 31, 0.16);
        color: #ff9d42;
      }
    }

    .gs-hint-banner {
      background-color: #1c2128;
      border-color: #30363d;
      color: rgba(255, 255, 255, 0.6);
    }

    .gs-group-header,
    .gs-item-subtitle,
    .gs-empty,
    .gs-footer {
      color: rgba(255, 255, 255, 0.55);
    }

    .gs-item {
      color: rgba(255, 255, 255, 0.88);

      &--active {
        background-color: rgba(246, 135, 31, 0.16);
      }

      &--view-all {
        color: #ff9d42;
      }
    }

    .gs-item-icon {
      background-color: #21262d;
      color: rgba(255, 255, 255, 0.72);
    }

    .gs-item--active .gs-item-icon {
      background-color: rgba(246, 135, 31, 0.24);
      color: #ff9d42;
    }

    .gs-item-badge {
      background-color: #21262d;
      color: rgba(255, 255, 255, 0.65);
    }

    .gs-footer {
      background-color: rgba(13, 17, 23, 0.5);
    }

    .gs-footer-scope {
      background-color: rgba(246, 135, 31, 0.16);
      color: #ff9d42;
    }
  }
}
</style>
