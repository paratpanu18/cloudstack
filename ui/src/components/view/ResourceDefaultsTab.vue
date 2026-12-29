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
  <div class="resource-defaults-tab">
    <a-alert
      type="info"
      show-icon
      class="defaults-hint"
      :message="canEdit ? $t('label.resource.defaults.hint') : $t('label.resource.defaults.readonly.notice')"
    />

    <div class="defaults-toolbar">
      <a-space :size="8" wrap>
        <a-select
          v-model:value="activeCategory"
          size="small"
          style="width: 150px"
        >
          <a-select-option value="all">{{ $t('label.all') }}</a-select-option>
          <a-select-option
            v-for="cat in categories"
            :key="cat.key"
            :value="cat.key"
          >
            {{ $t(cat.labelKey) }}
          </a-select-option>
        </a-select>

        <a-input-search
          v-model:value="searchQuery"
          size="small"
          allow-clear
          style="width: 200px"
          :placeholder="$t('label.search')"
        />
      </a-space>

      <a-space v-if="canEdit" :size="8">
        <a-tooltip :title="$t('label.preset.project.only.tooltip')">
          <a-button size="small" @click="applyProjectOnlyPreset">
            <project-outlined /> {{ $t('label.preset.project.only') }}
          </a-button>
        </a-tooltip>
        <a-button
          v-if="dirtyCount > 0"
          size="small"
          :disabled="saving"
          @click="handleDiscard"
        >
          {{ $t('label.discard') }}
        </a-button>
        <a-button
          type="primary"
          size="small"
          :loading="saving"
          :disabled="dirtyCount === 0"
          @click="handleSubmit"
        >
          {{ $t('label.save') }}<template v-if="dirtyCount > 0"> ({{ dirtyCount }})</template>
        </a-button>
      </a-space>
    </div>

    <a-table
      :columns="columns"
      :data-source="filteredRows"
      :pagination="false"
      :loading="listLoading || saving"
      rowKey="type"
      size="small"
      class="defaults-table"
    >
      <template #headerCell="{ column }">
        <template v-if="(column.key === 'account' || column.key === 'project') && canEdit">
          <div class="column-header-with-actions">
            <span>{{ column.title }}</span>
            <a-dropdown :trigger="['click']">
              <a-button type="text" size="small" class="column-action-trigger">
                <more-outlined />
              </a-button>
              <template #overlay>
                <a-menu @click="({ key }) => applyColumnAction(column.key, key)">
                  <a-menu-item key="block">
                    {{ $t('label.block.all') }} (0)
                  </a-menu-item>
                  <a-menu-item key="unlimited">
                    {{ $t('label.unlimited.all') }} (-1)
                  </a-menu-item>
                  <a-menu-item key="inherit">
                    {{ $t('label.reset.all.inherit') }}
                  </a-menu-item>
                </a-menu>
              </template>
            </a-dropdown>
          </div>
        </template>
      </template>

      <template #bodyCell="{ column, record }">
        <template v-if="column.key === 'resource'">
          <a-tooltip :title="record.description">
            <span>{{ record.label }}</span>
          </a-tooltip>
        </template>

        <template v-else-if="column.key === 'domainCap'">
          <span class="muted-text">
            {{ formatCapDisplay(record.domainCap, record.unit) }}
          </span>
        </template>

        <template v-else-if="column.key === 'account'">
          <div v-if="canEdit" class="default-input-cell">
            <a-input-number
              size="small"
              style="width: 100%"
              :min="-1"
              :addon-after="record.unit || undefined"
              :placeholder="inheritPlaceholder(record.accountDefault)"
              :class="{ 'input-modified': isDirty('account_' + record.type) }"
              v-model:value="form['account_' + record.type]"
            />
            <a-tooltip
              v-if="exceedsDomainCap(form['account_' + record.type], record.domainCap)"
              :title="$t('label.default.exceeds.domain.cap.warning')"
            >
              <warning-outlined class="limit-warn-icon" />
            </a-tooltip>
          </div>
          <span v-else class="readonly-val">
            {{ formatReadonlyDefault(form['account_' + record.type], record.accountDefault, record.unit) }}
          </span>
        </template>

        <template v-else-if="column.key === 'project'">
          <span v-if="record.type === 'project'" class="not-applicable">{{ $t('label.na') }}</span>
          <div v-else-if="canEdit" class="default-input-cell">
            <a-input-number
              size="small"
              style="width: 100%"
              :min="-1"
              :addon-after="record.unit || undefined"
              :placeholder="inheritPlaceholder(record.projectDefault)"
              :class="{ 'input-modified': isDirty('project_' + record.type) }"
              v-model:value="form['project_' + record.type]"
            />
            <a-tooltip
              v-if="exceedsDomainCap(form['project_' + record.type], record.domainCap)"
              :title="$t('label.default.exceeds.domain.cap.warning')"
            >
              <warning-outlined class="limit-warn-icon" />
            </a-tooltip>
          </div>
          <span v-else class="readonly-val">
            {{ formatReadonlyDefault(form['project_' + record.type], record.projectDefault, record.unit) }}
          </span>
        </template>
      </template>
    </a-table>

    <div v-if="canEdit" class="defaults-actions">
      <a-space :size="8">
        <a-button
          v-if="dirtyCount > 0"
          :disabled="saving"
          @click="handleDiscard"
        >
          {{ $t('label.discard') }}
        </a-button>
        <a-button
          type="primary"
          :loading="saving"
          :disabled="dirtyCount === 0"
          @click="handleSubmit"
        >
          {{ $t('label.submit') }}
        </a-button>
      </a-space>
    </div>
  </div>
</template>

<script>
import { reactive } from 'vue'
import { getAPI, postAPI } from '@/api'

const ACCOUNT_PREFIX = 'resource.default.account.'
const PROJECT_PREFIX = 'resource.default.project.'

const RESOURCE_CATALOG = [
  { type: 'user_vm', category: 'compute', unit: '' },
  { type: 'cpu', category: 'compute', unit: 'cores' },
  { type: 'memory', category: 'compute', unit: 'MiB' },
  { type: 'gpu', category: 'compute', unit: '' },
  { type: 'volume', category: 'storage', unit: '' },
  { type: 'primary_storage', category: 'storage', unit: 'GiB' },
  { type: 'snapshot', category: 'storage', unit: '' },
  { type: 'secondary_storage', category: 'storage', unit: 'GiB' },
  { type: 'backup', category: 'storage', unit: '' },
  { type: 'backup_storage', category: 'storage', unit: 'GiB' },
  { type: 'bucket', category: 'storage', unit: '' },
  { type: 'object_storage', category: 'storage', unit: 'GiB' },
  { type: 'public_ip', category: 'network', unit: '' },
  { type: 'network', category: 'network', unit: '' },
  { type: 'vpc', category: 'network', unit: '' },
  { type: 'project', category: 'organization', unit: '' },
  { type: 'template', category: 'organization', unit: '' }
]

const CATEGORIES = [
  { key: 'compute', labelKey: 'label.compute' },
  { key: 'storage', labelKey: 'label.storage' },
  { key: 'network', labelKey: 'label.network' },
  { key: 'organization', labelKey: 'label.organization' }
]

export default {
  name: 'ResourceDefaultsTab',
  props: {
    resource: {
      type: Object,
      required: true
    },
    loading: {
      type: Boolean,
      default: false
    }
  },
  data () {
    return {
      activeCategory: 'all',
      searchQuery: '',
      categories: CATEGORIES,
      rows: [],
      form: reactive({}),
      origValues: {},
      listLoading: false,
      saving: false
    }
  },
  computed: {
    canEdit () {
      return 'updateConfiguration' in this.$store.getters.apis
    },
    columns () {
      return [
        {
          key: 'resource',
          title: this.$t('label.resource'),
          dataIndex: 'label',
          width: '28%'
        },
        {
          key: 'domainCap',
          title: this.$t('label.domain.cap'),
          width: '16%'
        },
        {
          key: 'account',
          title: this.$t('label.account.limit'),
          width: '28%'
        },
        {
          key: 'project',
          title: this.$t('label.project.limit'),
          width: '28%'
        }
      ]
    },
    filteredRows () {
      const q = (this.searchQuery || '').trim().toLowerCase()
      return this.rows.filter(row => {
        if (this.activeCategory !== 'all' && row.category !== this.activeCategory) {
          return false
        }
        if (q && !row.label.toLowerCase().includes(q)) {
          return false
        }
        return true
      })
    },
    dirtyKeys () {
      return Object.keys(this.form).filter(key => {
        const current = this.normalizeValue(this.form[key])
        const original = this.normalizeValue(this.origValues[key])
        return current !== original
      })
    },
    dirtyCount () {
      return this.dirtyKeys.length
    }
  },
  created () {
    this.fetchData()
  },
  watch: {
    resource: {
      handler (newItem, oldItem) {
        if (!newItem || !newItem.id) {
          return
        }
        if (!oldItem || newItem.id !== oldItem.id) {
          this.fetchData()
        }
      }
    }
  },
  methods: {
    typeLabel (type) {
      const localeKey = type === 'backup' ? 'label.maxbackups' : 'label.max' + type.replace('_', '')
      return this.$t(localeKey)
    },
    buildRows (configs) {
      const descriptions = {}
      configs.forEach(config => {
        if (config.name.startsWith(ACCOUNT_PREFIX)) {
          descriptions[config.name.substring(ACCOUNT_PREFIX.length)] = config.description
        }
      })
      return descriptions
    },
    normalizeValue (value) {
      if (value === '' || value === null || value === undefined) {
        return null
      }
      const num = Number(value)
      return isNaN(num) ? null : num
    },
    formatCapDisplay (val, unit) {
      if (val === undefined || val === null) {
        return '-'
      }
      if (val === -1) {
        return this.$t('label.unlimited')
      }
      return unit ? `${val} ${unit}` : String(val)
    },
    formatReadonlyDefault (val, defaultValue, unit) {
      const normalized = this.normalizeValue(val)
      if (normalized === null) {
        return this.inheritPlaceholder(defaultValue)
      }
      if (normalized === -1) {
        return this.$t('label.unlimited')
      }
      return unit ? `${normalized} ${unit}` : String(normalized)
    },
    inheritPlaceholder (defaultValue) {
      if (defaultValue !== null && defaultValue !== undefined && defaultValue !== '') {
        const display = String(defaultValue) === '-1' ? this.$t('label.unlimited') : String(defaultValue)
        return `${this.$t('label.inherit')} (${display})`
      }
      return this.$t('label.inherit.global')
    },
    isDirty (key) {
      return this.normalizeValue(this.form[key]) !== this.normalizeValue(this.origValues[key])
    },
    exceedsDomainCap (value, domainCap) {
      if (domainCap === null || domainCap === undefined || domainCap === -1) {
        return false
      }
      const normalized = this.normalizeValue(value)
      if (normalized === null) {
        return false
      }
      if (normalized === -1) {
        return true
      }
      return normalized > domainCap
    },
    applyProjectOnlyPreset () {
      for (const spec of RESOURCE_CATALOG) {
        this.form['account_' + spec.type] = spec.type === 'project' ? 1 : 0
      }
      this.$message.info(this.$t('label.preset.project.only.applied'))
    },
    applyColumnAction (columnKey, actionKey) {
      const targetValue = actionKey === 'block' ? 0 : (actionKey === 'unlimited' ? -1 : null)
      for (const row of this.filteredRows) {
        if (columnKey === 'project' && row.type === 'project') {
          continue
        }
        this.form[`${columnKey}_${row.type}`] = targetValue
      }
    },
    handleDiscard () {
      for (const key of Object.keys(this.origValues)) {
        this.form[key] = this.origValues[key]
      }
    },
    fetchData () {
      if (!this.resource || !this.resource.id) return
      this.listLoading = true
      const accountParams = { domainid: this.resource.id, name: ACCOUNT_PREFIX }
      const projectParams = { domainid: this.resource.id, name: PROJECT_PREFIX }
      const limitsPromise = 'listResourceLimits' in this.$store.getters.apis
        ? getAPI('listResourceLimits', { domainid: this.resource.id }).catch(() => null)
        : Promise.resolve(null)

      Promise.all([
        getAPI('listConfigurations', accountParams),
        getAPI('listConfigurations', projectParams),
        limitsPromise
      ]).then(([accountRes, projectRes, limitsRes]) => {
        const configs = [
          ...(accountRes?.listconfigurationsresponse?.configuration || []),
          ...(projectRes?.listconfigurationsresponse?.configuration || [])
        ]
        const rawLimits = limitsRes?.listresourcelimitsresponse?.resourcelimit || []
        const domainCaps = {}
        rawLimits.forEach(item => {
          if (item.tag === null || item.tag === undefined) {
            domainCaps[item.resourcetypename] = item.max == null ? -1 : Number(item.max)
          }
        })

        const descriptions = this.buildRows(configs)
        const nextForm = reactive({})
        const nextOrig = {}

        this.rows = RESOURCE_CATALOG.map(spec => {
          const accountConfig = configs.find(c => c.name === ACCOUNT_PREFIX + spec.type)
          const projectConfig = configs.find(c => c.name === PROJECT_PREFIX + spec.type)
          const accountValue = this.normalizeValue(accountConfig?.value)
          const projectValue = this.normalizeValue(projectConfig?.value)
          nextForm['account_' + spec.type] = accountValue
          nextOrig['account_' + spec.type] = accountValue
          if (spec.type !== 'project') {
            nextForm['project_' + spec.type] = projectValue
            nextOrig['project_' + spec.type] = projectValue
          }
          return {
            type: spec.type,
            category: spec.category,
            unit: spec.unit,
            label: this.typeLabel(spec.type),
            description: descriptions[spec.type] || '',
            domainCap: domainCaps[spec.type] !== undefined ? domainCaps[spec.type] : null,
            accountDefault: accountConfig?.defaultvalue ?? null,
            projectDefault: projectConfig?.defaultvalue ?? null
          }
        })
        this.form = nextForm
        this.origValues = nextOrig
      }).catch(error => {
        this.$notifyError(error)
      }).finally(() => {
        this.listLoading = false
      })
    },
    handleSubmit () {
      if (this.saving) {
        return
      }
      const arrAsync = []
      this.dirtyKeys.forEach(key => {
        const newValue = this.normalizeValue(this.form[key])
        const isAccount = key.startsWith('account_')
        const type = key.substring((isAccount ? 'account_' : 'project_').length)
        const params = {
          domainid: this.resource.id,
          name: (isAccount ? ACCOUNT_PREFIX : PROJECT_PREFIX) + type,
          value: newValue === null ? '' : String(newValue)
        }
        arrAsync.push(postAPI('updateConfiguration', params))
      })
      if (arrAsync.length === 0) {
        this.$message.info(this.$t('message.no.changes.to.save'))
        return
      }
      this.saving = true
      Promise.all(arrAsync).then(() => {
        this.$message.success(this.$t('message.apply.success'))
        this.fetchData()
      }).catch(error => {
        this.$notifyError(error)
      }).finally(() => {
        this.saving = false
      })
    }
  }
}
</script>

<style lang="less" scoped>
.defaults-hint {
  margin-bottom: 12px;
}

.defaults-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 12px;
}

.column-header-with-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 4px;
}

.column-action-trigger {
  padding: 0 4px;
}

.default-input-cell {
  display: flex;
  align-items: center;
  gap: 6px;
}

.limit-warn-icon {
  color: #faad14;
  flex-shrink: 0;
}

.muted-text,
.not-applicable {
  font-size: 12px;
  opacity: 0.65;
}

.input-modified {
  border-color: #1890ff !important;
}

.defaults-actions {
  margin-top: 12px;
  text-align: right;
}
</style>
