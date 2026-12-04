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
  <div class="bulk-delete">
    <a-alert
      type="warning"
      show-icon
      :message="$t('message.bulk.delete.accounts.warning', { count: accounts.length })" />
    <ul class="accounts">
      <li v-for="account in accounts" :key="account.id">
        <strong>{{ account.name }}</strong> ({{ account.domainpath || account.domain }})
        <span v-if="results[account.id]"> · {{ $t(results[account.id].status) }}</span>
        <div v-if="results[account.id]?.error">{{ results[account.id].error }}</div>
      </li>
    </ul>
    <a-alert v-if="invalidSelection" type="error" :message="$t('message.bulk.delete.accounts.protected')" />
    <a-form v-else-if="!completed" :model="form" layout="vertical" @finish="deleteAccounts">
      <a-form-item name="confirmation" :label="$t('message.bulk.delete.accounts.confirm')" html-for="bulk-delete-confirmation">
        <a-input id="bulk-delete-confirmation" v-model:value="form.confirmation" :disabled="deleting" autocomplete="off" />
      </a-form-item>
      <div class="actions">
        <a-button :disabled="deleting" @click="$emit('close-action')">{{ $t('label.cancel') }}</a-button>
        <a-button type="primary" danger html-type="submit" :disabled="form.confirmation !== 'DELETE'" :loading="deleting">
          {{ $t('label.delete.selected.accounts') }}
        </a-button>
      </div>
    </a-form>
    <div v-if="invalidSelection || completed" class="actions">
      <a-button @click="$emit('close-action')">{{ $t('label.close') }}</a-button>
    </div>
  </div>
</template>

<script>
import { postAPI } from '@/api'

export default {
  name: 'BulkDeleteAccounts',
  props: {
    selectedItems: { type: Array, required: true },
    selectedRowKeys: { type: Array, required: true }
  },
  emits: ['action-loading', 'cancel-bulk-action', 'close-action', 'refresh-data'],
  data () {
    return {
      accounts: [...this.selectedItems],
      selectedCount: this.selectedRowKeys.length,
      form: { confirmation: '' },
      results: {},
      deleting: false,
      completed: false
    }
  },
  computed: {
    invalidSelection () {
      return !this.accounts.length || this.accounts.length !== this.selectedCount || this.accounts.some(account => {
        return account.id === this.$store.getters.userInfo.accountid || account.isdefault ||
          (account.domain === 'ROOT' && account.name === 'admin' && Number(account.accounttype) === 1)
      })
    }
  },
  methods: {
    async deleteAccounts () {
      if (this.deleting || this.completed || this.invalidSelection || this.form.confirmation !== 'DELETE') return
      this.deleting = true
      this.$emit('action-loading', true)
      try {
        for (const account of this.accounts) {
          this.results[account.id] = { status: 'message.delete.account.processing' }
          try {
            const { deleteaccountresponse: response } = await postAPI('deleteAccount', { id: account.id })
            if (!response?.jobid) throw new Error(this.$t('error.fetching.async.job.result'))
            await this.waitForDeletion(response.jobid, account)
            this.results[account.id] = { status: 'message.delete.account.success' }
          } catch (error) {
            this.results[account.id] = {
              status: 'message.delete.account.failed',
              error: error.response?.headers?.['x-description'] || error.message
            }
          }
        }
        this.completed = true
        this.$emit('cancel-bulk-action')
        this.$emit('refresh-data')
      } finally {
        this.deleting = false
        this.$emit('action-loading', false)
      }
    },
    waitForDeletion (jobId, account) {
      return new Promise((resolve, reject) => {
        this.$pollJob({
          jobId,
          title: this.$t('label.delete.selected.accounts'),
          description: account.name,
          showLoading: false,
          showSuccessMessage: false,
          bulkAction: true,
          action: { isFetchData: false },
          successMethod: resolve,
          errorMethod: result => reject(new Error(result?.jobresult?.errortext || this.$t('message.delete.account.failed'))),
          catchMethod: () => reject(new Error(this.$t('error.fetching.async.job.result')))
        })
      })
    }
  }
}
</script>

<style scoped>
.bulk-delete {
  width: min(520px, 78vw);
}

.accounts {
  max-height: 240px;
  overflow: auto;
  padding-left: 24px;
  margin: 16px 0;
}

.actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 16px;
}
</style>
