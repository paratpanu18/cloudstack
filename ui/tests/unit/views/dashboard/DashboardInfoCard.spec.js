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

import DashboardInfoCard from '@/views/dashboard/DashboardInfoCard.vue'
import UsageDashboard from '@/views/dashboard/UsageDashboard.vue'
import { getAPI } from '@/api'

jest.mock('@/api', () => ({ getAPI: jest.fn() }))

function createCardContext (overrides = {}) {
  const vm = {
    showProject: false,
    project: {},
    loading: false,
    members: [],
    memberCount: 0,
    projectRoles: [],
    myMembership: null,
    fetchRequestId: 0,
    $store: {
      getters: {
        apis: { listProjectAccounts: {}, listProjectRoles: {} },
        userInfo: {
          id: 'user-1',
          username: 'jdoe',
          firstname: 'Jane',
          lastname: 'Doe',
          email: 'jane@example.com',
          account: 'jdoe-acct',
          domain: 'ROOT',
          rolename: 'User',
          roletype: 'User'
        },
        avatar: ''
      }
    },
    ...overrides
  }

  vm.userInfo = DashboardInfoCard.computed.userInfo.call(vm)
  vm.resetProjectData = DashboardInfoCard.methods.resetProjectData.bind(vm)
  vm.prioritizeAdminMembers = DashboardInfoCard.methods.prioritizeAdminMembers.bind(vm)
  vm.resolveMyMembership = DashboardInfoCard.methods.resolveMyMembership.bind(vm)
  vm.getProjectRoleName = DashboardInfoCard.methods.getProjectRoleName.bind(vm)
  vm.getMemberKey = DashboardInfoCard.methods.getMemberKey.bind(vm)
  vm.isCurrentMember = DashboardInfoCard.methods.isCurrentMember.bind(vm)

  return vm
}

beforeEach(() => {
  jest.clearAllMocks()
})

describe('DashboardInfoCard', () => {
  test('computes full name and initials from userInfo', () => {
    const vm = createCardContext()
    expect(DashboardInfoCard.computed.fullName.call(vm)).toBe('Jane Doe')
    expect(DashboardInfoCard.computed.userInitials.call(vm)).toBe('JD')
  })

  test('falls back to username when first and last name are missing', () => {
    const vm = createCardContext({
      $store: {
        getters: {
          apis: {},
          userInfo: { username: 'alice' }
        }
      }
    })
    vm.userInfo = DashboardInfoCard.computed.userInfo.call(vm)
    expect(DashboardInfoCard.computed.fullName.call(vm)).toBe('alice')
    expect(DashboardInfoCard.computed.userInitials.call(vm)).toBe('A')
  })

  test('makes no API calls in default view and resets project data', async () => {
    const vm = createCardContext({
      showProject: false,
      members: [{ account: 'old' }],
      memberCount: 1,
      myMembership: { role: 'Admin' }
    })
    await DashboardInfoCard.methods.loadProjectDetails.call(vm)
    expect(getAPI).not.toHaveBeenCalled()
    expect(vm.members).toEqual([])
    expect(vm.memberCount).toBe(0)
    expect(vm.myMembership).toBeNull()
  })

  test('formats project owners from owner array and falls back to project account', () => {
    const vmWithOwners = createCardContext({
      project: {
        owner: [
          { account: 'acct1', user: 'u1' },
          { account: 'acct2' }
        ]
      }
    })
    expect(DashboardInfoCard.computed.projectOwners.call(vmWithOwners)).toBe('acct1 (u1), acct2')

    const vmFallback = createCardContext({
      project: { account: 'legacy-owner' }
    })
    expect(DashboardInfoCard.computed.projectOwners.call(vmFallback)).toBe('legacy-owner')
  })

  test('loads project members, roles, and resolves user membership for small project', async () => {
    getAPI.mockImplementation((cmd) => {
      if (cmd === 'listProjectAccounts') {
        return Promise.resolve({
          listprojectaccountsresponse: {
            count: 2,
            projectaccount: [
              { userid: 'user-1', username: 'jdoe', account: 'jdoe-acct', role: 'Admin', projectroleid: 'pr-1' },
              { accountid: 'acct-2', account: 'bob', role: 'Regular' }
            ]
          }
        })
      }
      if (cmd === 'listProjectRoles') {
        return Promise.resolve({
          listprojectrolesresponse: {
            projectrole: [{ id: 'pr-1', name: 'Maintainer' }]
          }
        })
      }
      return Promise.resolve({})
    })

    const vm = createCardContext({
      showProject: true,
      project: { id: 'proj-1', name: 'CE Lab' }
    })

    await DashboardInfoCard.methods.loadProjectDetails.call(vm)

    expect(getAPI).toHaveBeenCalledWith('listProjectAccounts', {
      projectid: 'proj-1',
      page: 1,
      pagesize: 5
    })
    expect(getAPI).toHaveBeenCalledWith('listProjectRoles', { projectid: 'proj-1' })
    expect(vm.members).toHaveLength(2)
    expect(vm.memberCount).toBe(2)
    expect(vm.myMembership).toEqual(expect.objectContaining({ role: 'Admin', projectroleid: 'pr-1' }))
    expect(DashboardInfoCard.computed.myProjectRoleName.call(vm)).toBe('Maintainer')
    expect(vm.loading).toBe(false)
  })

  test('queries userid then account when project has more than 5 members', async () => {
    getAPI.mockImplementation((cmd, params) => {
      if (cmd === 'listProjectAccounts' && params.userid) {
        return Promise.resolve({ listprojectaccountsresponse: { projectaccount: [] } })
      }
      if (cmd === 'listProjectAccounts' && params.account) {
        return Promise.resolve({
          listprojectaccountsresponse: {
            projectaccount: [{ account: 'jdoe-acct', role: 'Regular' }]
          }
        })
      }
      if (cmd === 'listProjectAccounts') {
        return Promise.resolve({
          listprojectaccountsresponse: {
            count: 10,
            projectaccount: [
              { account: 'a1', role: 'Admin' },
              { account: 'a2', role: 'Regular' },
              { account: 'a3', role: 'Regular' },
              { account: 'a4', role: 'Regular' },
              { account: 'a5', role: 'Regular' }
            ]
          }
        })
      }
      return Promise.resolve({ listprojectrolesresponse: { projectrole: [] } })
    })

    const vm = createCardContext({
      showProject: true,
      project: { id: 'proj-big', name: 'Big Project' }
    })

    await DashboardInfoCard.methods.loadProjectDetails.call(vm)

    expect(getAPI).toHaveBeenCalledWith('listProjectAccounts', {
      projectid: 'proj-big',
      userid: 'user-1',
      page: 1,
      pagesize: 1
    })
    expect(getAPI).toHaveBeenCalledWith('listProjectAccounts', {
      projectid: 'proj-big',
      account: 'jdoe-acct',
      page: 1,
      pagesize: 5
    })
    expect(vm.myMembership).toEqual({ account: 'jdoe-acct', role: 'Regular' })
  })

  test('sorts admin members to the top while preserving relative order', () => {
    const vm = createCardContext({
      members: [
        { account: 'reg1', role: 'Regular' },
        { account: 'admin1', role: 'Admin' },
        { account: 'reg2', role: 'Regular' },
        { account: 'admin2', role: 'Admin' }
      ]
    })

    const sorted = DashboardInfoCard.computed.sortedMembers.call(vm)
    expect(sorted.map(m => m.account)).toEqual(['admin1', 'admin2', 'reg1', 'reg2'])
  })

  test('fetches admin members to the top and deduplicates when project has more than 5 members', async () => {
    getAPI.mockImplementation((cmd, params) => {
      if (cmd === 'listProjectAccounts' && params.role === 'Admin') {
        return Promise.resolve({
          listprojectaccountsresponse: {
            projectaccount: [
              { account: 'admin-later', role: 'Admin' },
              { account: 'r1', role: 'Admin' }
            ]
          }
        })
      }
      if (cmd === 'listProjectAccounts' && params.userid) {
        return Promise.resolve({ listprojectaccountsresponse: { projectaccount: [] } })
      }
      if (cmd === 'listProjectAccounts' && params.account) {
        return Promise.resolve({ listprojectaccountsresponse: { projectaccount: [] } })
      }
      if (cmd === 'listProjectAccounts') {
        return Promise.resolve({
          listprojectaccountsresponse: {
            count: 8,
            projectaccount: [
              { account: 'r1', role: 'Admin' },
              { account: 'r2', role: 'Regular' },
              { account: 'r3', role: 'Regular' },
              { account: 'r4', role: 'Regular' },
              { account: 'r5', role: 'Regular' }
            ]
          }
        })
      }
      return Promise.resolve({ listprojectrolesresponse: { projectrole: [] } })
    })

    const vm = createCardContext({
      showProject: true,
      project: { id: 'proj-admins', name: 'Admins Test' }
    })

    await DashboardInfoCard.methods.loadProjectDetails.call(vm)

    expect(getAPI).toHaveBeenCalledWith('listProjectAccounts', {
      projectid: 'proj-admins',
      role: 'Admin',
      page: 1,
      pagesize: 5
    })
    expect(vm.members.map(m => m.account)).toEqual(['admin-later', 'r1', 'r2', 'r3', 'r4'])
  })

  test('highlights only the current user membership', () => {
    const me = { userid: 'user-1', account: 'jdoe-acct', role: 'Regular' }
    const other = { userid: 'user-2', account: 'other-acct', role: 'Admin' }
    const vm = createCardContext({ myMembership: me })

    expect(vm.isCurrentMember(me)).toBe(true)
    expect(vm.isCurrentMember(other)).toBe(false)

    vm.myMembership = null
    expect(vm.isCurrentMember(me)).toBe(false)
  })
})

describe('UsageDashboard quota row visibility', () => {
  test('hides backup rows when listBackups is unavailable, bucket rows when listBuckets is unavailable, and zero-limit rows', () => {
    const vm = {
      $store: {
        getters: {
          apis: { listVirtualMachines: {} }
        }
      },
      entity: {
        vmlimit: '10',
        cpulimit: 'Unlimited',
        gpulimit: '0',
        volumelimit: 20,
        snapshotlimit: 0,
        backuplimit: '5',
        backupstoragelimit: '100',
        bucketlimit: '5',
        objectstoragelimit: '50'
      }
    }
    vm.isUsageTypeVisible = UsageDashboard.methods.isUsageTypeVisible.bind(vm)

    expect(UsageDashboard.methods.visibleUsageTypes.call(vm, ['vm', 'cpu', 'gpu'])).toEqual(['vm', 'cpu'])
    expect(UsageDashboard.methods.visibleUsageTypes.call(vm, ['volume', 'snapshot', 'backup', 'backupstorage', 'bucket', 'objectstorage'])).toEqual(['volume'])
  })

  test('shows backup and bucket rows when APIs are available and limits are non-zero', () => {
    const vm = {
      $store: {
        getters: {
          apis: { listBackups: {}, listBuckets: {} }
        }
      },
      entity: {
        backuplimit: '5',
        backupstoragelimit: 'Unlimited',
        bucketlimit: '10',
        objectstoragelimit: '0'
      }
    }
    vm.isUsageTypeVisible = UsageDashboard.methods.isUsageTypeVisible.bind(vm)

    expect(UsageDashboard.methods.visibleUsageTypes.call(vm, ['backup', 'backupstorage', 'bucket', 'objectstorage'])).toEqual(['backup', 'backupstorage', 'bucket'])
  })
})
