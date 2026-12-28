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
  <a-layout-sider
    :class="['sider', isDesktop() ? null : 'shadow', theme, fixSiderbar ? 'ant-fixed-sidemenu' : null ]"
    width="256px"
    collapsible
    v-model:collapsed="isCollapsed"
    :trigger="null">
    <logo
      :collapsed="collapsed"/>
    <div class="sider-menu-scroll">
      <s-menu
        :collapsed="isCollapsed"
        :menu="menus"
        :theme="theme"
        :mode="mode"
        @select="onSelect"></s-menu>
    </div>
    <div class="sider-search-footer">
      <a-tooltip
        v-if="isCollapsed"
        placement="right"
        :title="`${$t('label.search')} (${shortcutLabel} / /)`">
        <button
          type="button"
          class="sider-search-btn sider-search-btn--collapsed"
          :aria-label="$t('label.search')"
          @click="openGlobalSearch">
          <search-outlined />
        </button>
      </a-tooltip>
      <button
        v-else
        type="button"
        class="sider-search-btn"
        :aria-label="$t('label.search')"
        @click="openGlobalSearch">
        <search-outlined class="sider-search-icon" />
        <span class="sider-search-text">{{ $t('label.search') }}</span>
        <span class="sider-search-keys">
          <kbd class="sider-search-kbd">/</kbd>
          <kbd class="sider-search-kbd">{{ shortcutLabel }}</kbd>
        </span>
      </button>
    </div>
  </a-layout-sider>

</template>

<script>
import Logo from '../header/Logo'
import SMenu from './index'
import eventBus from '@/config/eventBus'
import { mixin, mixinDevice } from '@/utils/mixin.js'

export default {
  name: 'SideMenu',
  components: { Logo, SMenu },
  mixins: [mixin, mixinDevice],
  props: {
    mode: {
      type: String,
      required: false,
      default: 'inline'
    },
    theme: {
      type: String,
      required: false,
      default: 'dark'
    },
    collapsible: {
      type: Boolean,
      required: false,
      default: false
    },
    collapsed: {
      type: Boolean,
      required: false,
      default: false
    },
    menus: {
      type: Array,
      required: true
    }
  },
  computed: {
    isCollapsed () {
      return this.collapsed
    },
    shortcutLabel () {
      if (typeof navigator === 'undefined') {
        return 'Ctrl K'
      }
      const platform = navigator.platform || navigator.userAgent || ''
      return /Mac|iPhone|iPod|iPad/i.test(platform) ? '⌘K' : 'Ctrl K'
    }
  },
  methods: {
    onSelect (obj) {
      this.$emit('menuSelect', obj)
    },
    openGlobalSearch () {
      eventBus.emit('open-global-search')
      if (!this.isDesktop()) {
        this.$emit('menuSelect')
      }
    }
  }
}
</script>

<style lang="less" scoped>
.sider {
  box-shadow: 2px 0 6px rgba(0, 21, 41, .35);
  position: relative;
  z-index: 10;
  height: auto;

  :deep(.ant-layout-sider-children) {
    display: flex;
    flex-direction: column;
    height: 100%;
    overflow: hidden;
  }

  .sider-menu-scroll {
    flex: 1;
    min-height: 0;
    overflow-y: hidden;

    &:hover {
      overflow-y: auto;
    }
  }

  .sider-search-footer {
    flex-shrink: 0;
    padding: 10px 12px;
    border-top: 1px solid rgba(255, 255, 255, 0.08);
  }

  .sider-search-btn {
    display: flex;
    align-items: center;
    gap: 8px;
    width: 100%;
    height: 36px;
    padding: 0 10px;
    border-radius: 6px;
    border: 1px solid rgba(255, 255, 255, 0.14);
    background-color: rgba(255, 255, 255, 0.04);
    color: rgba(255, 255, 255, 0.65);
    font-size: 13px;
    line-height: 1;
    cursor: pointer;
    transition: border-color 0.2s, background-color 0.2s, color 0.2s;

    &:hover,
    &:focus-visible {
      border-color: #f6871f;
      background-color: rgba(255, 255, 255, 0.08);
      color: #ffffff;
      outline: none;
    }

    &--collapsed {
      justify-content: center;
      padding: 0;
    }
  }

  .sider-search-icon {
    flex-shrink: 0;
    font-size: 14px;
  }

  .sider-search-text {
    flex: 1;
    min-width: 0;
    text-align: left;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .sider-search-keys {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    flex-shrink: 0;
  }

  .sider-search-kbd {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 18px;
    height: 18px;
    padding: 0 4px;
    border-radius: 3px;
    border: 1px solid rgba(255, 255, 255, 0.2);
    background-color: rgba(255, 255, 255, 0.08);
    color: rgba(255, 255, 255, 0.72);
    font-family: inherit;
    font-size: 10px;
    font-weight: 500;
    line-height: 1;
  }

  :deep(.ant-menu-vertical) .ant-menu-item {
    margin-top: 0px;
    margin-bottom: 0px;
  }

  :deep(.ant-menu-inline) .ant-menu-item:not(:last-child) {
    margin-bottom: 0px;
  }

  :deep(.ant-menu-inline) .ant-menu-item {
    margin-top: 0px;
  }

  &.ant-fixed-sidemenu {
    position: fixed;
    height: 100%;
  }

  &.light {
    box-shadow: 2px 0px 8px 0px rgba(29, 35, 41, 0.05);

    .ant-menu-light {
      border-right-color: transparent;
    }

    .sider-search-footer {
      border-top-color: #f0f0f0;
    }

    .sider-search-btn {
      border-color: #d9d9d9;
      background-color: #fafafa;
      color: rgba(0, 0, 0, 0.55);

      &:hover,
      &:focus-visible {
        border-color: #f6871f;
        background-color: #ffffff;
        color: rgba(0, 0, 0, 0.85);
      }
    }

    .sider-search-kbd {
      border-color: #d9d9d9;
      background-color: #ffffff;
      color: rgba(0, 0, 0, 0.55);
    }
  }

  &.dark {
    .ant-menu-dark {
      border-right-color: transparent;
    }
  }
}
</style>

<style lang="less">
.dark-mode {
  .sider.light {
    .sider-search-footer {
      border-top-color: #30363d;
    }

    .sider-search-btn {
      border-color: #30363d;
      background-color: rgba(255, 255, 255, 0.04);
      color: rgba(255, 255, 255, 0.65);

      &:hover,
      &:focus-visible {
        border-color: #ff9d42;
        background-color: rgba(255, 255, 255, 0.08);
        color: rgba(255, 255, 255, 0.92);
      }
    }

    .sider-search-kbd {
      border-color: #30363d;
      background-color: #1f242c;
      color: rgba(255, 255, 255, 0.65);
    }
  }
}
</style>
