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

import GlobalSearch from '@/components/header/GlobalSearch.vue'
import {
  flattenAccessiblePages,
  getAccessibleQuickActions,
  getAccessibleResourceProviders,
  isEditableTarget,
  matchesSearchQuery,
  scoreMatch
} from '@/utils/globalSearch'
import { getAPI } from '@/api'

jest.mock('@/api', () => ({ getAPI: jest.fn() }))

function createComponentContext (overrides = {}) {
  const vm = {
    visible: false,
    query: '',
    activeTab: 'all',
    activeIndex: 0,
    loadingResources: false,
    resourceGroups: [],
    debounceTimer: null,
    searchRequestId: 0,
    apis: {
      listVirtualMachines: {},
      listProjects: {},
      listAccounts: {},
      listUsers: {},
      listDomains: {}
    },
    roleType: 'User',
    $t: key => key,
    $router: { push: jest.fn(() => Promise.resolve()) },
    $nextTick: cb => cb(),
    $refs: {},
    ...overrides
  }

  vm.cancelPendingSearch = GlobalSearch.methods.cancelPendingSearch.bind(vm)
  vm.executeResourceSearch = GlobalSearch.methods.executeResourceSearch.bind(vm)
  vm.openModal = GlobalSearch.methods.openModal.bind(vm)
  vm.closeModal = GlobalSearch.methods.closeModal.bind(vm)
  Object.defineProperty(vm, 'trimmedQuery', {
    get: () => GlobalSearch.computed.trimmedQuery.call(vm)
  })

  return vm
}

beforeEach(() => {
  jest.clearAllMocks()
  jest.useFakeTimers()
})

afterEach(() => {
  jest.useRealTimers()
})

describe('globalSearch utils', () => {
  test('flattenAccessiblePages extracts section children and skips hidden/action/detail routes', () => {
    const routes = [
      {
        path: '/',
        children: [
          {
            path: '/dashboard',
            name: 'dashboard',
            meta: { title: 'Dashboard', icon: 'dashboard-outlined' }
          },
          {
            path: '/storage',
            name: 'storage',
            meta: { title: 'Storage', icon: 'database-outlined', section: true },
            children: [
              {
                path: '/volume',
                name: 'volume',
                meta: { title: 'Volumes', icon: 'hdd-outlined' }
              },
              {
                path: '/volume/:id(.*)',
                meta: { title: 'Volumes' }
              },
              {
                path: '/action/createVolume',
                hidden: true,
                meta: { title: 'Volumes' }
              },
              {
                path: '/hidden-page',
                hidden: true,
                meta: { title: 'Hidden' }
              }
            ]
          },
          {
            path: '/exception',
            meta: { title: 'Exception' }
          }
        ]
      }
    ]

    const pages = flattenAccessiblePages(routes, key => key)
    expect(pages.map(p => p.path)).toEqual(['/dashboard', '/volume'])
    expect(pages[1].breadcrumb).toBe('Storage › Volumes')
    expect(pages[1].sectionTitle).toBe('Storage')
  })

  test('scoreMatch and matchesSearchQuery handle multi-token queries and relevance order', () => {
    expect(matchesSearchQuery('vol stor', 'Volumes', 'Storage')).toBe(true)
    expect(matchesSearchQuery('missing', 'Volumes', 'Storage')).toBe(false)
    expect(scoreMatch('volumes', 'Volumes')).toBeGreaterThan(scoreMatch('vol', 'Volumes'))
    expect(scoreMatch('vol', 'Volumes')).toBeGreaterThan(scoreMatch('lum', 'Volumes'))
    expect(scoreMatch('stor', 'Volumes', 'Storage')).toBeGreaterThan(0)
    expect(scoreMatch('vol', 'Volumes')).toBeGreaterThan(scoreMatch('stor', 'Volumes', 'Storage'))
  })

  test('isEditableTarget detects editable elements and canvas consoles', () => {
    expect(isEditableTarget({ tagName: 'INPUT' })).toBe(true)
    expect(isEditableTarget({ tagName: 'TEXTAREA' })).toBe(true)
    expect(isEditableTarget({ tagName: 'SELECT' })).toBe(true)
    expect(isEditableTarget({ tagName: 'CANVAS' })).toBe(true)
    expect(isEditableTarget({ tagName: 'DIV', isContentEditable: true })).toBe(true)
    expect(isEditableTarget({ tagName: 'DIV', getAttribute: () => 'true' })).toBe(true)
    expect(isEditableTarget({ tagName: 'DIV', closest: () => ({}) })).toBe(true)
    expect(isEditableTarget({ tagName: 'BODY' })).toBe(false)
    expect(isEditableTarget({ tagName: 'BUTTON', getAttribute: () => null, closest: () => null })).toBe(false)
  })

  test('getAccessibleResourceProviders enforces API permissions and Admin/DomainAdmin gating', () => {
    const apis = {
      listVirtualMachines: {},
      listProjects: {},
      listAccounts: {},
      listUsers: {},
      listDomains: {}
    }

    const userProviders = getAccessibleResourceProviders(apis, 'User').map(p => p.key)
    expect(userProviders).toEqual(['vm', 'project'])

    const domainAdminProviders = getAccessibleResourceProviders(apis, 'DomainAdmin').map(p => p.key)
    expect(domainAdminProviders).toEqual(['vm', 'project', 'account', 'accountuser', 'domain'])
  })

  test('getAccessibleQuickActions filters actions by available APIs', () => {
    const actions = getAccessibleQuickActions({
      deployVirtualMachine: {},
      createSSHKeyPair: {},
      createProject: {}
    })
    expect(actions.map(a => a.key)).toEqual(['deployVirtualMachine', 'createSSHKeyPair', 'createProject'])
  })

  test('matches and ranks Create Instance for common VM/instance phrasing', () => {
    const [createInstance] = getAccessibleQuickActions({ deployVirtualMachine: {} })
    const phrases = [
      'new vm',
      'new instance',
      'create vm',
      'create instance',
      'add vm',
      'deploy vm',
      'launch instance',
      'spin up vm',
      'new virtual machine',
      'create server',
      'provision vm'
    ]
    for (const phrase of phrases) {
      expect(scoreMatch(phrase, 'Create Instance', createInstance.keywords, createInstance.aliases)).toBeGreaterThan(0)
    }
    expect(scoreMatch('new vm', 'Create Instance', createInstance.keywords, createInstance.aliases)).toBeGreaterThan(
      scoreMatch('new vm', 'Create Project', 'project new create add', [])
    )
  })

  test('prioritizes Quick Actions group above Pages on strong action alias match', () => {
    const vm = createComponentContext({
      activeTab: 'all',
      query: 'new vm',
      resourceGroups: [],
      scoredPages: [{ item: { id: 'p1', title: 'Virtual Routers' }, score: 20 }],
      matchedPages: [{ id: 'p1', title: 'Virtual Routers' }],
      scoredActions: [{ item: { id: 'a1', type: 'action', title: 'Create Instance' }, score: 95 }],
      matchedActions: [{ id: 'a1', type: 'action', title: 'Create Instance' }]
    })

    const groups = GlobalSearch.computed.rawGroups.call(vm)
    expect(groups.map(g => g.key)).toEqual(['actions', 'pages'])
  })
})

describe('GlobalSearch component behavior', () => {
  test('does not call APIs for queries shorter than 2 characters', () => {
    const vm = createComponentContext({ query: 'a' })
    GlobalSearch.methods.scheduleResourceSearch.call(vm)
    jest.runAllTimers()
    expect(getAPI).not.toHaveBeenCalled()
    expect(vm.resourceGroups).toEqual([])
    expect(vm.loadingResources).toBe(false)
  })

  test('debounces live resource search and passes ignoreproject and details params', async () => {
    getAPI.mockImplementation((cmd) => {
      if (cmd === 'listVirtualMachines') {
        return Promise.resolve({
          listvirtualmachinesresponse: {
            count: 7,
            virtualmachine: [{ id: 'vm-1', name: 'web-01', state: 'Running', zonename: 'ZoneA' }]
          }
        })
      }
      if (cmd === 'listProjects') {
        return Promise.resolve({
          listprojectsresponse: {
            count: 1,
            project: [{ id: 'proj-1', name: 'web-proj', state: 'Active' }]
          }
        })
      }
      return Promise.resolve({})
    })

    const vm = createComponentContext({ query: 'web' })
    GlobalSearch.methods.scheduleResourceSearch.call(vm)
    expect(getAPI).not.toHaveBeenCalled()

    jest.advanceTimersByTime(300)
    for (let i = 0; i < 6; i++) {
      await Promise.resolve()
    }

    expect(getAPI).toHaveBeenCalledWith('listVirtualMachines', {
      listall: true,
      details: 'min',
      keyword: 'web',
      page: 1,
      pagesize: 5
    })
    expect(getAPI).toHaveBeenCalledWith('listProjects', {
      listall: true,
      ignoreproject: true,
      keyword: 'web',
      page: 1,
      pagesize: 5
    })
    expect(getAPI).not.toHaveBeenCalledWith('listAccounts', expect.anything())
    expect(vm.resourceGroups).toHaveLength(2)
    expect(vm.resourceGroups[0].count).toBe(7)
    expect(vm.loadingResources).toBe(false)
  })

  test('isolates failing API calls and discards stale responses', async () => {
    let resolveStale
    const stalePromise = new Promise(resolve => { resolveStale = resolve })
    getAPI.mockImplementation((cmd, params) => {
      if (params.keyword === 'old') {
        return stalePromise
      }
      if (cmd === 'listVirtualMachines') {
        return Promise.reject(new Error('network error'))
      }
      return Promise.resolve({
        listprojectsresponse: {
          count: 1,
          project: [{ id: 'p-new', name: 'new-project', state: 'Active' }]
        }
      })
    })

    const vm = createComponentContext()
    const first = vm.executeResourceSearch('old')
    const second = vm.executeResourceSearch('new')

    await second
    resolveStale({
      listvirtualmachinesresponse: {
        count: 1,
        virtualmachine: [{ id: 'vm-old', name: 'old-vm' }]
      }
    })
    await first

    expect(vm.resourceGroups).toHaveLength(1)
    expect(vm.resourceGroups[0].key).toBe('project')
    expect(vm.resourceGroups[0].items[0].title).toBe('new-project')
  })

  test('handles Ctrl+K / Cmd+K and "/" shortcuts while ignoring editable targets', () => {
    const vm = createComponentContext()
    const prevent = jest.fn()

    GlobalSearch.methods.handleGlobalKeydown.call(vm, {
      key: '/',
      target: { tagName: 'INPUT' },
      preventDefault: prevent
    })
    expect(vm.visible).toBe(false)
    expect(prevent).not.toHaveBeenCalled()

    GlobalSearch.methods.handleGlobalKeydown.call(vm, {
      key: '/',
      target: { tagName: 'BODY' },
      preventDefault: prevent
    })
    expect(vm.visible).toBe(true)
    expect(prevent).toHaveBeenCalledTimes(1)

    GlobalSearch.methods.handleGlobalKeydown.call(vm, {
      key: 'k',
      ctrlKey: true,
      target: { tagName: 'INPUT' },
      preventDefault: prevent
    })
    expect(vm.visible).toBe(false)
    expect(prevent).toHaveBeenCalledTimes(2)

    GlobalSearch.methods.handleGlobalKeydown.call(vm, {
      key: 'K',
      metaKey: true,
      target: { tagName: 'BODY' },
      preventDefault: prevent
    })
    expect(vm.visible).toBe(true)
    expect(prevent).toHaveBeenCalledTimes(3)
  })
})
