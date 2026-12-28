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
  <chart-card :loading="loading" class="dashboard-card dashboard-info-card">
    <template #title>
      <div class="info-card-title center">
        <h3 v-if="showProject">
          <project-outlined /> {{ $t('label.project.information') }}
          <span class="info-card-menu" v-if="project && project.id">
            <a-dropdown>
              <template #overlay>
                <a-menu>
                  <a-menu-item>
                    <router-link :to="{ path: '/project/' + project.id }">
                      <project-outlined />
                      {{ $t('label.view') }} {{ $t('label.project') }}
                    </router-link>
                  </a-menu-item>
                  <a-menu-item v-if="['Admin'].includes($store.getters.userInfo.roletype)">
                    <router-link :to="{ path: '/project/' + project.id, query: { tab: 'limits.configure' } }">
                      <setting-outlined />
                      {{ $t('label.configure') }} {{ $t('label.project') }} {{ $t('label.limits') }}
                    </router-link>
                  </a-menu-item>
                </a-menu>
              </template>
              <a-button size="small" type="text">
                <more-outlined />
              </a-button>
            </a-dropdown>
          </span>
        </h3>
        <h3 v-else>
          <user-outlined /> {{ $t('label.user.information') }}
        </h3>
      </div>
    </template>
    <a-divider style="margin: 6px 0px; border-width: 0px" />

    <div v-if="!showProject" class="info-card-body info-card-body--user">
      <div class="info-profile-header">
        <resource-icon
          v-if="userAvatar"
          :image="userAvatar"
          size="64"
          class="info-avatar-icon" />
        <a-avatar
          v-else-if="userInitials"
          :size="64"
          class="info-avatar"
          :style="{ backgroundColor: $config.theme['@primary-color'] }">
          {{ userInitials }}
        </a-avatar>
        <a-avatar
          v-else
          :size="64"
          class="info-avatar"
          :style="{ backgroundColor: $config.theme['@primary-color'] }">
          <template #icon><user-outlined /></template>
        </a-avatar>
        <div class="info-identity">
          <div class="info-name" :title="fullName">{{ fullName }}</div>
          <div class="info-subtext" v-if="userInfo.username" :title="'@' + userInfo.username">
            @{{ userInfo.username }}
          </div>
        </div>
      </div>

      <div class="info-meta-list">
        <a-tooltip :title="`${$t('label.email')}: ${userInfo.email || '—'}`">
          <div class="info-meta-item info-meta-row">
            <mail-outlined class="info-meta-icon" />
            <span class="info-value">{{ userInfo.email || '—' }}</span>
          </div>
        </a-tooltip>
        <a-tooltip :title="`${$t('label.account')}: ${userInfo.account || '—'}`">
          <div class="info-meta-item info-meta-row">
            <team-outlined class="info-meta-icon" />
            <span class="info-value">{{ userInfo.account || '—' }}</span>
          </div>
        </a-tooltip>
        <a-tooltip :title="`${$t('label.role')}: ${userInfo.rolename || userInfo.roletype || '—'}`">
          <div class="info-meta-item info-meta-row">
            <idcard-outlined class="info-meta-icon" />
            <span class="info-value">{{ userInfo.rolename || userInfo.roletype || '—' }}</span>
          </div>
        </a-tooltip>
      </div>

      <div class="info-card-actions" v-if="userInfo.id">
        <router-link :to="{ path: '/accountuser/' + userInfo.id }">
          <a-button block>
            <user-outlined /> {{ $t('label.view.profile') }}
          </a-button>
        </router-link>
      </div>
    </div>

    <div v-else class="info-card-body info-card-body--project">
      <div class="project-header">
        <div class="project-title-row">
          <div class="info-name" :title="project.name">{{ project.name }}</div>
          <status
            v-if="project.state"
            :text="project.state"
            displayText
            class="project-status" />
        </div>
        <div
          v-if="project.displaytext"
          class="info-subtext project-desc"
          :title="project.displaytext">
          {{ project.displaytext }}
        </div>
      </div>

      <div class="info-meta-bar">
        <a-tooltip :title="`${$t('label.project.owner')}: ${projectOwners || '—'}`">
          <div class="info-meta-item">
            <user-outlined class="info-meta-icon" />
            <span class="info-value">{{ projectOwners || '—' }}</span>
          </div>
        </a-tooltip>
        <a-tooltip :title="$t('label.your.role')">
          <div class="info-meta-item">
            <idcard-outlined class="info-meta-icon" />
            <span v-if="myMembership" class="role-tags">
              <a-tag :color="myMembership.role === 'Admin' ? $config.theme['@primary-color'] : undefined">
                {{ myMembership.role }}
              </a-tag>
              <a-tag v-if="myProjectRoleName">{{ myProjectRoleName }}</a-tag>
            </span>
            <span v-else class="info-value">—</span>
          </div>
        </a-tooltip>
        <a-tooltip :title="`${$t('label.created')}: ${project.created ? $toLocaleDate(project.created) : '—'}`">
          <div class="info-meta-item">
            <calendar-outlined class="info-meta-icon" />
            <span class="info-value">{{ project.created ? $toLocaleDate(project.created) : '—' }}</span>
          </div>
        </a-tooltip>
      </div>

      <div class="project-members" v-if="'listProjectAccounts' in $store.getters.apis">
        <div class="members-header">
          <team-outlined /> {{ $t('label.members') }} ({{ memberCount }})
        </div>
        <div class="members-list" v-if="sortedMembers.length > 0">
          <div
            v-for="member in sortedMembers"
            :key="getMemberKey(member)"
            class="member-item">
            <div class="member-identity">
              <a-avatar
                :size="28"
                class="member-avatar"
                :style="{ backgroundColor: $config.theme['@primary-color'] }">
                {{ getMemberInitial(member) }}
              </a-avatar>
              <span class="member-name" :title="getMemberTooltip(member)">
                {{ member.username || member.account }}
              </span>
              <span v-if="isCurrentMember(member)" class="member-you">({{ $t('label.you') }})</span>
            </div>
            <div class="member-roles">
              <a-tag :color="member.role === 'Admin' ? $config.theme['@primary-color'] : undefined">
                {{ member.role }}
              </a-tag>
              <a-tag v-if="getProjectRoleName(member.projectroleid)">
                {{ getProjectRoleName(member.projectroleid) }}
              </a-tag>
            </div>
          </div>
        </div>
      </div>

      <div class="info-card-actions" v-if="project && project.id">
        <router-link :to="{ path: '/project/' + project.id, query: { tab: 'accounts' } }">
          <a-button block>
            {{ $t('label.view.all.members') }} ({{ memberCount }})
          </a-button>
        </router-link>
      </div>
    </div>
  </chart-card>
</template>

<script>
import { getAPI } from '@/api'
import ChartCard from '@/components/widgets/ChartCard'
import ResourceIcon from '@/components/view/ResourceIcon'
import Status from '@/components/widgets/Status'

export default {
  name: 'DashboardInfoCard',
  components: {
    ChartCard,
    ResourceIcon,
    Status
  },
  props: {
    showProject: {
      type: Boolean,
      default: false
    },
    project: {
      type: Object,
      default () {
        return {}
      }
    }
  },
  data () {
    return {
      loading: false,
      members: [],
      memberCount: 0,
      projectRoles: [],
      myMembership: null,
      fetchRequestId: 0
    }
  },
  computed: {
    userInfo () {
      return this.$store.getters.userInfo || {}
    },
    userAvatar () {
      return this.$store.getters.avatar || ''
    },
    fullName () {
      const first = (this.userInfo.firstname || '').trim()
      const last = (this.userInfo.lastname || '').trim()
      const combined = [first, last].filter(Boolean).join(' ')
      return combined || this.userInfo.username || '—'
    },
    userInitials () {
      const first = (this.userInfo.firstname || '').trim().charAt(0).toUpperCase()
      const last = (this.userInfo.lastname || '').trim().charAt(0).toUpperCase()
      if (first || last) {
        return first + last
      }
      return (this.userInfo.username || '').trim().charAt(0).toUpperCase()
    },
    projectOwners () {
      if (!this.project) {
        return ''
      }
      const owners = this.project.owner
      if (Array.isArray(owners) && owners.length > 0) {
        return owners
          .map(item => item.user ? `${item.account} (${item.user})` : item.account)
          .filter(Boolean)
          .join(', ')
      }
      return this.project.account || ''
    },
    myProjectRoleName () {
      if (!this.myMembership || !this.myMembership.projectroleid) {
        return ''
      }
      return this.getProjectRoleName(this.myMembership.projectroleid)
    },
    sortedMembers () {
      return [...this.members].sort((a, b) => {
        const aIsAdmin = a.role === 'Admin' ? 0 : 1
        const bIsAdmin = b.role === 'Admin' ? 0 : 1
        return aIsAdmin - bIsAdmin
      })
    }
  },
  watch: {
    showProject: {
      immediate: true,
      handler () {
        this.loadProjectDetails()
      }
    },
    'project.id' () {
      this.loadProjectDetails()
    }
  },
  methods: {
    resetProjectData () {
      this.members = []
      this.memberCount = 0
      this.projectRoles = []
      this.myMembership = null
      this.loading = false
    },
    async loadProjectDetails () {
      if (!this.showProject || !this.project || !this.project.id) {
        this.fetchRequestId += 1
        this.resetProjectData()
        return
      }

      const projectId = this.project.id
      const requestId = ++this.fetchRequestId
      this.loading = true

      const tasks = []

      if ('listProjectAccounts' in this.$store.getters.apis) {
        tasks.push(
          getAPI('listProjectAccounts', {
            projectid: projectId,
            page: 1,
            pagesize: 5
          }).then(json => {
            if (requestId !== this.fetchRequestId) {
              return
            }
            const res = json?.listprojectaccountsresponse || {}
            this.members = res.projectaccount || []
            this.memberCount = res.count || this.members.length
          }).catch(() => {
            if (requestId !== this.fetchRequestId) {
              return
            }
            this.members = []
            this.memberCount = 0
          })
        )
      }

      if ('listProjectRoles' in this.$store.getters.apis) {
        tasks.push(
          getAPI('listProjectRoles', {
            projectid: projectId
          }).then(json => {
            if (requestId !== this.fetchRequestId) {
              return
            }
            this.projectRoles = json?.listprojectrolesresponse?.projectrole || []
          }).catch(() => {
            if (requestId !== this.fetchRequestId) {
              return
            }
            this.projectRoles = []
          })
        )
      }

      await Promise.all(tasks)

      if (requestId !== this.fetchRequestId) {
        return
      }

      if (this.memberCount > this.members.length && 'listProjectAccounts' in this.$store.getters.apis) {
        await this.prioritizeAdminMembers(projectId, requestId)
      }

      if (requestId !== this.fetchRequestId) {
        return
      }

      await this.resolveMyMembership(projectId, requestId)

      if (requestId === this.fetchRequestId) {
        this.loading = false
      }
    },
    async prioritizeAdminMembers (projectId, requestId) {
      try {
        const adminRes = await getAPI('listProjectAccounts', {
          projectid: projectId,
          role: 'Admin',
          page: 1,
          pagesize: 5
        })
        if (requestId !== this.fetchRequestId) {
          return
        }
        const admins = adminRes?.listprojectaccountsresponse?.projectaccount || []
        if (admins.length === 0) {
          return
        }
        const seen = new Set()
        const merged = []
        for (const member of [...admins, ...this.members]) {
          const key = this.getMemberKey(member)
          if (!seen.has(key)) {
            seen.add(key)
            merged.push(member)
          }
          if (merged.length >= 5) {
            break
          }
        }
        this.members = merged
      } catch (e) {
        // Keep the initial member list if fetching admins fails
      }
    },
    async resolveMyMembership (projectId, requestId) {
      if (!('listProjectAccounts' in this.$store.getters.apis)) {
        this.myMembership = null
        return
      }

      const myUserId = this.userInfo.id
      const myAccount = this.userInfo.account

      const userMatch = this.members.find(m => m.userid && m.userid === myUserId)
      if (userMatch) {
        this.myMembership = userMatch
        return
      }

      if (this.memberCount <= this.members.length) {
        const accountMatch = this.members.find(m => !m.userid && m.account === myAccount) ||
          this.members.find(m => m.account === myAccount)
        this.myMembership = accountMatch || null
        return
      }

      try {
        if (myUserId) {
          const userRes = await getAPI('listProjectAccounts', {
            projectid: projectId,
            userid: myUserId,
            page: 1,
            pagesize: 1
          })
          if (requestId !== this.fetchRequestId) {
            return
          }
          const matchedUsers = userRes?.listprojectaccountsresponse?.projectaccount || []
          if (matchedUsers.length > 0) {
            this.myMembership = matchedUsers[0]
            return
          }
        }

        if (myAccount) {
          const accountRes = await getAPI('listProjectAccounts', {
            projectid: projectId,
            account: myAccount,
            page: 1,
            pagesize: 5
          })
          if (requestId !== this.fetchRequestId) {
            return
          }
          const matchedAccounts = accountRes?.listprojectaccountsresponse?.projectaccount || []
          this.myMembership = matchedAccounts.find(m => !m.userid) || matchedAccounts[0] || null
          return
        }
      } catch (e) {
        if (requestId !== this.fetchRequestId) {
          return
        }
      }

      this.myMembership = null
    },
    getProjectRoleName (roleId) {
      if (!roleId || !this.projectRoles.length) {
        return ''
      }
      const role = this.projectRoles.find(r => r.id === roleId)
      return role ? (role.name || role.id || '') : ''
    },
    getMemberKey (member) {
      if (!member) {
        return ''
      }
      return member.userid || member.accountid || member.account || ''
    },
    isCurrentMember (member) {
      if (!this.myMembership) {
        return false
      }
      return this.getMemberKey(member) === this.getMemberKey(this.myMembership)
    },
    getMemberInitial (member) {
      const name = (member.username || member.account || '').trim()
      return name ? name.charAt(0).toUpperCase() : '?'
    },
    getMemberTooltip (member) {
      if (member.username && member.account) {
        return `${member.username} (${member.account})`
      }
      return member.username || member.account || ''
    }
  }
}
</script>

<style lang="less" scoped>
.dashboard-card {
  width: 100%;
  height: 420px;
  overflow: hidden;
}

.dashboard-info-card {
  :deep(.ant-card-body) {
    height: 100%;
    display: flex;
    flex-direction: column;
    padding: 20px 24px 16px !important;
  }

  :deep(.chart-card-header) {
    flex-shrink: 0;
  }

  :deep(.chart-card-content) {
    flex: 1;
    min-height: 0;
    margin-bottom: 0;
    display: flex;
    flex-direction: column;
  }

  :deep(.chart-card-content-fix) {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
  }

  :deep(.chart-card-footer) {
    display: none;
  }
}

.center {
  display: block;
  text-align: center;
}

.info-card-title {
  position: relative;

  h3 {
    margin-bottom: 0;
  }
}

.info-card-menu {
  position: absolute;
  right: 0;
  top: 50%;
  transform: translateY(-50%);
}

.info-card-body {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.info-profile-header {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 8px;
  padding: 6px 0 4px;
}

.info-avatar {
  flex-shrink: 0;
  color: #fff;
  font-size: 22px;
  font-weight: 600;
}

.info-avatar-icon {
  flex-shrink: 0;
  margin-top: 0 !important;
}

.info-identity {
  min-width: 0;
  max-width: 100%;
}

.info-name {
  font-size: 16px;
  font-weight: 600;
  line-height: 1.35;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.info-subtext {
  font-size: 13px;
  color: rgba(0, 0, 0, 0.45);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.info-meta-list {
  display: flex;
  flex-direction: column;
  border-top: 1px solid #f0f0f0;
}

.info-meta-row {
  padding: 10px 4px;
  border-bottom: 1px solid #f0f0f0;
  font-size: 14px;

  &:last-child {
    border-bottom: none;
  }
}

.info-meta-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 14px;
}

.info-meta-item {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  font-size: 13px;
  line-height: 20px;
}

.info-meta-icon {
  flex-shrink: 0;
  color: rgba(0, 0, 0, 0.45);
  font-size: 14px;
}

.info-value {
  display: inline-block;
  min-width: 0;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.project-header {
  display: flex;
  flex-direction: column;
  gap: 2px;
  flex-shrink: 0;
}

.project-title-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.project-status {
  flex-shrink: 0;
}

.project-desc {
  margin-top: 2px;
  white-space: normal;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  line-height: 1.4;
}

.role-tags {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 4px;

  :deep(.ant-tag) {
    margin-right: 0;
    font-size: 11px;
    line-height: 18px;
    padding: 0 5px;
  }
}

.project-members {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  border-top: 1px solid #f0f0f0;
  padding-top: 10px;
}

.members-header {
  flex-shrink: 0;
  font-size: 13px;
  font-weight: 600;
  margin-bottom: 8px;
}

.members-list {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.member-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 2px 0;
}

.member-identity {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  flex: 1;
}

.member-avatar {
  flex-shrink: 0;
  color: #fff;
  font-size: 12px;
  font-weight: 600;
}

.member-name {
  font-size: 13px;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.member-you {
  flex-shrink: 0;
  font-size: 11px;
  font-weight: 500;
  color: #d46b08;
  margin-left: -4px;
}

.member-roles {
  display: inline-flex;
  flex-shrink: 0;
  gap: 4px;

  :deep(.ant-tag) {
    margin-right: 0;
    font-size: 11px;
    line-height: 18px;
    padding: 0 5px;
  }
}

.info-card-actions {
  flex-shrink: 0;
  margin-top: auto;
  padding-top: 8px;
}

@media (max-width: 575px) {
  .dashboard-card {
    height: auto;
    overflow: visible;
  }

  .members-list {
    overflow-y: visible;
  }
}
</style>

<style lang="less">
.dark-mode {
  .dashboard-info-card {
    .info-subtext,
    .info-meta-icon {
      color: rgba(255, 255, 255, 0.55);
    }

    .info-meta-list,
    .info-meta-row,
    .project-members {
      border-color: #30363d;
    }

    .member-you {
      color: #ff9d42;
    }
  }
}
</style>
