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
  <div class="domain-limits-tab">
    <a-alert
      v-if="roleNotice"
      type="info"
      show-icon
      class="limits-notice"
      :message="roleNotice"
    />

    <div class="limits-toolbar">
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
        <a-tooltip :title="$t('label.domain.limits.unlimited.all')">
          <a-button size="small" @click="applyBulkValue(-1)">
            {{ $t('label.unlimited.all') }}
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
      :loading="fetching || saving"
      rowKey="usageKey"
      size="small"
      class="limits-table"
    >
      <template #bodyCell="{ column, record }">
        <template v-if="column.key === 'resource'">
          <div class="resource-name-cell">
            <span>{{ record.label }}</span>

            <a-collapse
              v-if="record.taggedItems && record.taggedItems.length > 0"
              ghost
              class="tagged-collapse"
            >
              <a-collapse-panel
                key="tagged"
                :header="$t('label.tagged.limits') + ' (' + record.taggedItems.length + ')'"
              >
                <div
                  v-for="tagItem in record.taggedItems"
                  :key="tagItem.key"
                  class="tagged-row"
                >
                  <span class="tagged-row__label">
                    #{{ tagItem.tag }}
                    <span class="muted-text">({{ tagItem.used }} / {{ formatLimitText(tagItem.currentLimit) }})</span>
                  </span>
                  <a-input-number
                    v-if="canEdit"
                    size="small"
                    :min="-1"
                    style="width: 110px"
                    :class="{ 'input-modified': isDirty(tagItem.key) }"
                    v-model:value="form[tagItem.key]"
                  />
                </div>
              </a-collapse-panel>
            </a-collapse>
          </div>
        </template>

        <template v-else-if="column.key === 'usage'">
          <div class="usage-cell">
            <div class="usage-cell__text">
              <span>{{ formatUsed(record.used) }} / {{ formatLimitText(record.currentLimit) }}</span>
              <span class="muted-text">({{ formatAvailable(record.available) }} {{ $t('label.available') }})</span>
            </div>
            <a-progress
              size="small"
              :status="getProgressStatus(record)"
              :percent="getPercentUsed(record.used, record.currentLimit)"
              :format="p => isUnlimited(record.currentLimit) ? '∞' : p.toFixed(0) + '%'"
            />
          </div>
        </template>

        <template v-else-if="column.key === 'limit'">
          <div v-if="canEdit && record.limitKey" class="limit-input-cell">
            <a-input-number
              size="small"
              :min="-1"
              style="width: 100%"
              :addon-after="record.unit || undefined"
              :class="{ 'input-modified': isDirty(record.limitKey) }"
              v-model:value="form[record.limitKey]"
            />
            <a-tooltip
              v-if="isBelowUsage(record)"
              :title="$t('label.limit.below.usage.warning')"
            >
              <warning-outlined class="limit-warn-icon" />
            </a-tooltip>
            <a-tooltip
              v-else-if="exceedsParent(record)"
              :title="parentExceedTooltip(record)"
            >
              <warning-outlined class="limit-warn-icon" />
            </a-tooltip>
          </div>

          <span v-else class="readonly-val">
            {{ formatLimitDisplay(record.currentLimit, record.unit) }}
          </span>
        </template>
      </template>
    </a-table>

    <div v-if="canEdit" class="limits-footer">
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
import { reactive, toRaw } from 'vue'
import { getAPI, postAPI } from '@/api'

const RESOURCE_CATALOG = [
  { usageKey: 'vm', resourceTypeName: 'user_vm', category: 'compute', unit: '' },
  { usageKey: 'cpu', resourceTypeName: 'cpu', category: 'compute', unit: 'cores' },
  { usageKey: 'memory', resourceTypeName: 'memory', category: 'compute', unit: 'MiB' },
  { usageKey: 'gpu', resourceTypeName: 'gpu', category: 'compute', unit: '' },
  { usageKey: 'volume', resourceTypeName: 'volume', category: 'storage', unit: '' },
  { usageKey: 'primarystorage', resourceTypeName: 'primary_storage', category: 'storage', unit: 'GiB' },
  { usageKey: 'snapshot', resourceTypeName: 'snapshot', category: 'storage', unit: '' },
  { usageKey: 'secondarystorage', resourceTypeName: 'secondary_storage', category: 'storage', unit: 'GiB' },
  { usageKey: 'backup', resourceTypeName: 'backup', category: 'storage', unit: '' },
  { usageKey: 'backupstorage', resourceTypeName: 'backup_storage', category: 'storage', unit: 'GiB' },
  { usageKey: 'bucket', resourceTypeName: 'bucket', category: 'storage', unit: '' },
  { usageKey: 'objectstorage', resourceTypeName: 'object_storage', category: 'storage', unit: 'GiB' },
  { usageKey: 'ip', resourceTypeName: 'public_ip', category: 'network', unit: '' },
  { usageKey: 'network', resourceTypeName: 'network', category: 'network', unit: '' },
  { usageKey: 'vpc', resourceTypeName: 'vpc', category: 'network', unit: '' },
  { usageKey: 'project', resourceTypeName: 'project', category: 'organization', unit: '' },
  { usageKey: 'template', resourceTypeName: 'template', category: 'organization', unit: '' }
]

const CATEGORIES = [
  { key: 'compute', labelKey: 'label.compute' },
  { key: 'storage', labelKey: 'label.storage' },
  { key: 'network', labelKey: 'label.network' },
  { key: 'organization', labelKey: 'label.organization' }
]

const RESOURCE_TYPE_TO_USAGE = {
  0: 'vm',
  2: 'volume',
  8: 'cpu',
  9: 'memory',
  10: 'primarystorage',
  16: 'gpu'
}

export default {
  name: 'DomainLimitsTab',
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
      fetching: false,
      saving: false,
      form: reactive({}),
      origValues: {},
      limitsByTypeName: {},
      parentLimitsByTypeName: {},
      resourceTypeIdNames: {},
      domainSnapshot: null
    }
  },
  computed: {
    scopeType () {
      const name = this.$route?.meta?.name
      if (name === 'account' || name === 'project') {
        return name
      }
      return 'domain'
    },
    activeResource () {
      return this.domainSnapshot || this.resource || {}
    },
    isRootDomain () {
      return this.scopeType === 'domain' && this.activeResource.level === 0
    },
    isOwnDomainAsDomainAdmin () {
      const user = this.$store.getters.userInfo || {}
      return this.scopeType === 'domain' && user.roletype === 'DomainAdmin' && this.activeResource.id === user.domainid
    },
    isAdminOrDomainAdmin () {
      const user = this.$store.getters.userInfo || {}
      return ['Admin', 'DomainAdmin'].includes(user.roletype)
    },
    hasUpdateApi () {
      return 'updateResourceLimit' in this.$store.getters.apis
    },
    canEdit () {
      if (!this.hasUpdateApi || !this.isAdminOrDomainAdmin) {
        return false
      }
      if (this.scopeType === 'domain') {
        return !this.isRootDomain && !this.isOwnDomainAsDomainAdmin
      }
      return true
    },
    roleNotice () {
      if (this.scopeType !== 'domain') {
        return ''
      }
      if (this.isRootDomain) {
        return this.$t('label.domain.limits.root.notice')
      }
      if (this.isOwnDomainAsDomainAdmin) {
        return this.$t('label.domain.limits.own.domain.notice')
      }
      if (!this.hasUpdateApi) {
        return this.$t('label.domain.limits.readonly.notice')
      }
      return ''
    },
    columns () {
      return [
        {
          key: 'resource',
          title: this.$t('label.resource'),
          width: '32%'
        },
        {
          key: 'usage',
          title: this.$t('label.usage'),
          width: '38%'
        },
        {
          key: 'limit',
          title: this.scopeType === 'domain' ? this.$t('label.domain.cap') : this.$t('label.limit'),
          width: '30%'
        }
      ]
    },
    taggedUsageMap () {
      const map = {}
      const taggedList = this.activeResource.taggedresources || []
      for (const item of taggedList) {
        const usageKey = RESOURCE_TYPE_TO_USAGE[item.resourcetype]
        if (!usageKey) continue
        if (!map[usageKey]) map[usageKey] = {}
        const isPrimary = usageKey === 'primarystorage'
        map[usageKey][item.tag] = {
          total: isPrimary ? this.$bytesToGiB(item.total) : item.total,
          limit: item.limit === -1 ? -1 : (isPrimary ? this.$bytesToGiB(item.limit) : item.limit),
          available: item.available === -1 ? -1 : (isPrimary ? this.$bytesToGiB(item.available) : item.available)
        }
      }
      return map
    },
    allRows () {
      const res = this.activeResource
      const catalog = this.scopeType === 'project'
        ? RESOURCE_CATALOG.filter(spec => spec.usageKey !== 'project')
        : RESOURCE_CATALOG
      return catalog.map(spec => {
        const limitEntry = this.limitsByTypeName[spec.resourceTypeName]
        const parentEntry = this.parentLimitsByTypeName[spec.resourceTypeName]
        const taggedLimits = (limitEntry && limitEntry.tagged) || []
        const taggedUsage = this.taggedUsageMap[spec.usageKey] || {}

        const taggedItems = taggedLimits.map(t => {
          const u = taggedUsage[t.tag] || {}
          return {
            key: t.key,
            tag: t.tag,
            used: u.total !== undefined ? u.total : 0,
            currentLimit: t.max !== undefined ? t.max : -1
          }
        })

        const rawLimit = res[spec.usageKey + 'limit']
        const currentLimit = rawLimit !== undefined ? rawLimit : (limitEntry ? limitEntry.max : -1)

        return {
          usageKey: spec.usageKey,
          resourceTypeName: spec.resourceTypeName,
          category: spec.category,
          unit: spec.unit,
          label: this.$t('label.' + spec.usageKey + 'limit'),
          used: res[spec.usageKey + 'total'] !== undefined ? res[spec.usageKey + 'total'] : 0,
          available: res[spec.usageKey + 'available'] !== undefined ? res[spec.usageKey + 'available'] : '-1',
          currentLimit,
          limitKey: limitEntry ? limitEntry.key : null,
          parentLimit: parentEntry ? parentEntry.max : null,
          taggedItems
        }
      })
    },
    filteredRows () {
      const q = (this.searchQuery || '').trim().toLowerCase()
      return this.allRows.filter(row => {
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
        const val = this.form[key]
        return val !== undefined && val !== null && val !== this.origValues[key]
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
      handler (newData, oldData) {
        if (!newData || !newData.id) {
          return
        }
        if (!oldData || newData.id !== oldData.id) {
          this.domainSnapshot = null
          this.fetchData()
        }
      }
    }
  },
  methods: {
    isUnlimited (val) {
      return val === -1 || val === '-1' || val === 'Unlimited'
    },
    formatLimitText (val) {
      if (this.isUnlimited(val)) {
        return this.$t('label.unlimited')
      }
      return val !== undefined && val !== null ? String(val) : '-'
    },
    formatLimitDisplay (val, unit) {
      if (this.isUnlimited(val)) {
        return this.$t('label.unlimited')
      }
      if (val === undefined || val === null) {
        return '-'
      }
      return unit ? `${val} ${unit}` : String(val)
    },
    formatUsed (val) {
      return val !== undefined && val !== null ? String(val) : '0'
    },
    formatAvailable (val) {
      return this.isUnlimited(val) ? this.$t('label.unlimited') : String(val)
    },
    getPercentUsed (used, limit) {
      if (this.isUnlimited(limit)) {
        return 0
      }
      const numLimit = Number(limit)
      const numUsed = Number(used)
      if (!numLimit || numLimit <= 0) {
        return numUsed > 0 ? 100 : 0
      }
      return Math.min(100, (numUsed / numLimit) * 100)
    },
    getProgressStatus (record) {
      if (this.isBelowUsage(record)) {
        return 'exception'
      }
      const pct = this.getPercentUsed(record.used, record.currentLimit)
      if (pct >= 95) return 'exception'
      return 'normal'
    },
    isDirty (key) {
      if (!key) return false
      const val = this.form[key]
      return val !== undefined && val !== null && val !== this.origValues[key]
    },
    isBelowUsage (record) {
      if (!this.canEdit || !record.limitKey) return false
      const val = this.form[record.limitKey]
      if (val === undefined || val === null || val === -1) return false
      return Number(val) < Number(record.used)
    },
    exceedsParent (record) {
      if (!this.canEdit || !record.limitKey) return false
      if (record.parentLimit === null || record.parentLimit === undefined || this.isUnlimited(record.parentLimit)) {
        return false
      }
      const val = this.form[record.limitKey]
      if (val === undefined || val === null) return false
      if (val === -1) return true
      return Number(val) > Number(record.parentLimit)
    },
    parentExceedTooltip (record) {
      if (this.scopeType === 'domain') {
        return `${this.$t('label.limit.exceeds.parent.warning')} (${this.$t('label.parent.cap')}: ${this.formatLimitText(record.parentLimit)})`
      }
      return `${this.$t('label.default.exceeds.domain.cap.warning')} (${this.$t('label.domain.cap')}: ${this.formatLimitText(record.parentLimit)})`
    },
    getScopeParams () {
      if (this.scopeType === 'account') {
        return {
          account: this.resource.name,
          domainid: this.resource.domainid
        }
      }
      if (this.scopeType === 'project') {
        return { projectid: this.resource.id }
      }
      return { domainid: this.resource.id }
    },
    getParentCapDomainId () {
      if (this.scopeType === 'domain') {
        return (this.resource.parentdomainid && this.resource.level > 0) ? this.resource.parentdomainid : null
      }
      return this.resource.domainid || null
    },
    applyBulkValue (value) {
      for (const row of this.filteredRows) {
        if (row.limitKey) {
          this.form[row.limitKey] = value
        }
      }
    },
    handleDiscard () {
      for (const key of Object.keys(this.origValues)) {
        this.form[key] = this.origValues[key]
      }
    },
    async fetchData () {
      if (!this.resource || !this.resource.id) return
      if (!('listResourceLimits' in this.$store.getters.apis)) return
      this.fetching = true
      try {
        const requests = [
          getAPI('listResourceLimits', this.getScopeParams())
        ]
        const parentDomainId = this.getParentCapDomainId()
        if (parentDomainId) {
          requests.push(
            getAPI('listResourceLimits', { domainid: parentDomainId }).catch(() => null)
          )
        }
        const [limitsRes, parentRes] = await Promise.all(requests)
        const rawLimits = limitsRes?.listresourcelimitsresponse?.resourcelimit || []
        const rawParent = parentRes?.listresourcelimitsresponse?.resourcelimit || []

        const byTypeName = {}
        const form = reactive({})
        const orig = {}
        const idNames = {}

        const untagged = rawLimits.filter(x => x.tag === null || x.tag === undefined)
        const tagged = rawLimits.filter(x => x.tag !== null && x.tag !== undefined)

        for (const item of untagged) {
          const key = String(item.resourcetype)
          idNames[key] = item.resourcetypename
          const val = item.max == null ? -1 : Number(item.max)
          form[key] = val
          orig[key] = val

          const subItems = tagged
            .filter(t => String(t.resourcetype) === key)
            .sort((a, b) => a.tag.localeCompare(b.tag))
            .map(t => {
              const subKey = `${t.resourcetype}-${t.tag}`
              const subVal = t.max == null ? -1 : Number(t.max)
              form[subKey] = subVal
              orig[subKey] = subVal
              return { ...t, key: subKey, max: subVal }
            })

          byTypeName[item.resourcetypename] = {
            ...item,
            key,
            max: val,
            tagged: subItems
          }
        }

        const parentMap = {}
        for (const item of rawParent) {
          if (item.tag === null || item.tag === undefined) {
            parentMap[item.resourcetypename] = {
              ...item,
              max: item.max == null ? -1 : Number(item.max)
            }
          }
        }

        this.limitsByTypeName = byTypeName
        this.parentLimitsByTypeName = parentMap
        this.resourceTypeIdNames = idNames
        this.form = form
        this.origValues = orig
      } catch (e) {
        this.$notifyError(e)
      } finally {
        this.fetching = false
      }
    },
    validateTaggedLimits (values) {
      for (const key in values) {
        const input = values[key]
        if (input === undefined || input === null) continue
        if (key.includes('-')) {
          const idx = key.indexOf('-')
          const resourcetype = key.substring(0, idx)
          const tag = key.substring(idx + 1)
          const untaggedInput = values[resourcetype]
          if (untaggedInput > 0 && (input === -1 || untaggedInput < input)) {
            const err = this.$t('message.update.resource.limit.max.untagged.error')
              .replace('%x', this.$t('label.max' + this.resourceTypeIdNames[resourcetype].replace('_', '')))
              .replace('%y', untaggedInput)
              .replace('%z', tag)
            this.$notification.error({
              message: this.$t('message.request.failed'),
              description: err
            })
            return false
          }
        }
      }
      return true
    },
    async refreshResourceSnapshot () {
      try {
        if (this.scopeType === 'account') {
          const res = await getAPI('listAccounts', { id: this.resource.id })
          const account = res?.listaccountsresponse?.account?.[0]
          if (account) this.domainSnapshot = account
        } else if (this.scopeType === 'project') {
          const res = await getAPI('listProjects', { id: this.resource.id, listall: true })
          const project = res?.listprojectsresponse?.project?.[0]
          if (project) this.domainSnapshot = project
        } else {
          const res = await getAPI('listDomains', { id: this.resource.id, details: 'all' })
          const domain = res?.listdomainsresponse?.domain?.[0]
          if (domain) this.domainSnapshot = domain
        }
      } catch (e) {
        // Non-blocking refresh
      }
    },
    async handleSubmit () {
      if (this.saving || this.dirtyCount === 0) return
      const values = toRaw(this.form)
      if (!this.validateTaggedLimits(values)) {
        return
      }

      const baseParams = this.getScopeParams()
      const requests = []
      for (const key of this.dirtyKeys) {
        const params = {
          ...baseParams,
          max: values[key]
        }
        if (key.includes('-')) {
          const idx = key.indexOf('-')
          params.resourcetype = key.substring(0, idx)
          params.tag = key.substring(idx + 1)
        } else {
          params.resourcetype = key
        }
        requests.push(postAPI('updateResourceLimit', params))
      }

      this.saving = true
      try {
        await Promise.all(requests)
        this.$message.success(this.$t('message.apply.success'))
        await Promise.all([this.fetchData(), this.refreshResourceSnapshot()])
      } catch (error) {
        this.$notifyError(error)
      } finally {
        this.saving = false
      }
    }
  }
}
</script>

<style lang="less" scoped>
.limits-notice {
  margin-bottom: 12px;
}

.limits-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 12px;
}

.tagged-collapse {
  margin-top: 2px;

  :deep(.ant-collapse-header) {
    padding: 2px 0 !important;
    font-size: 12px;
  }

  :deep(.ant-collapse-content-box) {
    padding: 2px 0 0 8px !important;
  }
}

.tagged-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 2px 0;
  font-size: 12px;
}

.usage-cell {
  &__text {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 6px;
    font-size: 12px;
    line-height: 1.3;
  }

  :deep(.ant-progress) {
    line-height: 1;
  }
}

.limit-input-cell {
  display: flex;
  align-items: center;
  gap: 6px;
}

.limit-warn-icon {
  color: #faad14;
  flex-shrink: 0;
}

.muted-text {
  font-size: 12px;
  opacity: 0.65;
}

.input-modified {
  border-color: #1890ff !important;
}

.limits-footer {
  margin-top: 12px;
  text-align: right;
}
</style>
