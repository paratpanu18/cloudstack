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
    :width="modalWidth"
    :maskStyle="maskStyle"
    :transitionName="'gs-modal-fade'"
    wrapClassName="global-search-modal"
    @cancel="closeModal">
    <div
      class="gs-container"
      :class="{ 'gs-container--split': showPreviewPane }"
      @keydown="handleModalKeydown">
      <div class="gs-input-bar">
        <search-outlined class="gs-input-icon" />
        <button
          v-if="activeScopeChip"
          type="button"
          class="gs-scope-chip"
          :title="$t('label.clear')"
          @click="clearScope">
          <span>{{ activeScopeChip }}</span>
          <close-outlined class="gs-scope-chip-x" />
        </button>
        <input
          ref="searchInput"
          v-model="query"
          type="text"
          class="gs-input"
          role="combobox"
          aria-expanded="true"
          aria-autocomplete="list"
          :aria-controls="listboxId"
          :aria-activedescendant="activeItemDomId"
          :placeholder="inputPlaceholder"
          autocomplete="off"
          spellcheck="false" />
        <button
          v-if="query || activeScope"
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

      <div class="gs-progress-track">
        <div v-if="loadingResources" class="gs-progress-bar" />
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
          <span v-if="effectiveQuery && tab.count > 0" class="gs-tab-count">{{ tab.count }}</span>
        </button>
        <span v-if="parsedQuery.intent !== 'text' && effectiveQuery" class="gs-intent-badge">
          {{ intentLabel }}
        </span>
        <span v-if="parsedQuery.stateFilter" class="gs-intent-badge gs-intent-badge--state">
          {{ parsedQuery.stateFilter }}
        </span>
      </div>

      <div class="gs-body">
        <div
          :id="listboxId"
          ref="resultsList"
          role="listbox"
          class="gs-results"
          @mousemove="handlePointerMove">
          <!-- Recent Searches chips when empty -->
          <div v-if="showRecentSearches" class="gs-recent-searches">
            <div class="gs-group-header">
              <span>{{ $t('label.global.search.recent.searches') }}</span>
              <button type="button" class="gs-inline-link" @click="handleClearRecentSearches">
                {{ $t('label.clear') }}
              </button>
            </div>
            <div class="gs-chip-row">
              <button
                v-for="entry in recentSearches"
                :key="entry.query"
                type="button"
                class="gs-query-chip"
                @click="applyRecentSearch(entry.query)">
                <history-outlined class="gs-query-chip-icon" />
                <span>{{ entry.query }}</span>
              </button>
            </div>
          </div>

          <!-- Skeleton shimmer while waiting for first remote batch -->
          <div v-if="showSkeleton" class="gs-skeleton-wrap" aria-hidden="true">
            <div v-for="n in 3" :key="n" class="gs-skeleton-row">
              <span class="gs-skeleton-icon" />
              <span class="gs-skeleton-lines">
                <span class="gs-skeleton-line gs-skeleton-line--title" />
                <span class="gs-skeleton-line gs-skeleton-line--sub" />
              </span>
            </div>
          </div>

          <!-- Grouped items -->
          <div v-for="group in displayGroups" :key="group.key" class="gs-group">
            <div class="gs-group-header gs-group-header--sticky">
              <span>{{ group.title }}</span>
              <span v-if="group.count !== undefined" class="gs-group-count">{{ group.count }}</span>
            </div>
            <button
              v-for="item in group.items"
              :id="itemDomId(item.flatIndex)"
              :key="item.id"
              type="button"
              role="option"
              :aria-selected="item.flatIndex === activeIndex"
              :data-gs-index="item.flatIndex"
              :class="[
                'gs-item',
                {
                  'gs-item--active': item.flatIndex === activeIndex,
                  'gs-item--view-all': item.type === 'viewAll'
                }
              ]"
              @mouseenter="onItemHover(item.flatIndex)"
              @click="selectItem(item)">
              <span class="gs-item-icon">
                <render-icon v-if="typeof item.icon === 'string' && item.icon" :icon="item.icon" />
                <font-awesome-icon v-else-if="Array.isArray(item.icon)" :icon="item.icon" />
                <render-icon v-else-if="item.icon && typeof item.icon === 'object'" :svgIcon="item.icon" />
                <arrow-right-outlined v-else />
              </span>
              <span class="gs-item-content">
                <span class="gs-item-title">
                  <template v-for="(seg, sIdx) in highlightTitle(item)" :key="sIdx">
                    <mark v-if="seg.match" class="gs-mark">{{ seg.text }}</mark>
                    <span v-else>{{ seg.text }}</span>
                  </template>
                </span>
                <span v-if="item.subtitle" class="gs-item-subtitle">{{ item.subtitle }}</span>
              </span>
              <span v-if="item.pinned" class="gs-reason-pill gs-reason-pill--pin" :title="$t('label.global.search.pinned')">
                <pushpin-outlined />
              </span>
              <span v-else-if="item.matchReason" class="gs-reason-pill">
                {{ formatReasonLabel(item.matchReason) }}
              </span>
              <span v-if="item.metaTime" class="gs-item-time">{{ item.metaTime }}</span>
              <span v-if="item.state" class="gs-item-state">
                <status :text="item.state" :displayText="true" />
              </span>
              <span v-if="item.type === 'action' || item.type === 'command'" class="gs-item-badge">
                {{ item.type === 'command' ? $t('label.global.search.command') : $t('label.action') }}
              </span>
              <span v-else-if="item.type === 'viewAll'" class="gs-item-arrow">
                <arrow-right-outlined />
              </span>
              <span v-else-if="item.flatIndex === activeIndex" class="gs-enter-hint">
                <enter-outlined />
              </span>
            </button>
          </div>

          <!-- Tier 3 on-demand expansion -->
          <div v-if="showExpandTier3" class="gs-expand-bar">
            <button type="button" class="gs-expand-btn" @click="expandTier3Search">
              <search-outlined />
              <span>{{ expandTier3Label }}</span>
            </button>
          </div>

          <!-- Actionable empty / zero-result state (no NaCl Docs link) -->
          <div v-if="showNoResults" class="gs-empty">
            <search-outlined class="gs-empty-icon" />
            <span class="gs-empty-title">{{ $t('message.global.search.no.results') }}</span>
            <div v-if="didYouMeanSuggestions.length > 0" class="gs-empty-suggestions">
              <span class="gs-empty-label">{{ $t('label.global.search.did.you.mean') }}</span>
              <button
                v-for="suggestion in didYouMeanSuggestions"
                :key="suggestion.id"
                type="button"
                class="gs-query-chip"
                @click="selectItem(suggestion)">
                <span>{{ suggestion.title }}</span>
              </button>
            </div>
            <div class="gs-empty-actions">
              <button
                v-if="activeProjectName && !searchAllProjects"
                type="button"
                class="gs-fallback-btn gs-fallback-btn--primary"
                @click="toggleAllProjectsScope">
                <project-outlined />
                <span>{{ $t('label.global.search.all.projects') }}</span>
              </button>
              <button
                v-if="fallbackCreateAction"
                type="button"
                class="gs-fallback-btn"
                @click="selectItem(fallbackCreateAction)">
                <plus-outlined />
                <span>{{ fallbackCreateAction.title }}</span>
              </button>
              <button
                v-if="hasApiDocsRoute"
                type="button"
                class="gs-fallback-btn"
                @click="openApiDocs">
                <read-outlined />
                <span>{{ $t('label.api.docs') }}</span>
              </button>
            </div>
          </div>

          <!-- Subtle discovery tip when idle -->
          <div v-if="!effectiveQuery && !activeScope" class="gs-tip-line">
            <bulb-outlined />
            <span>{{ $t('message.global.search.tips') }}</span>
          </div>
        </div>

        <!-- Dual-Pane Resource Preview (desktop only) -->
        <aside v-if="showPreviewPane && previewItem" class="gs-preview">
          <div class="gs-preview-head">
            <span class="gs-preview-icon">
              <render-icon v-if="typeof previewItem.icon === 'string' && previewItem.icon" :icon="previewItem.icon" />
              <font-awesome-icon v-else-if="Array.isArray(previewItem.icon)" :icon="previewItem.icon" />
              <render-icon v-else-if="previewItem.icon && typeof previewItem.icon === 'object'" :svgIcon="previewItem.icon" />
              <file-text-outlined v-else />
            </span>
            <div class="gs-preview-head-text">
              <div class="gs-preview-title" :title="previewItem.title">{{ previewItem.title }}</div>
              <div class="gs-preview-kind">
                <span>{{ previewItem.providerLabel || previewItem.subtitle }}</span>
                <status v-if="previewItem.state" :text="previewItem.state" :displayText="true" />
              </div>
            </div>
            <button
              type="button"
              :class="['gs-pin-btn', { 'gs-pin-btn--active': isItemPinned(previewItem.id) }]"
              :title="isItemPinned(previewItem.id) ? $t('label.global.search.unpin') : $t('label.global.search.pin')"
              @click="handleTogglePin(previewItem)">
              <pushpin-outlined />
            </button>
          </div>

          <div v-if="previewFields.length > 0" class="gs-preview-fields">
            <div v-for="field in previewFields" :key="field.key" class="gs-preview-field">
              <span class="gs-preview-label">{{ field.label }}</span>
              <span class="gs-preview-value-wrap">
                <a
                  v-if="field.link"
                  :href="field.link"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="gs-preview-link">
                  <span :class="{ 'gs-mono': field.mono }">{{ field.value }}</span>
                  <export-outlined />
                </a>
                <span v-else :class="['gs-preview-value', { 'gs-mono': field.mono }]" :title="field.value">
                  {{ field.value }}
                </span>
                <button
                  v-if="field.copyable"
                  type="button"
                  class="gs-copy-btn"
                  :title="$t('label.copy')"
                  @click="copyValue(field.value)">
                  <copy-outlined />
                </button>
              </span>
            </div>
          </div>

          <div class="gs-preview-actions">
            <button
              type="button"
              class="gs-preview-action gs-preview-action--primary"
              @click="selectItem(previewItem)">
              <arrow-right-outlined />
              <span>{{ $t('label.global.search.open.details') }}</span>
            </button>
            <button
              v-if="previewItem.route"
              type="button"
              class="gs-preview-action"
              @click="openInNewTab(previewItem)">
              <export-outlined />
              <span>{{ $t('label.global.search.new.tab') }}</span>
            </button>
            <button
              v-if="canOpenVmConsole(previewItem)"
              type="button"
              class="gs-preview-action"
              :disabled="previewActionBusy"
              @click="openVmConsole(previewItem)">
              <code-outlined />
              <span>{{ $t('label.view.console') }}</span>
            </button>
            <button
              v-if="canStartVm(previewItem)"
              type="button"
              class="gs-preview-action"
              :disabled="previewActionBusy"
              @click="runVmPowerAction(previewItem, 'startVirtualMachine')">
              <caret-right-outlined />
              <span>{{ $t('label.action.start.instance') }}</span>
            </button>
            <button
              v-if="canStopVm(previewItem)"
              type="button"
              class="gs-preview-action"
              :disabled="previewActionBusy"
              @click="runVmPowerAction(previewItem, 'stopVirtualMachine')">
              <poweroff-outlined />
              <span>{{ $t('label.action.stop.instance') }}</span>
            </button>
            <button
              v-if="canStopVm(previewItem)"
              type="button"
              class="gs-preview-action"
              :disabled="previewActionBusy"
              @click="runVmPowerAction(previewItem, 'rebootVirtualMachine')">
              <reload-outlined />
              <span>{{ $t('label.action.reboot.instance') }}</span>
            </button>
          </div>
        </aside>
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
          <span class="gs-footer-hint gs-footer-hint--desktop">
            <kbd class="global-search-kbd">{{ modKeyLabel }}</kbd>
            <kbd class="global-search-kbd global-search-kbd--icon" aria-label="Enter">
              <enter-outlined />
            </kbd>
            <span class="gs-footer-hint-label">{{ $t('label.global.search.new.tab') }}</span>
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
        <button
          v-if="activeProjectName"
          type="button"
          :class="['gs-footer-scope', { 'gs-footer-scope--all': searchAllProjects }]"
          :title="$t('label.global.search.toggle.scope')"
          @click="toggleAllProjectsScope">
          <project-outlined />
          <span>{{ searchAllProjects ? $t('label.global.search.all.projects') : activeProjectName }}</span>
        </button>
      </div>
    </div>
  </a-modal>
</template>

<script>
import { EnterOutlined, ExportOutlined, HistoryOutlined, PushpinOutlined } from '@ant-design/icons-vue'
import { getAPI, postAPI } from '@/api'
import eventBus from '@/config/eventBus'
import Status from '@/components/widgets/Status'
import {
  CACHE_TTL_MS,
  DEBOUNCE_MS,
  MAX_SUGGESTED_PAGES,
  MAX_TIER1_PROVIDERS,
  MIN_REMOTE_QUERY_LENGTH,
  REMOTE_PAGE_SIZE,
  SUGGESTED_PAGE_PATHS
} from '@/config/globalSearch'
import {
  buildDynamicRegistry,
  buildHighlightSegments,
  extractListResponse,
  isEditableTarget,
  parseSearchQuery,
  resolveTagItemRoute,
  smartScoreMatch
} from '@/utils/globalSearch'
import {
  clearAllSearchMemory,
  clearRecentSearches,
  formatRelativeTime,
  getFrecencyMap,
  loadSearchMemory,
  recordFrecency,
  recordRecentResource,
  recordRecentSearch,
  togglePinnedItem
} from '@/utils/globalSearchMemory'

const TAB_KEYS = ['all', 'resources', 'pages', 'actions', 'commands']
const PROXY_CACHE_TTL_MS = 60000

export default {
  name: 'GlobalSearch',
  components: {
    EnterOutlined,
    ExportOutlined,
    HistoryOutlined,
    PushpinOutlined,
    Status
  },
  data () {
    return {
      visible: false,
      query: '',
      activeTab: 'all',
      activeScope: null,
      activeScopeLabel: '',
      activeIndex: 0,
      loadingResources: false,
      hasCompletedRemote: false,
      resourceGroups: [],
      tier3Expanded: false,
      searchAllProjects: false,
      debounceTimer: null,
      searchRequestId: 0,
      abortController: null,
      resultCache: new Map(),
      proxyCache: null,
      projectsList: [],
      projectsLoaded: false,
      searchMemory: loadSearchMemory('default'),
      currentContext: null,
      viewportWidth: typeof window !== 'undefined' ? window.innerWidth : 1280,
      ignoreNextHover: false,
      previewActionBusy: false,
      listboxId: 'global-search-listbox'
    }
  },
  computed: {
    userId () {
      return (this.$store.getters.userInfo && this.$store.getters.userInfo.id) || 'default'
    },
    apis () {
      return this.$store.getters.apis || {}
    },
    roleType () {
      return (this.$store.getters.userInfo && this.$store.getters.userInfo.roletype) || ''
    },
    activeProject () {
      return this.$store.getters.project || {}
    },
    activeProjectId () {
      return (this.activeProject && this.activeProject.id) ? String(this.activeProject.id) : ''
    },
    activeProjectName () {
      return this.activeProjectId ? (this.activeProject.name || this.activeProject.displaytext || '') : ''
    },
    isMac () {
      if (typeof navigator === 'undefined') return false
      return /Mac|iPhone|iPod|iPad/i.test(navigator.platform || navigator.userAgent || '')
    },
    modKeyLabel () {
      return this.isMac ? '⌘' : 'Ctrl'
    },
    maskStyle () {
      return {
        backgroundColor: this.$store.getters.darkMode
          ? 'rgba(0, 0, 0, 0.48)'
          : 'rgba(15, 23, 42, 0.28)'
      }
    },
    trimmedQuery () {
      return (this.query || '').trim()
    },
    parsedQuery () {
      return parseSearchQuery(this.query, this.activeScope)
    },
    effectiveQuery () {
      return (this.parsedQuery.keyword || this.parsedQuery.text || '').trim()
    },
    activeScopeChip () {
      if (this.activeScope) {
        return this.activeScopeLabel || this.activeScope
      }
      if (this.parsedQuery.scope && this.parsedQuery.scopeLabel) {
        return `${this.parsedQuery.scopeLabel}:`
      }
      return ''
    },
    inputPlaceholder () {
      return this.$t('label.global.search.placeholder')
    },
    intentLabel () {
      const map = {
        uuid: 'UUID',
        ip: 'IP',
        domain: 'Domain / URL',
        tag: 'Tag'
      }
      return map[this.parsedQuery.intent] || ''
    },
    frecencyMap () {
      return getFrecencyMap(this.searchMemory)
    },
    registry () {
      const routes = (this.$store.state.permission && this.$store.state.permission.addRouters) || []
      return buildDynamicRegistry({
        routes,
        apis: this.apis,
        roleType: this.roleType,
        translate: key => this.$t(key),
        runtimeConfig: this.$config || {},
        frecencyMap: this.frecencyMap
      })
    },
    accessiblePages () {
      return this.registry.pages
    },
    accessibleActions () {
      return this.registry.quickActions
    },
    accessibleProviders () {
      return this.registry.resourceProviders
    },
    hasApiDocsRoute () {
      return this.accessiblePages.some(p => p.path === '/apidocs/' || p.path === '/apidocs')
    },
    tier1Providers () {
      return this.accessibleProviders.filter(p => p.tier === 1).slice(0, MAX_TIER1_PROVIDERS)
    },
    tier2Providers () {
      const tier1Keys = new Set(this.tier1Providers.map(p => p.key))
      return this.accessibleProviders.filter(p => !tier1Keys.has(p.key) && (p.tier === 1 || p.tier === 2))
    },
    tier3Providers () {
      return this.accessibleProviders.filter(p => p.tier >= 3)
    },
    recentSearches () {
      return this.searchMemory.recentSearches || []
    },
    pinnedItems () {
      return (this.searchMemory.pinned || []).map(item => ({
        ...item,
        pinned: true
      }))
    },
    recentResourceItems () {
      return (this.searchMemory.recentResources || []).map(item => ({
        ...item,
        metaTime: formatRelativeTime(item.visitedAt)
      }))
    },
    contextualItems () {
      const ctx = this.currentContext
      if (!ctx || !ctx.resource || !ctx.resource.id || this.$route?.path !== ctx.path) {
        return []
      }
      const items = []
      const res = ctx.resource
      const name = res.displayname || res.name || res.username || res.id

      if (res.ipaddress || (Array.isArray(res.nic) && res.nic[0]?.ipaddress)) {
        const ip = res.ipaddress || res.nic[0].ipaddress
        items.push({
          id: `ctx:copyip:${res.id}`,
          type: 'command',
          title: `${this.$t('label.copy')} IP (${ip})`,
          subtitle: name,
          icon: 'copy-outlined',
          matchReason: 'context',
          keywords: 'copy ip address คัดลอก ไอพี',
          handler: () => this.copyValue(ip)
        })
      }
      items.push({
        id: `ctx:copyid:${res.id}`,
        type: 'command',
        title: `${this.$t('label.copyid')}`,
        subtitle: res.id,
        icon: 'copy-outlined',
        matchReason: 'context',
        keywords: 'copy id uuid คัดลอก',
        handler: () => this.copyValue(res.id)
      })
      if (ctx.routeName === 'vm' && 'createConsoleEndpoint' in this.apis && res.state === 'Running') {
        items.push({
          id: `ctx:console:${res.id}`,
          type: 'command',
          title: this.$t('label.view.console'),
          subtitle: name,
          icon: 'code-outlined',
          matchReason: 'context',
          keywords: 'console vnc terminal คอนโซล',
          handler: () => this.openVmConsole({ raw: res, providerKey: 'vm' })
        })
      }
      if (Array.isArray(ctx.actions)) {
        for (const action of ctx.actions) {
          if (!action || !action.dataView || !action.api || !(action.api in this.apis)) {
            continue
          }
          if (typeof action.show === 'function') {
            let visible = false
            try {
              visible = Boolean(action.show(res, this.$store))
            } catch (e) {
              visible = false
            }
            if (!visible) continue
          }
          if (['startVirtualMachine', 'stopVirtualMachine', 'rebootVirtualMachine'].includes(action.api)) {
            items.push({
              id: `ctx:action:${action.api}:${res.id}`,
              type: 'command',
              title: this.$t(action.label || action.api),
              subtitle: name,
              icon: action.icon || 'thunderbolt-outlined',
              matchReason: 'context',
              keywords: `${action.api} ${this.$t(action.label || '')}`,
              handler: () => this.runVmPowerAction({ raw: res, providerKey: 'vm', title: name }, action.api)
            })
          }
        }
      }
      return items
    },
    workspaceCommands () {
      const commands = []
      const isDark = Boolean(this.$store.getters.darkMode)
      commands.push({
        id: 'cmd:toggle-dark-mode',
        type: 'command',
        title: this.$t(isDark ? 'label.light.mode' : 'label.dark.mode'),
        subtitle: this.$t('label.settings'),
        icon: isDark ? 'bulb-outlined' : 'eye-outlined',
        keywords: 'theme dark light mode appearance ธีม มืด สว่าง',
        handler: () => {
          this.$store.dispatch('SetDarkMode', !isDark)
        }
      })

      if ('listProjects' in this.apis) {
        if (this.activeProjectId) {
          commands.push({
            id: 'cmd:project:default',
            type: 'command',
            title: `${this.$t('label.global.search.switch.project')}: ${this.$t('label.default.view')}`,
            subtitle: this.$t('label.projects'),
            icon: 'project-outlined',
            keywords: 'switch project default view exit project สลับ โปรเจกต์',
            handler: () => this.switchProject({ id: 0, name: this.$t('label.default.view') })
          })
        }
        const projectPool = this.projectsList.length > 0 ? this.projectsList : (this.$store.getters.allProjects || [])
        for (const proj of projectPool.slice(0, 15)) {
          if (!proj || !proj.id || String(proj.id) === this.activeProjectId) continue
          commands.push({
            id: `cmd:project:${proj.id}`,
            type: 'command',
            title: `${this.$t('label.global.search.switch.project')}: ${proj.displaytext || proj.name}`,
            subtitle: proj.domain || this.$t('label.projects'),
            icon: 'project-outlined',
            keywords: `switch project ${proj.name || ''} ${proj.displaytext || ''} สลับ โปรเจกต์`,
            handler: () => this.switchProject(proj)
          })
        }
      }

      if (this.hasApiDocsRoute) {
        commands.push({
          id: 'cmd:api-docs',
          type: 'command',
          title: this.$t('label.api.docs'),
          subtitle: '/apidocs/',
          icon: 'read-outlined',
          route: { path: '/apidocs/' },
          keywords: 'api docs reference documentation'
        })
      }

      if (this.recentSearches.length > 0 || this.recentResourceItems.length > 0) {
        commands.push({
          id: 'cmd:clear-history',
          type: 'command',
          title: this.$t('label.global.search.clear.history'),
          subtitle: '',
          icon: 'delete-outlined',
          keywords: 'clear reset history recent ล้าง ประวัติ',
          handler: () => {
            this.searchMemory = clearAllSearchMemory(this.userId)
            this.$message.success(this.$t('label.cleared'))
          }
        })
      }

      return commands
    },
    suggestedPages () {
      const ranked = this.accessiblePages.map(page => {
        const frecency = this.frecencyMap[`page:${page.path}`] || 0
        const defaultIdx = SUGGESTED_PAGE_PATHS.indexOf(page.path)
        const base = defaultIdx === -1 ? 0 : (SUGGESTED_PAGE_PATHS.length - defaultIdx)
        return { page, rank: frecency * 10 + base }
      })
      ranked.sort((a, b) => b.rank - a.rank || a.page.title.localeCompare(b.page.title))
      return ranked.slice(0, MAX_SUGGESTED_PAGES).map(({ page }) => ({
        id: page.id,
        type: 'page',
        title: page.title,
        subtitle: page.sectionTitle || '',
        icon: page.icon,
        route: { path: page.path },
        pinned: this.isItemPinned(page.id)
      }))
    },
    scoredPages () {
      const q = this.parsedQuery.keyword || this.parsedQuery.text
      if (!q) {
        return this.suggestedPages.map(page => ({ item: page, score: 1 }))
      }
      return this.accessiblePages
        .map(page => {
          const match = smartScoreMatch(
            q,
            page.title,
            `${page.sectionTitle} ${page.keywords}`,
            [],
            { acronym: page.acronym }
          )
          const frecencyBonus = match.score > 0 ? Math.min(12, this.frecencyMap[`page:${page.path}`] || 0) : 0
          return {
            item: {
              id: page.id,
              type: 'page',
              title: page.title,
              subtitle: page.sectionTitle || '',
              icon: page.icon,
              route: { path: page.path },
              matchReason: match.matchReason,
              pinned: this.isItemPinned(page.id)
            },
            score: match.score > 0 ? match.score + frecencyBonus : 0
          }
        })
        .filter(entry => entry.score > 0)
        .sort((a, b) => b.score - a.score || a.item.title.localeCompare(b.item.title))
        .slice(0, 8)
    },
    matchedPages () {
      return this.scoredPages.map(entry => entry.item)
    },
    scoredActions () {
      const q = this.parsedQuery.keyword || this.parsedQuery.text
      if (!q) {
        return this.accessibleActions.slice(0, 8).map(action => ({ item: action, score: 1 }))
      }
      return this.accessibleActions
        .map(action => {
          const match = smartScoreMatch(q, action.title, action.keywords, action.aliases, {
            acronym: action.acronym,
            verbGroups: action.verbGroups,
            nouns: action.nouns
          })
          const frecencyBonus = match.score > 0 ? Math.min(12, this.frecencyMap[action.id] || 0) : 0
          return {
            item: {
              ...action,
              matchReason: match.matchReason
            },
            score: match.score > 0 ? match.score + frecencyBonus : 0
          }
        })
        .filter(entry => entry.score > 0)
        .sort((a, b) => b.score - a.score || a.item.title.localeCompare(b.item.title))
        .slice(0, 10)
    },
    matchedActions () {
      return this.scoredActions.map(entry => entry.item)
    },
    scoredCommands () {
      const allCommands = [...this.contextualItems, ...this.workspaceCommands]
      const q = this.parsedQuery.keyword || this.parsedQuery.text
      if (!q) {
        return allCommands.slice(0, 6).map(cmd => ({ item: cmd, score: 1 }))
      }
      return allCommands
        .map(cmd => {
          const match = smartScoreMatch(q, cmd.title, `${cmd.subtitle || ''} ${cmd.keywords || ''}`)
          return {
            item: {
              ...cmd,
              matchReason: cmd.matchReason || match.matchReason
            },
            score: match.score
          }
        })
        .filter(entry => entry.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, 8)
    },
    matchedCommands () {
      return this.scoredCommands.map(entry => entry.item)
    },
    resourceTotalCount () {
      return this.resourceGroups.reduce((sum, group) => sum + group.items.length, 0)
    },
    tabs () {
      return [
        {
          key: 'all',
          label: this.$t('label.all'),
          count: this.resourceTotalCount + this.matchedPages.length + this.matchedActions.length + this.matchedCommands.length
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
        },
        {
          key: 'commands',
          label: this.$t('label.global.search.commands'),
          count: this.matchedCommands.length
        }
      ]
    },
    rawGroups () {
      const groups = []
      const scope = this.parsedQuery.scope
      const q = this.effectiveQuery
      const isIdle = !q && !scope

      const showResources = (this.activeTab === 'all' || this.activeTab === 'resources') &&
        (!scope || !['__pages__', '__actions__', '__commands__'].includes(scope))
      const showPages = (this.activeTab === 'all' || this.activeTab === 'pages') &&
        (!scope || scope === '__pages__')
      const showActions = (this.activeTab === 'all' || this.activeTab === 'actions') &&
        (!scope || scope === '__actions__')
      const showCommands = (this.activeTab === 'all' || this.activeTab === 'commands') &&
        (!scope || scope === '__commands__')

      // Idle state: show context, pinned, and recently visited first
      if (isIdle && this.activeTab === 'all') {
        if (this.contextualItems.length > 0) {
          groups.push({
            key: 'context',
            title: `${this.$t('label.global.search.current.item')}: ${this.currentContext?.resource?.displayname || this.currentContext?.resource?.name || ''}`,
            items: this.contextualItems
          })
        }
        if (this.pinnedItems.length > 0) {
          groups.push({
            key: 'pinned',
            title: this.$t('label.global.search.pinned'),
            items: this.pinnedItems
          })
        }
        if (this.recentResourceItems.length > 0) {
          groups.push({
            key: 'recent',
            title: this.$t('label.global.search.recent.visited'),
            items: this.recentResourceItems
          })
        }
      }

      if (showResources && (q.length >= MIN_REMOTE_QUERY_LENGTH || this.parsedQuery.intent === 'uuid' || this.parsedQuery.intent === 'tag')) {
        for (const group of this.resourceGroups) {
          const items = [...group.items]
          if (group.count > group.items.length && group.viewAllRoute) {
            items.push({
              id: `viewall:${group.key}`,
              type: 'viewAll',
              title: `${this.$t('label.view.all')} (${group.count})`,
              subtitle: this.$t(group.label),
              icon: '',
              route: group.viewAllRoute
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
          title: q ? this.$t('label.pages') : this.$t('label.suggested.pages'),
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

      const commandsGroup = (showCommands && this.matchedCommands.length > 0)
        ? {
          key: 'commands',
          title: this.$t('label.global.search.commands'),
          items: isIdle ? this.workspaceCommands.slice(0, 4) : this.matchedCommands
        }
        : null

      const topActionScore = this.scoredActions.length > 0 ? this.scoredActions[0].score : 0
      const topPageScore = this.scoredPages.length > 0 ? this.scoredPages[0].score : 0
      const prioritizeActions = Boolean(q) && topActionScore >= 75 && topActionScore > topPageScore

      if (prioritizeActions) {
        if (actionsGroup) groups.push(actionsGroup)
        if (pagesGroup) groups.push(pagesGroup)
      } else {
        if (pagesGroup) groups.push(pagesGroup)
        if (actionsGroup) groups.push(actionsGroup)
      }
      if (commandsGroup) groups.push(commandsGroup)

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
    activeItem () {
      return this.flatItems[this.activeIndex] || null
    },
    activeItemDomId () {
      return this.activeItem ? this.itemDomId(this.activeIndex) : ''
    },
    previewItem () {
      const item = this.activeItem
      if (!item || item.type !== 'resource') {
        return null
      }
      return item
    },
    previewFields () {
      if (!this.previewItem) return []
      const fields = this.previewItem.previewFields || []
      return fields.filter(f => f && f.value !== undefined && f.value !== null && String(f.value).trim() !== '')
    },
    showPreviewPane () {
      return this.viewportWidth >= 900 && Boolean(this.previewItem)
    },
    modalWidth () {
      return this.showPreviewPane ? 860 : 640
    },
    showRecentSearches () {
      return !this.effectiveQuery && !this.activeScope && this.activeTab === 'all' && this.recentSearches.length > 0
    },
    showSkeleton () {
      return this.loadingResources &&
        this.resourceGroups.length === 0 &&
        (this.activeTab === 'all' || this.activeTab === 'resources') &&
        this.effectiveQuery.length >= MIN_REMOTE_QUERY_LENGTH
    },
    showExpandTier3 () {
      return !this.tier3Expanded &&
        !this.loadingResources &&
        this.hasCompletedRemote &&
        !this.parsedQuery.scope &&
        this.tier3Providers.length > 0 &&
        this.effectiveQuery.length >= MIN_REMOTE_QUERY_LENGTH &&
        (this.activeTab === 'all' || this.activeTab === 'resources')
    },
    expandTier3Label () {
      const names = this.tier3Providers.slice(0, 3).map(p => this.$t(p.label)).join(', ')
      const more = this.tier3Providers.length > 3 ? ` +${this.tier3Providers.length - 3}` : ''
      return `${this.$t('label.global.search.more.categories')} (${names}${more})`
    },
    showNoResults () {
      if (!this.effectiveQuery) return false
      if (this.loadingResources && (this.activeTab === 'all' || this.activeTab === 'resources')) return false
      return this.flatItems.length === 0
    },
    didYouMeanSuggestions () {
      if (!this.showNoResults) return []
      const q = this.effectiveQuery.toLowerCase()
      const pool = [...this.accessiblePages, ...this.accessibleActions]
      return pool
        .map(item => ({
          item,
          score: smartScoreMatch(q, item.title, item.keywords || '', item.aliases || []).score
        }))
        .filter(e => e.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, 3)
        .map(e => e.item)
    },
    fallbackCreateAction () {
      if (!this.showNoResults) return null
      const q = this.effectiveQuery.toLowerCase()
      return this.accessibleActions.find(a =>
        q.length >= 2 && a.title.toLowerCase().includes(q)
      ) || this.accessibleActions.find(a => a.api === 'deployVirtualMachine') || null
    }
  },
  watch: {
    query () {
      this.activeIndex = 0
      this.tier3Expanded = false
      this.scheduleResourceSearch()
    },
    activeTab () {
      this.activeIndex = 0
    },
    userId () {
      this.reloadMemory()
    },
    '$route.path' (newPath) {
      if (this.currentContext && this.currentContext.path !== newPath) {
        this.currentContext = null
      }
    },
    visible (isOpen) {
      if (isOpen) {
        this.activeIndex = 0
        this.reloadMemory()
        this.ensureProjectsLoaded()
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
    this.reloadMemory()
    window.addEventListener('keydown', this.handleGlobalKeydown)
    window.addEventListener('resize', this.handleResize)
    eventBus.on('open-global-search', this.openModal)
    eventBus.on('resource-visited', this.handleResourceVisited)
  },
  beforeUnmount () {
    window.removeEventListener('keydown', this.handleGlobalKeydown)
    window.removeEventListener('resize', this.handleResize)
    eventBus.off('open-global-search', this.openModal)
    eventBus.off('resource-visited', this.handleResourceVisited)
    this.cancelPendingSearch()
  },
  methods: {
    itemDomId (idx) {
      return `${this.listboxId}-opt-${idx}`
    },
    handleResize () {
      this.viewportWidth = window.innerWidth
    },
    reloadMemory () {
      this.searchMemory = loadSearchMemory(this.userId)
    },
    handleResourceVisited (payload) {
      if (!payload || !payload.resource || !payload.resource.id) {
        return
      }
      this.currentContext = payload
      const res = payload.resource
      const title = res.displayname || res.name || res.username || res.ipaddress || res.id
      const subtitle = [res.zonename, res.ipaddress || res.nic?.[0]?.ipaddress, res.account].filter(Boolean).slice(0, 2).join(' · ')
      this.searchMemory = recordRecentResource(this.userId, {
        id: `resource:${payload.routeName}:${res.id}`,
        providerKey: payload.routeName,
        title,
        subtitle,
        state: res.state || '',
        icon: payload.icon || 'file-text-outlined',
        route: { path: payload.path },
        projectId: this.activeProjectId
      })
    },
    isItemPinned (id) {
      return (this.searchMemory.pinned || []).some(p => p.id === id)
    },
    handleTogglePin (item) {
      this.searchMemory = togglePinnedItem(this.userId, item)
    },
    handleClearRecentSearches () {
      this.searchMemory = clearRecentSearches(this.userId)
    },
    applyRecentSearch (term) {
      this.query = term
      this.$nextTick(() => {
        if (this.$refs.searchInput) this.$refs.searchInput.focus()
      })
    },
    highlightTitle (item) {
      if (!item || item.type === 'viewAll') {
        return [{ text: item?.title || '', match: false }]
      }
      return buildHighlightSegments(item.title, this.effectiveQuery)
    },
    formatReasonLabel (reason) {
      const labels = {
        ip: 'IP',
        domain: 'Domain',
        tag: 'Tag',
        uuid: 'UUID',
        alias: 'Alias',
        acronym: 'Acronym',
        fuzzy: 'Fuzzy',
        context: 'Current'
      }
      return labels[reason] || reason
    },
    openModal () {
      this.visible = true
    },
    closeModal () {
      this.visible = false
    },
    clearScope () {
      if (this.activeScope) {
        this.activeScope = null
        this.activeScopeLabel = ''
      } else if (this.parsedQuery.scope) {
        this.query = this.parsedQuery.text || ''
      }
      this.scheduleResourceSearch()
    },
    clearQuery () {
      this.query = ''
      this.activeScope = null
      this.activeScopeLabel = ''
      this.resourceGroups = []
      this.hasCompletedRemote = false
      this.tier3Expanded = false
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
    toggleAllProjectsScope () {
      this.searchAllProjects = !this.searchAllProjects
      this.resultCache.clear()
      this.proxyCache = null
      if (this.effectiveQuery.length >= MIN_REMOTE_QUERY_LENGTH) {
        this.executeResourceSearch(this.query)
      }
    },
    expandTier3Search () {
      this.tier3Expanded = true
      this.executeResourceSearch(this.query, { includeTier3: true })
    },
    openApiDocs () {
      this.closeModal()
      this.$router.push({ path: '/apidocs/' }).catch(() => {})
    },
    ensureProjectsLoaded () {
      if (this.projectsLoaded || !('listProjects' in this.apis)) {
        return
      }
      this.projectsLoaded = true
      getAPI('listProjects', { listall: true, details: 'min', pagesize: 30, ignoreproject: true })
        .then(json => {
          const { items } = extractListResponse(json)
          this.projectsList = items || []
        })
        .catch(() => {
          this.projectsLoaded = false
        })
    },
    switchProject (project) {
      this.closeModal()
      this.$store.dispatch('ProjectView', project.id)
      this.$store.dispatch('SetProject', project)
      this.$store.dispatch('ToggleTheme', project.id ? 'dark' : 'light')
      this.$message.success(`${this.$t('message.switch.to')} "${project.displaytext || project.name}"`)
      if (this.$route.name !== 'dashboard') {
        this.$router.push({ name: 'dashboard' }).catch(() => {})
      }
    },
    copyValue (value) {
      if (!value) return
      const text = String(value)
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        navigator.clipboard.writeText(text).then(() => {
          this.$message.success(this.$t('label.copied.clipboard'))
        }).catch(() => {
          this.$message.error(this.$t('message.copy.failed'))
        })
      } else if (typeof this.$copyText === 'function') {
        this.$copyText(text)
        this.$message.success(this.$t('label.copied.clipboard'))
      }
    },
    canOpenVmConsole (item) {
      return item && item.providerKey === 'vm' && 'createConsoleEndpoint' in this.apis && item.state === 'Running'
    },
    canStartVm (item) {
      return item && item.providerKey === 'vm' && 'startVirtualMachine' in this.apis && item.state === 'Stopped'
    },
    canStopVm (item) {
      return item && item.providerKey === 'vm' && 'stopVirtualMachine' in this.apis && item.state === 'Running'
    },
    async openVmConsole (item) {
      const vmId = item?.raw?.id
      if (!vmId) return
      this.previewActionBusy = true
      try {
        const json = await postAPI('createConsoleEndpoint', { virtualmachineid: vmId })
        const endpoint = json?.createconsoleendpointresponse?.consoleendpoint
        if (endpoint && endpoint.success && endpoint.url) {
          window.open(endpoint.url, '_blank')
          this.closeModal()
        } else {
          this.$notification.error({
            message: this.$t('error.execute.api.failed'),
            description: endpoint?.details || ''
          })
        }
      } catch (error) {
        this.$notifyError(error)
      } finally {
        this.previewActionBusy = false
      }
    },
    async runVmPowerAction (item, apiName) {
      const vmId = item?.raw?.id
      if (!vmId) return
      this.previewActionBusy = true
      try {
        await postAPI(apiName, { id: vmId })
        this.$message.success(`${this.$t(apiName === 'startVirtualMachine' ? 'label.action.start.instance' : apiName === 'stopVirtualMachine' ? 'label.action.stop.instance' : 'label.action.reboot.instance')}: ${item.title || vmId}`)
        this.resultCache.clear()
        this.closeModal()
      } catch (error) {
        this.$notifyError(error)
      } finally {
        this.previewActionBusy = false
      }
    },
    onItemHover (idx) {
      if (this.ignoreNextHover) return
      this.activeIndex = idx
    },
    handlePointerMove () {
      this.ignoreNextHover = false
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
      } else if (event.key === 'Home') {
        event.preventDefault()
        this.activeIndex = 0
        this.ignoreNextHover = true
        this.scrollActiveIntoView()
      } else if (event.key === 'End') {
        event.preventDefault()
        this.activeIndex = Math.max(0, this.flatItems.length - 1)
        this.ignoreNextHover = true
        this.scrollActiveIntoView()
      } else if (event.key === 'Enter') {
        if (this.flatItems.length > 0) {
          event.preventDefault()
          const target = this.flatItems[this.activeIndex] || this.flatItems[0]
          if ((event.ctrlKey || event.metaKey) && target.route) {
            this.openInNewTab(target)
          } else {
            this.selectItem(target)
          }
        }
      } else if (event.key === 'Backspace' && !this.query && this.activeScope) {
        this.clearScope()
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
      if (total === 0) return
      this.ignoreNextHover = true
      this.activeIndex = (this.activeIndex + delta + total) % total
      this.scrollActiveIntoView()
    },
    scrollActiveIntoView () {
      this.$nextTick(() => {
        const listEl = this.$refs.resultsList
        if (!listEl || typeof listEl.querySelector !== 'function') return
        const activeEl = listEl.querySelector(`[data-gs-index="${this.activeIndex}"]`)
        if (activeEl && typeof activeEl.scrollIntoView === 'function') {
          activeEl.scrollIntoView({ block: 'nearest' })
        }
      })
    },
    openInNewTab (item) {
      if (!item || !item.route || !this.$router || typeof this.$router.resolve !== 'function') return
      const resolved = this.$router.resolve(item.route)
      if (resolved && resolved.href) {
        window.open(resolved.href, '_blank', 'noopener,noreferrer')
      }
    },
    selectItem (item) {
      if (!item) return
      if (item.type === 'resource' && this.trimmedQuery) {
        this.searchMemory = recordRecentSearch(this.userId, this.trimmedQuery)
      }
      if (item.id) {
        this.searchMemory = recordFrecency(this.userId, item.id)
      }
      if (typeof item.handler === 'function') {
        this.closeModal()
        item.handler()
        return
      }
      if (!item.route) return
      this.closeModal()
      this.$router.push(item.route).catch(() => {})
    },
    cancelPendingSearch () {
      if (this.debounceTimer) {
        clearTimeout(this.debounceTimer)
        this.debounceTimer = null
      }
      if (this.abortController) {
        try {
          this.abortController.abort()
        } catch (e) {
          // ignore
        }
        this.abortController = null
      }
      this.searchRequestId += 1
      this.loadingResources = false
    },
    scheduleResourceSearch () {
      this.cancelPendingSearch()
      const parsed = this.parsedQuery
      const q = (parsed.keyword || parsed.text || '').trim()
      const canRunRemote = q.length >= MIN_REMOTE_QUERY_LENGTH || parsed.intent === 'uuid' || parsed.intent === 'tag'
      if (!canRunRemote || ['__pages__', '__actions__', '__commands__'].includes(parsed.scope)) {
        this.resourceGroups = []
        this.hasCompletedRemote = false
        return
      }
      this.loadingResources = true
      this.debounceTimer = setTimeout(() => {
        this.debounceTimer = null
        this.executeResourceSearch(this.query)
      }, DEBOUNCE_MS)
    },
    buildScopeKey () {
      return this.searchAllProjects ? 'all' : (this.activeProjectId || 'default')
    },
    findPrefixCachedResult (scopeKey, providerKey, term) {
      const lower = term.toLowerCase()
      const now = Date.now()
      for (let len = lower.length - 1; len >= MIN_REMOTE_QUERY_LENGTH; len--) {
        const prefix = lower.slice(0, len)
        const key = `${scopeKey}|${providerKey}|keyword|${prefix}`
        const cached = this.resultCache.get(key)
        if (cached && cached.complete && (now - cached.at) < CACHE_TTL_MS) {
          return cached.items
        }
      }
      return null
    },
    filterItemsLocally (rawItems, provider, parsed, enforceTextMatch = false) {
      const q = (parsed.keyword || parsed.text || '').toLowerCase()
      return rawItems.filter(item => {
        if (parsed.stateFilter) {
          const itemState = String(provider.getState(item) || '').toLowerCase()
          if (itemState !== parsed.stateFilter) return false
        }
        if (!enforceTextMatch || parsed.intent === 'uuid' || !q) return true
        const hay = provider.getSearchText
          ? provider.getSearchText(item).toLowerCase()
          : `${provider.getTitle(item)} ${provider.getSubtitle(item)} ${item.id || ''}`.toLowerCase()
        return hay.includes(q)
      })
    },
    formatProviderGroup (provider, rawItems, count, parsed, matchReason = '', enforceTextMatch = false) {
      const filtered = this.filterItemsLocally(rawItems, provider, parsed, enforceTextMatch)
      if (filtered.length === 0) return null
      const q = parsed.keyword || parsed.text || ''
      const viewAllRoute = provider.getViewAllRoute ? provider.getViewAllRoute(q) : { path: provider.listPath, query: { keyword: q } }
      return {
        key: provider.key,
        label: provider.label,
        listPath: provider.listPath,
        priority: provider.priority || 40,
        count: Math.max(count || 0, filtered.length),
        viewAllRoute,
        items: filtered.slice(0, REMOTE_PAGE_SIZE).map(item => ({
          id: `resource:${provider.key}:${item.id || item.name}`,
          type: 'resource',
          providerKey: provider.key,
          providerLabel: this.$t(provider.label),
          title: provider.getTitle(item),
          subtitle: provider.getSubtitle(item),
          state: provider.getState(item),
          icon: provider.icon,
          matchReason: matchReason || (parsed.intent === 'uuid' ? 'uuid' : parsed.intent === 'ip' ? 'ip' : parsed.intent === 'domain' ? 'domain' : ''),
          raw: item,
          previewFields: provider.getPreviewFields ? provider.getPreviewFields(item) : [],
          route: provider.getItemRoute ? provider.getItemRoute(item) : { path: `${provider.listPath}/${item.id}` }
        }))
      }
    },
    upsertResourceGroup (group, requestId) {
      if (requestId !== this.searchRequestId || !group) return
      const next = this.resourceGroups.filter(g => g.key !== group.key)
      next.push(group)
      next.sort((a, b) => (b.priority || 0) - (a.priority || 0))
      this.resourceGroups = next
    },
    async querySingleProvider (provider, parsed, signal, scopeKey) {
      const isUuid = parsed.intent === 'uuid'
      const term = isUuid ? parsed.uuid : (parsed.domain || parsed.keyword || parsed.text)
      if (!term) return null

      // Client-side cached provider (e.g., listInstanceProxies has no server keyword filter)
      if (provider.clientFilter) {
        const now = Date.now()
        let allItems = null
        if (this.proxyCache && this.proxyCache.scopeKey === scopeKey && (now - this.proxyCache.at) < PROXY_CACHE_TTL_MS) {
          allItems = this.proxyCache.items
        } else {
          const params = { ...provider.params }
          if (this.searchAllProjects) params.projectid = '-1'
          const json = await getAPI(provider.api, params, { signal })
          allItems = extractListResponse(json).items
          this.proxyCache = { scopeKey, at: now, items: allItems }
        }
        const reason = parsed.intent === 'domain' ? 'domain' : ''
        return this.formatProviderGroup(provider, allItems, allItems.length, parsed, reason, true)
      }

      if (isUuid && !provider.supportsId) return null
      if (!isUuid && !provider.supportsKeyword) return null

      const mode = isUuid ? 'id' : 'keyword'
      const cacheKey = `${scopeKey}|${provider.key}|${mode}|${term.toLowerCase()}`
      const now = Date.now()
      const exactCached = this.resultCache.get(cacheKey)
      if (exactCached && (now - exactCached.at) < CACHE_TTL_MS) {
        return this.formatProviderGroup(provider, exactCached.items, exactCached.count, parsed, '', false)
      }

      // Prefix refinement: avoid hitting API when previous shorter query already returned complete set
      if (!isUuid) {
        const prefixItems = this.findPrefixCachedResult(scopeKey, provider.key, term)
        if (prefixItems) {
          return this.formatProviderGroup(provider, prefixItems, prefixItems.length, parsed, '', true)
        }
      }

      const params = {
        ...provider.params,
        page: 1,
        pagesize: REMOTE_PAGE_SIZE
      }
      if (isUuid) {
        params.id = parsed.uuid
      } else {
        params.keyword = term
      }
      if (this.searchAllProjects && !provider.params?.ignoreproject) {
        params.projectid = '-1'
      }

      const json = await getAPI(provider.api, params, { signal })
      const { items, count } = extractListResponse(json)
      this.resultCache.set(cacheKey, {
        at: now,
        items,
        count,
        complete: count <= items.length
      })
      return this.formatProviderGroup(provider, items, count, parsed)
    },
    async queryTags (parsed, signal) {
      if (!('listTags' in this.apis) || !parsed.tagFilter) return null
      const params = { listall: true, pagesize: REMOTE_PAGE_SIZE, page: 1 }
      if (parsed.tagFilter.key) params.key = parsed.tagFilter.key
      if (parsed.tagFilter.value) params.value = parsed.tagFilter.value
      if (this.searchAllProjects) params.projectid = '-1'
      const json = await getAPI('listTags', params, { signal })
      const { items, count } = extractListResponse(json)
      if (!items.length) return null
      const mapped = items
        .map(tag => {
          const route = resolveTagItemRoute(tag)
          if (!route) return null
          return {
            id: `resource:tag:${tag.resourcetype}:${tag.resourceid}:${tag.key}`,
            type: 'resource',
            providerKey: 'tag',
            providerLabel: tag.resourcetype,
            title: `${tag.key}=${tag.value}`,
            subtitle: `${tag.resourcetype} · ${tag.resourceid}`,
            state: '',
            icon: 'tag-outlined',
            matchReason: 'tag',
            raw: tag,
            previewFields: [
              { key: 'key', label: 'Key', value: tag.key, mono: true },
              { key: 'value', label: 'Value', value: tag.value, mono: true },
              { key: 'resourcetype', label: 'Type', value: tag.resourcetype },
              { key: 'resourceid', label: 'UUID', value: tag.resourceid, copyable: true, mono: true }
            ],
            route
          }
        })
        .filter(Boolean)
      if (!mapped.length) return null
      return {
        key: 'tag',
        label: 'label.tags',
        listPath: '/vm',
        priority: 95,
        count,
        items: mapped
      }
    },
    async executeResourceSearch (rawInput, options = {}) {
      const parsed = parseSearchQuery(rawInput, this.activeScope)
      const q = (parsed.keyword || parsed.text || '').trim()
      if (!q && parsed.intent !== 'uuid' && parsed.intent !== 'tag') {
        this.resourceGroups = []
        this.loadingResources = false
        return
      }

      const requestId = ++this.searchRequestId
      if (this.abortController) {
        try {
          this.abortController.abort()
        } catch (e) {
          // ignore
        }
      }
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null
      this.abortController = controller
      const signal = controller ? controller.signal : undefined
      const scopeKey = this.buildScopeKey()

      this.loadingResources = true
      this.hasCompletedRemote = false
      if (!options.includeTier3) {
        this.resourceGroups = []
      }

      const runProviders = async (providers) => {
        await Promise.allSettled(
          providers.map(async provider => {
            try {
              const group = await this.querySingleProvider(provider, parsed, signal, scopeKey)
              if (group) this.upsertResourceGroup(group, requestId)
            } catch (err) {
              // Isolate failing or aborted providers
            }
          })
        )
      }

      // Specialized Tag search
      if (parsed.intent === 'tag' || parsed.scope === '__tag__') {
        try {
          const tagGroup = await this.queryTags(parsed, signal)
          if (tagGroup) this.upsertResourceGroup(tagGroup, requestId)
        } catch (err) {
          // ignore
        }
        if (requestId === this.searchRequestId) {
          this.loadingResources = false
          this.hasCompletedRemote = true
        }
        return
      }

      // Explicit scoped search
      if (parsed.scope && !['__pages__', '__actions__', '__commands__'].includes(parsed.scope)) {
        const scoped = this.accessibleProviders.filter(p => p.key === parsed.scope)
        await runProviders(scoped)
        if (requestId === this.searchRequestId) {
          this.loadingResources = false
          this.hasCompletedRemote = true
        }
        return
      }

      // Expanding Tier 3 on user click
      if (options.includeTier3) {
        await runProviders(this.tier3Providers)
        if (requestId === this.searchRequestId) {
          this.loadingResources = false
          this.hasCompletedRemote = true
        }
        return
      }

      // Intent-targeted fast path (UUID / IP / Domain)
      if (parsed.intent === 'uuid') {
        const idProviders = this.accessibleProviders.filter(p => p.supportsId)
        await runProviders(idProviders)
        if (requestId === this.searchRequestId) {
          this.loadingResources = false
          this.hasCompletedRemote = true
        }
        return
      }

      if (parsed.intent === 'domain') {
        const domainProviders = this.accessibleProviders.filter(p =>
          ['instanceproxy', 'proxydomains', 'globalsetting'].includes(p.key)
        )
        await runProviders(domainProviders)
        if (requestId === this.searchRequestId) {
          this.loadingResources = false
          this.hasCompletedRemote = true
        }
        return
      }

      if (parsed.intent === 'ip') {
        const ipProviders = this.accessibleProviders.filter(p => p.ipSensitive)
        await runProviders(ipProviders)
        if (requestId === this.searchRequestId) {
          this.loadingResources = false
          this.hasCompletedRemote = true
        }
        return
      }

      // Progressive Tiered search: Tier 1 first, then Tier 2 automatically if few results
      await runProviders(this.tier1Providers)
      if (requestId !== this.searchRequestId) return

      const tier1Hits = this.resourceGroups.reduce((sum, g) => sum + g.items.length, 0)
      if (tier1Hits < 5 && this.tier2Providers.length > 0) {
        await runProviders(this.tier2Providers)
      }

      if (requestId === this.searchRequestId) {
        this.loadingResources = false
        this.hasCompletedRemote = true
      }
    }
  }
}
</script>

<style lang="less">
.gs-modal-fade-enter-active,
.gs-modal-fade-leave-active {
  transition: opacity 0.14s ease, transform 0.14s ease;
}

.gs-modal-fade-enter-from,
.gs-modal-fade-leave-to {
  opacity: 0;
  transform: translateY(-6px) scale(0.985);
}

.global-search-kbd {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 22px;
  height: 22px;
  padding: 0 6px;
  border-radius: 5px;
  border: 1px solid rgba(0, 0, 0, 0.12);
  background-color: rgba(0, 0, 0, 0.04);
  color: rgba(0, 0, 0, 0.62);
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
    top: 68px;
    padding-bottom: 24px;
    max-width: calc(100vw - 24px);
    transition: width 0.16s ease;
  }

  .ant-modal-content {
    border-radius: 14px;
    overflow: hidden;
    background-color: rgba(255, 255, 255, 0.90);
    border: 1px solid rgba(255, 255, 255, 0.72);
    backdrop-filter: blur(24px) saturate(180%);
    -webkit-backdrop-filter: blur(24px) saturate(180%);
    box-shadow:
      0 20px 60px rgba(15, 23, 42, 0.18),
      0 0 0 1px rgba(15, 23, 42, 0.06),
      inset 0 1px 0 rgba(255, 255, 255, 0.85);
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
    padding: 13px 16px;
  }

  .gs-input-icon {
    flex-shrink: 0;
    font-size: 17px;
    color: rgba(0, 0, 0, 0.45);
  }

  .gs-scope-chip {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    height: 24px;
    padding: 0 8px;
    border-radius: 6px;
    border: 1px solid rgba(24, 144, 255, 0.35);
    background-color: rgba(24, 144, 255, 0.12);
    color: #096dd9;
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
    flex-shrink: 0;

    &-x {
      font-size: 10px;
      opacity: 0.75;
    }

    &:hover {
      background-color: rgba(24, 144, 255, 0.18);
    }
  }

  .gs-input {
    flex: 1;
    min-width: 0;
    border: none;
    outline: none;
    background: transparent;
    font-size: 15px;
    line-height: 24px;
    color: rgba(0, 0, 0, 0.88);

    &::placeholder {
      color: rgba(0, 0, 0, 0.4);
    }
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
    color: rgba(0, 0, 0, 0.42);

    &:hover {
      color: rgba(0, 0, 0, 0.78);
    }
  }

  .gs-progress-track {
    position: relative;
    height: 2px;
    width: 100%;
    background-color: rgba(0, 0, 0, 0.05);
    overflow: hidden;
  }

  .gs-progress-bar {
    position: absolute;
    top: 0;
    left: -35%;
    width: 35%;
    height: 100%;
    background: linear-gradient(90deg, transparent, #1890ff, transparent);
    animation: gs-slide 1s ease-in-out infinite;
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
    height: 27px;
    padding: 0 11px;
    border-radius: 999px;
    border: 1px solid transparent;
    background-color: rgba(0, 0, 0, 0.04);
    color: rgba(0, 0, 0, 0.65);
    font-size: 12px;
    font-weight: 500;
    cursor: pointer;
    white-space: nowrap;
    transition: all 0.14s ease;

    &:hover {
      background-color: rgba(24, 144, 255, 0.08);
      color: #096dd9;
    }

    &--active {
      border-color: rgba(24, 144, 255, 0.32);
      background-color: rgba(24, 144, 255, 0.12);
      color: #096dd9;
    }
  }

  .gs-tab-count {
    font-size: 11px;
    opacity: 0.78;
  }

  .gs-intent-badge {
    margin-left: auto;
    padding: 2px 8px;
    border-radius: 999px;
    background-color: rgba(24, 144, 255, 0.10);
    color: #096dd9;
    font-size: 11px;
    font-weight: 600;
    white-space: nowrap;

    &--state {
      margin-left: 0;
      text-transform: capitalize;
      background-color: rgba(82, 196, 26, 0.12);
      color: #389e0d;
    }
  }

  .gs-body {
    display: flex;
    min-height: 180px;
    max-height: 58vh;
  }

  .gs-results {
    flex: 1;
    min-width: 0;
    overflow-y: auto;
    padding: 6px 0 10px;
  }

  .gs-recent-searches {
    padding: 2px 0 8px;
  }

  .gs-chip-row {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    padding: 4px 14px 2px;
  }

  .gs-query-chip {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    height: 26px;
    padding: 0 10px;
    border-radius: 999px;
    border: 1px solid rgba(0, 0, 0, 0.08);
    background-color: rgba(0, 0, 0, 0.03);
    color: rgba(0, 0, 0, 0.72);
    font-size: 12px;
    cursor: pointer;
    transition: all 0.12s ease;

    &:hover {
      border-color: rgba(24, 144, 255, 0.4);
      background-color: rgba(24, 144, 255, 0.08);
      color: #096dd9;
    }

    &-icon {
      font-size: 11px;
      opacity: 0.65;
    }
  }

  .gs-inline-link {
    border: none;
    background: transparent;
    padding: 0;
    font-size: 11px;
    font-weight: 500;
    color: #1890ff;
    cursor: pointer;

    &:hover {
      text-decoration: underline;
    }
  }

  .gs-group {
    &:not(:last-child) {
      margin-bottom: 6px;
    }
  }

  .gs-group-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 5px 16px 4px;
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: rgba(0, 0, 0, 0.45);

    &--sticky {
      position: sticky;
      top: 0;
      z-index: 2;
      background-color: rgba(255, 255, 255, 0.86);
      backdrop-filter: blur(12px);
    }
  }

  .gs-group-count {
    font-weight: 500;
  }

  .gs-item {
    display: flex;
    align-items: center;
    gap: 10px;
    width: calc(100% - 16px);
    margin: 1px 8px;
    padding: 8px 10px;
    border: none;
    border-radius: 8px;
    background: transparent;
    color: rgba(0, 0, 0, 0.86);
    text-align: left;
    cursor: pointer;
    transition: background-color 0.08s ease;

    &--active {
      background-color: rgba(24, 144, 255, 0.11);
    }

    &--view-all {
      color: #096dd9;
      font-size: 13px;
    }
  }

  .gs-item-icon {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    width: 28px;
    height: 28px;
    border-radius: 7px;
    background-color: rgba(0, 0, 0, 0.045);
    color: rgba(0, 0, 0, 0.65);
    font-size: 14px;
  }

  .gs-item--active .gs-item-icon {
    background-color: rgba(24, 144, 255, 0.16);
    color: #096dd9;
  }

  .gs-item-content {
    display: flex;
    flex-direction: column;
    min-width: 0;
    flex: 1;
  }

  .gs-item-title {
    font-size: 13.5px;
    font-weight: 500;
    line-height: 1.3;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .gs-mark {
    background-color: rgba(24, 144, 255, 0.22);
    color: inherit;
    border-radius: 2px;
    padding: 0 1px;
  }

  .gs-item-subtitle {
    font-size: 12px;
    line-height: 1.3;
    color: rgba(0, 0, 0, 0.46);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .gs-reason-pill {
    flex-shrink: 0;
    padding: 1px 6px;
    border-radius: 4px;
    background-color: rgba(24, 144, 255, 0.10);
    color: #096dd9;
    font-size: 10.5px;
    font-weight: 600;
    letter-spacing: 0.02em;

    &--pin {
      background-color: rgba(250, 173, 20, 0.15);
      color: #d48806;
    }
  }

  .gs-item-time {
    flex-shrink: 0;
    font-size: 11px;
    color: rgba(0, 0, 0, 0.38);
  }

  .gs-item-state {
    flex-shrink: 0;
    font-size: 12px;
  }

  .gs-item-badge {
    flex-shrink: 0;
    padding: 1px 7px;
    border-radius: 5px;
    background-color: rgba(0, 0, 0, 0.05);
    color: rgba(0, 0, 0, 0.56);
    font-size: 11px;
  }

  .gs-item-arrow,
  .gs-enter-hint {
    flex-shrink: 0;
    font-size: 12px;
    color: #096dd9;
    opacity: 0.85;
  }

  .gs-skeleton-wrap {
    padding: 6px 14px;
  }

  .gs-skeleton-row {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 8px 0;
  }

  .gs-skeleton-icon {
    width: 28px;
    height: 28px;
    border-radius: 7px;
    background: linear-gradient(90deg, rgba(0, 0, 0, 0.05) 25%, rgba(0, 0, 0, 0.09) 50%, rgba(0, 0, 0, 0.05) 75%);
    background-size: 200% 100%;
    animation: gs-shimmer 1.2s ease-in-out infinite;
  }

  .gs-skeleton-lines {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .gs-skeleton-line {
    height: 10px;
    border-radius: 4px;
    background: linear-gradient(90deg, rgba(0, 0, 0, 0.05) 25%, rgba(0, 0, 0, 0.09) 50%, rgba(0, 0, 0, 0.05) 75%);
    background-size: 200% 100%;
    animation: gs-shimmer 1.2s ease-in-out infinite;

    &--title {
      width: 52%;
    }

    &--sub {
      width: 34%;
      height: 8px;
    }
  }

  .gs-expand-bar {
    padding: 6px 12px 2px;
  }

  .gs-expand-btn {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    width: 100%;
    justify-content: center;
    height: 32px;
    border-radius: 8px;
    border: 1px dashed rgba(0, 0, 0, 0.14);
    background: transparent;
    color: rgba(0, 0, 0, 0.6);
    font-size: 12px;
    font-weight: 500;
    cursor: pointer;
    transition: all 0.12s ease;

    &:hover {
      border-color: #1890ff;
      color: #096dd9;
      background-color: rgba(24, 144, 255, 0.06);
    }
  }

  .gs-empty {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 10px;
    padding: 34px 16px;
    color: rgba(0, 0, 0, 0.48);
    font-size: 13px;
  }

  .gs-empty-icon {
    font-size: 24px;
    opacity: 0.55;
  }

  .gs-empty-title {
    font-weight: 500;
    color: rgba(0, 0, 0, 0.68);
  }

  .gs-empty-suggestions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: center;
    gap: 6px;
  }

  .gs-empty-label {
    font-size: 12px;
  }

  .gs-empty-actions {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 8px;
    margin-top: 4px;
  }

  .gs-fallback-btn {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    height: 30px;
    padding: 0 12px;
    border-radius: 7px;
    border: 1px solid rgba(0, 0, 0, 0.12);
    background-color: rgba(0, 0, 0, 0.03);
    color: rgba(0, 0, 0, 0.78);
    font-size: 12px;
    font-weight: 500;
    cursor: pointer;

    &:hover {
      border-color: #1890ff;
      color: #096dd9;
    }

    &--primary {
      border-color: rgba(24, 144, 255, 0.4);
      background-color: rgba(24, 144, 255, 0.12);
      color: #096dd9;
    }
  }

  .gs-tip-line {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 8px 16px 2px;
    font-size: 11.5px;
    color: rgba(0, 0, 0, 0.42);
  }

  /* Dual-pane preview */
  .gs-preview {
    width: 320px;
    flex-shrink: 0;
    border-left: 1px solid rgba(0, 0, 0, 0.07);
    background-color: rgba(0, 0, 0, 0.018);
    padding: 14px;
    display: flex;
    flex-direction: column;
    gap: 14px;
    overflow-y: auto;
  }

  .gs-preview-head {
    display: flex;
    align-items: flex-start;
    gap: 10px;
  }

  .gs-preview-icon {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 36px;
    height: 36px;
    border-radius: 9px;
    background-color: rgba(24, 144, 255, 0.12);
    color: #096dd9;
    font-size: 18px;
    flex-shrink: 0;
  }

  .gs-preview-head-text {
    flex: 1;
    min-width: 0;
  }

  .gs-preview-title {
    font-size: 14px;
    font-weight: 600;
    color: rgba(0, 0, 0, 0.88);
    word-break: break-word;
  }

  .gs-preview-kind {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-top: 2px;
    font-size: 12px;
    color: rgba(0, 0, 0, 0.5);
  }

  .gs-pin-btn {
    border: none;
    background: transparent;
    color: rgba(0, 0, 0, 0.38);
    padding: 4px;
    border-radius: 6px;
    cursor: pointer;

    &:hover {
      background-color: rgba(0, 0, 0, 0.05);
      color: rgba(0, 0, 0, 0.72);
    }

    &--active {
      color: #d48806;
    }
  }

  .gs-preview-fields {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding-top: 8px;
    border-top: 1px solid rgba(0, 0, 0, 0.06);
  }

  .gs-preview-field {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .gs-preview-label {
    font-size: 10.5px;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    color: rgba(0, 0, 0, 0.42);
  }

  .gs-preview-value-wrap {
    display: flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
  }

  .gs-preview-value {
    font-size: 12.5px;
    color: rgba(0, 0, 0, 0.82);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .gs-preview-link {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    font-size: 12.5px;
    color: #096dd9;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .gs-mono {
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 11.5px;
  }

  .gs-copy-btn {
    border: none;
    background: transparent;
    color: rgba(0, 0, 0, 0.42);
    padding: 2px 4px;
    border-radius: 4px;
    cursor: pointer;
    flex-shrink: 0;

    &:hover {
      background-color: rgba(0, 0, 0, 0.06);
      color: #096dd9;
    }
  }

  .gs-preview-actions {
    margin-top: auto;
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    padding-top: 10px;
    border-top: 1px solid rgba(0, 0, 0, 0.06);
  }

  .gs-preview-action {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    height: 30px;
    padding: 0 10px;
    border-radius: 7px;
    border: 1px solid rgba(0, 0, 0, 0.12);
    background-color: rgba(255, 255, 255, 0.65);
    color: rgba(0, 0, 0, 0.78);
    font-size: 12px;
    font-weight: 500;
    cursor: pointer;
    transition: all 0.12s ease;

    &:hover:not(:disabled) {
      border-color: #1890ff;
      color: #096dd9;
    }

    &:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }

    &--primary {
      width: 100%;
      justify-content: center;
      border-color: rgba(24, 144, 255, 0.4);
      background-color: #1890ff;
      color: #fff;

      &:hover:not(:disabled) {
        background-color: #40a9ff;
        border-color: #40a9ff;
        color: #fff;
      }
    }
  }

  .gs-footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 9px 16px;
    border-top: 1px solid rgba(0, 0, 0, 0.06);
    background-color: rgba(0, 0, 0, 0.02);
    font-size: 12px;
    color: rgba(0, 0, 0, 0.5);
  }

  .gs-footer-hints {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 12px;
  }

  .gs-footer-hint {
    display: inline-flex;
    align-items: center;
    gap: 5px;
  }

  .gs-footer-hint-label {
    font-size: 11.5px;
    font-weight: 500;
    line-height: 1;
  }

  .gs-footer-scope {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    max-width: 210px;
    padding: 3px 9px;
    border-radius: 999px;
    border: 1px solid rgba(24, 144, 255, 0.28);
    background-color: rgba(24, 144, 255, 0.10);
    color: #096dd9;
    font-size: 11px;
    font-weight: 500;
    overflow: hidden;
    white-space: nowrap;
    cursor: pointer;

    &:hover {
      background-color: rgba(24, 144, 255, 0.18);
    }

    &--all {
      border-color: rgba(82, 196, 26, 0.35);
      background-color: rgba(82, 196, 26, 0.12);
      color: #389e0d;
    }

    span:last-child {
      overflow: hidden;
      text-overflow: ellipsis;
    }
  }
}

@media (max-width: 640px) {
  .global-search-modal {
    .ant-modal {
      top: 12px;
      margin: 0 auto;
    }

    .gs-item {
      min-height: 44px;
      padding: 10px;
    }

    .gs-footer-hints {
      display: none;
    }

    .gs-footer {
      justify-content: flex-end;
    }
  }
}

@keyframes gs-slide {
  0% { left: -35%; }
  100% { left: 100%; }
}

@keyframes gs-shimmer {
  0% { background-position: 200% 0; }
  100% { background-position: -200% 0; }
}

.dark-mode {
  .global-search-kbd {
    background-color: rgba(255, 255, 255, 0.08);
    border-color: rgba(255, 255, 255, 0.15);
    color: rgba(255, 255, 255, 0.78);
  }

  .global-search-modal {
    .ant-modal-content {
      background-color: rgba(22, 27, 34, 0.88);
      border: 1px solid rgba(255, 255, 255, 0.14);
      backdrop-filter: blur(24px) saturate(180%);
      -webkit-backdrop-filter: blur(24px) saturate(180%);
      box-shadow:
        0 20px 60px rgba(0, 0, 0, 0.55),
        inset 0 1px 0 rgba(255, 255, 255, 0.08);
    }

    .gs-tabs,
    .gs-footer,
    .gs-preview-fields,
    .gs-preview-actions {
      border-color: rgba(255, 255, 255, 0.08);
    }

    .gs-progress-track {
      background-color: rgba(255, 255, 255, 0.05);
    }

    .gs-input-icon,
    .gs-clear-btn,
    .gs-esc-btn {
      color: rgba(255, 255, 255, 0.55);

      &:hover {
        color: rgba(255, 255, 255, 0.88);
      }
    }

    .gs-input {
      color: rgba(255, 255, 255, 0.94);

      &::placeholder {
        color: rgba(255, 255, 255, 0.4);
      }
    }

    .gs-scope-chip {
      border-color: rgba(64, 169, 255, 0.4);
      background-color: rgba(24, 144, 255, 0.18);
      color: #69c0ff;
    }

    .gs-tab {
      background-color: rgba(255, 255, 255, 0.06);
      color: rgba(255, 255, 255, 0.72);

      &:hover,
      &--active {
        border-color: rgba(64, 169, 255, 0.42);
        background-color: rgba(24, 144, 255, 0.18);
        color: #69c0ff;
      }
    }

    .gs-intent-badge {
      background-color: rgba(24, 144, 255, 0.18);
      color: #69c0ff;

      &--state {
        background-color: rgba(82, 196, 26, 0.18);
        color: #95de64;
      }
    }

    .gs-query-chip {
      border-color: rgba(255, 255, 255, 0.12);
      background-color: rgba(255, 255, 255, 0.05);
      color: rgba(255, 255, 255, 0.78);

      &:hover {
        border-color: rgba(64, 169, 255, 0.48);
        background-color: rgba(24, 144, 255, 0.16);
        color: #69c0ff;
      }
    }

    .gs-group-header {
      color: rgba(255, 255, 255, 0.5);

      &--sticky {
        background-color: rgba(22, 27, 34, 0.9);
      }
    }

    .gs-item-subtitle,
    .gs-item-time,
    .gs-empty,
    .gs-footer,
    .gs-tip-line,
    .gs-preview-kind,
    .gs-preview-label {
      color: rgba(255, 255, 255, 0.52);
    }

    .gs-empty-title,
    .gs-preview-title {
      color: rgba(255, 255, 255, 0.9);
    }

    .gs-item {
      color: rgba(255, 255, 255, 0.88);

      &--active {
        background-color: rgba(24, 144, 255, 0.18);
      }

      &--view-all {
        color: #69c0ff;
      }
    }

    .gs-mark {
      background-color: rgba(64, 169, 255, 0.28);
    }

    .gs-item-icon {
      background-color: rgba(255, 255, 255, 0.07);
      color: rgba(255, 255, 255, 0.74);
    }

    .gs-item--active .gs-item-icon {
      background-color: rgba(24, 144, 255, 0.26);
      color: #69c0ff;
    }

    .gs-reason-pill {
      background-color: rgba(24, 144, 255, 0.18);
      color: #69c0ff;

      &--pin {
        background-color: rgba(250, 173, 20, 0.2);
        color: #ffc53d;
      }
    }

    .gs-item-badge {
      background-color: rgba(255, 255, 255, 0.08);
      color: rgba(255, 255, 255, 0.68);
    }

    .gs-item-arrow,
    .gs-enter-hint {
      color: #69c0ff;
    }

    .gs-skeleton-icon,
    .gs-skeleton-line {
      background: linear-gradient(90deg, rgba(255, 255, 255, 0.05) 25%, rgba(255, 255, 255, 0.11) 50%, rgba(255, 255, 255, 0.05) 75%);
      background-size: 200% 100%;
    }

    .gs-expand-btn,
    .gs-fallback-btn,
    .gs-preview-action {
      border-color: rgba(255, 255, 255, 0.14);
      background-color: rgba(255, 255, 255, 0.05);
      color: rgba(255, 255, 255, 0.82);

      &:hover:not(:disabled) {
        border-color: rgba(64, 169, 255, 0.5);
        color: #69c0ff;
        background-color: rgba(24, 144, 255, 0.12);
      }

      &--primary {
        border-color: #1890ff;
        background-color: #1890ff;
        color: #fff;
      }
    }

    .gs-preview {
      border-left-color: rgba(255, 255, 255, 0.08);
      background-color: rgba(0, 0, 0, 0.16);
    }

    .gs-preview-value {
      color: rgba(255, 255, 255, 0.86);
    }

    .gs-preview-link {
      color: #69c0ff;
    }

    .gs-pin-btn,
    .gs-copy-btn {
      color: rgba(255, 255, 255, 0.48);

      &:hover {
        background-color: rgba(255, 255, 255, 0.08);
        color: #69c0ff;
      }

      &--active {
        color: #ffc53d;
      }
    }

    .gs-footer {
      background-color: rgba(13, 17, 23, 0.52);
    }

    .gs-footer-scope {
      border-color: rgba(64, 169, 255, 0.35);
      background-color: rgba(24, 144, 255, 0.16);
      color: #69c0ff;

      &--all {
        border-color: rgba(149, 222, 100, 0.35);
        background-color: rgba(82, 196, 26, 0.18);
        color: #95de64;
      }
    }
  }
}
</style>
