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
  <div class="form-layout" v-ctrl-enter="submitForm">
    <a-spin :spinning="loading">
      <template v-if="loadError">
        <a-alert type="error" :message="loadError" />
        <div class="action-button">
          <a-button @click="loadLink">{{ $t('label.try.again') }}</a-button>
        </div>
      </template>
      <template v-else-if="link && !editing">
        <a-descriptions bordered layout="vertical" size="small" :column="1">
          <a-descriptions-item :label="$t('label.type')">{{ link.type }}</a-descriptions-item>
          <a-descriptions-item :label="$t('label.ldap.group.name')">{{ link.ldapdomain }}</a-descriptions-item>
          <a-descriptions-item :label="$t('label.ldap.domain.link.assignment')">
            {{ assignmentLabel }}
          </a-descriptions-item>
        </a-descriptions>
        <div class="action-button">
          <a-button @click="handleClose">{{ $t('label.close') }}</a-button>
          <a-button v-if="canUnlink" danger :disabled="loading" @click="confirmUnlink">
            {{ $t('label.ldap.domain.link.unlink') }}
          </a-button>
          <a-button v-if="canEdit" type="primary" :disabled="loading" @click="editLink">
            {{ $t('label.ldap.domain.link.edit') }}
          </a-button>
        </div>
      </template>
      <template v-else-if="loaded && (link || canCreate)">
        <a-form
          :model="form"
          :rules="rules"
          layout="vertical"
          @finish="handleSubmit">
          <a-form-item name="type" ref="type" :label="$t('label.type')">
            <a-select
              v-model:value="form.type"
              v-focus="true"
              showSearch
              optionFilterProp="label"
              :filterOption="(input, option) => {
                return option.label.toLowerCase().indexOf(input.toLowerCase()) >= 0
              }" >
              <a-select-option key="GROUP" label="GROUP">GROUP</a-select-option>
              <a-select-option key="OU" label="OU">OU</a-select-option>
            </a-select>
          </a-form-item>
          <a-form-item name="ldapdomain" ref="ldapdomain" :label="$t('label.ldap.group.name')">
            <a-input v-model:value="form.ldapdomain" />
          </a-form-item>
          <a-form-item v-if="roles.length || form.assignment === 'role'" name="assignment" ref="assignment" :label="$t('label.role.type')">
            <a-radio-group v-model:value="form.assignment">
              <a-radio value="accounttype">{{ $t('label.account.type') }}</a-radio>
              <a-radio value="role">{{ $t('label.role') }}</a-radio>
            </a-radio-group>
          </a-form-item>
          <a-form-item v-if="form.assignment === 'accounttype'" name="accounttype" ref="accounttype" :label="$t('label.account.type')">
            <a-select
              v-model:value="form.accounttype"
              showSearch
              optionFilterProp="label"
              :filterOption="(input, option) => {
                return option.label.toLowerCase().indexOf(input.toLowerCase()) >= 0
              }" >
              <a-select-option key="0" :label="$t('label.user')">{{ $t('label.user') }} (0)</a-select-option>
              <a-select-option key="2" :label="$t('label.domain.admin')">{{ $t('label.domain.admin') }} (2)</a-select-option>
            </a-select>
          </a-form-item>
          <a-form-item v-else name="roleid" ref="roleid" :label="$t('label.role')">
            <a-select
              v-model:value="form.roleid"
              :loading="roleLoading"
              showSearch
              optionFilterProp="label"
              :filterOption="(input, option) => {
                return option.label.toLowerCase().indexOf(input.toLowerCase()) >= 0
              }" >
              <a-select-option
                v-if="link?.roleuuid && !roles.some(role => role.id === link.roleuuid)"
                :key="link.roleuuid"
                :label="link.rolename"
                disabled>
                {{ link.rolename }}
              </a-select-option>
              <a-select-option v-for="role in roles" :key="role.id" :label="role.name">
                {{ role.name }} ({{ role.type }})
              </a-select-option>
            </a-select>
          </a-form-item>
          <a-form-item v-if="!editing" name="admin" ref="admin" :label="$t('label.admin')">
            <a-input v-model:value="form.admin" :placeholder="$t('label.admin')" />
          </a-form-item>
          <div class="action-button">
            <a-button :disabled="loading" @click="editing ? editing = false : handleClose()">{{ $t('label.cancel') }}</a-button>
            <a-button :loading="loading" ref="submit" type="primary" html-type="submit">{{ $t('label.ok') }}</a-button>
          </div>
        </a-form>
      </template>
      <a-alert v-else-if="loaded" type="info" :message="$t('message.ldap.domain.link.absent')" />
    </a-spin>
  </div>
</template>

<script>
import { getAPI, postAPI } from '@/api'
import store from '@/store'

export default {
  name: 'LinkDomainToLdap',
  props: {
    resource: {
      type: Object,
      required: true
    }
  },
  data () {
    return {
      loading: false,
      loaded: false,
      loadError: '',
      link: null,
      editing: false,
      roleLoading: false,
      roles: [],
      form: {
        type: 'GROUP',
        ldapdomain: '',
        assignment: 'accounttype',
        accounttype: '0',
        roleid: null,
        admin: ''
      }
    }
  },
  computed: {
    canCreate () {
      return 'linkDomainToLdap' in store.getters.apis
    },
    canEdit () {
      return 'updateDomainLdapLink' in store.getters.apis
    },
    canUnlink () {
      return 'unlinkDomainFromLdap' in store.getters.apis
    },
    assignmentLabel () {
      if (Number(this.link.roleid)) {
        return this.link.rolename || this.$t('message.ldap.domain.link.role.unavailable', { id: this.link.roleid })
      }
      return this.$t(Number(this.link.accounttype) === 2 ? 'label.domain.admin' : 'label.user')
    },
    rules () {
      return {
        ldapdomain: [{ required: true, whitespace: true, message: this.$t('message.error.required.input') }],
        roleid: [{ required: true, message: this.$t('message.error.select') }]
      }
    }
  },
  created () {
    this.loadLink()
    if (store.getters.features.dynamicrolesenabled && 'listRoles' in store.getters.apis) {
      this.fetchRoles()
    }
  },
  methods: {
    async loadLink () {
      if (!('listDomainLdapLink' in store.getters.apis)) {
        this.loaded = true
        return
      }
      this.loading = true
      this.loadError = ''
      try {
        const { listdomainldaplinkresponse: response } = await getAPI('listDomainLdapLink', { domainid: this.resource.id })
        this.link = response.ldaplink?.[0] || null
        this.loaded = true
      } catch (error) {
        this.loadError = error.response?.headers?.['x-description'] || error.message
      } finally {
        this.loading = false
      }
    },
    editLink () {
      this.form = {
        type: this.link.type,
        ldapdomain: this.link.ldapdomain,
        assignment: Number(this.link.roleid) ? 'role' : 'accounttype',
        accounttype: Number(this.link.accounttype) === 2 ? '2' : '0',
        roleid: this.link.roleuuid || null,
        admin: ''
      }
      this.editing = true
    },
    confirmUnlink () {
      this.$confirm({
        title: this.$t('label.ldap.domain.link.unlink'),
        content: this.$t('message.ldap.domain.link.unlink'),
        okText: this.$t('label.ldap.domain.link.unlink'),
        okType: 'danger',
        onOk: async () => {
          this.loading = true
          try {
            await postAPI('unlinkDomainFromLdap', { domainid: this.resource.id })
            this.$notification.success({ message: this.$t('label.ldap.domain.link.unlink') })
            this.$emit('refresh-data')
            this.handleClose()
          } catch (error) {
            this.$notifyError(error)
          } finally {
            this.loading = false
          }
        }
      })
    },
    submitForm () {
      if (this.$refs.submit) this.$refs.submit.$el.click()
    },
    fetchRoles () {
      this.roleLoading = true
      const params = { state: 'enabled' }
      getAPI('listRoles', params).then(response => {
        let roles = response.listrolesresponse.role || []
        const showPrivileged = ['Admin'].includes(store.getters.userInfo.roletype)
        if (!showPrivileged) {
          roles = roles.filter(role => role.type === 'User' || role.type === 'DomainAdmin')
        }
        this.roles = roles
      }).catch(error => {
        this.$notification.error({
          message: this.$t('message.request.failed'),
          description: error.message
        })
      }).finally(() => {
        this.roleLoading = false
      })
    },
    handleClose () {
      this.$emit('close-action')
    },
    async handleSubmit () {
      if (this.loading) return
      const { type, ldapdomain, assignment, roleid, accounttype, admin } = this.form
      const params = { domainid: this.resource.id, type, ldapdomain: ldapdomain.trim() }
      if (assignment === 'role') {
        params.roleid = roleid
      } else {
        params.accounttype = accounttype
      }
      if (admin) {
        params.admin = admin
      }
      this.loading = true
      try {
        const api = this.editing ? 'updateDomainLdapLink' : 'linkDomainToLdap'
        await postAPI(api, params)
        this.$notification.success({ message: this.$t(this.editing ? 'label.ldap.domain.link.edit' : 'label.link.domain.to.ldap') })
        this.$emit('refresh-data')
        this.handleClose()
      } catch (error) {
        this.$notification.error({
          message: this.$t('message.request.failed'),
          description: error.response?.headers?.['x-description'] || error.message,
          duration: 0
        })
      } finally {
        this.loading = false
      }
    }
  }
}
</script>
<style scoped lang="less">
.form-layout {
  width: 75vw;

  @media (min-width: 700px) {
    width: 40vw;
  }
}
</style>
