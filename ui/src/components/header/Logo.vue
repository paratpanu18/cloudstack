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
  <div v-if="collapsed && $config.minilogo">
    <img
      :style="{
        width: $config.theme['@mini-logo-width'],
        height: $config.theme['@mini-logo-height']
      }"
      :src="$config.minilogo" />
  </div>
  <div
    v-else-if="$config.logo && $config.logoDark"
    class="logo-switcher"
    :class="{ 'is-dark-logo': theme === 'dark' }">
    <img
      class="logo-img logo-img--light"
      :style="logoStyle"
      :src="$config.logo" />
    <img
      class="logo-img logo-img--dark"
      :style="logoStyle"
      :src="$config.logoDark" />
  </div>
  <div v-else-if="logoSrc">
    <img
      class="logo-img"
      :style="logoStyle"
      :src="logoSrc" />
  </div>
</template>

<script>

export default {
  name: 'Logo',
  components: {
  },
  props: {
    title: {
      type: String,
      default: 'CloudStack',
      required: false
    },
    showTitle: {
      type: Boolean,
      default: true,
      required: false
    },
    collapsed: {
      type: Boolean,
      default: false,
      required: false
    },
    theme: {
      type: String,
      default: 'light',
      required: false
    }
  },
  computed: {
    logoStyle () {
      return {
        width: this.$config.theme['@logo-width'],
        height: this.$config.theme['@logo-height'],
        objectFit: 'contain'
      }
    },
    logoSrc () {
      if ((this.theme === 'dark' || this.$store.getters.darkMode) && this.$config.logoDark) {
        return this.$config.logoDark
      }
      return this.$config.logo
    }
  }
}
</script>

<style lang="less">
.logo-switcher {
  .logo-img--dark {
    display: none;
  }

  .logo-img--light {
    display: inline-block;
  }

  &.is-dark-logo {
    .logo-img--light {
      display: none;
    }

    .logo-img--dark {
      display: inline-block;
    }
  }
}

.dark-mode .logo-switcher {
  .logo-img--light {
    display: none;
  }

  .logo-img--dark {
    display: inline-block;
  }
}
</style>
