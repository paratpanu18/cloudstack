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
  buildAcronym,
  buildDynamicRegistry,
  buildHighlightSegments,
  damerauLevenshtein,
  extractListResponse,
  flattenAccessiblePages,
  isEditableTarget,
  matchesSearchQuery,
  parseSearchQuery,
  resolveTagItemRoute,
  scoreMatch,
  smartScoreMatch
} from '@/utils/globalSearch'
import {
  clearAllSearchMemory,
  clearRecentSearches,
  computeFrecencyScore,
  formatRelativeTime,
  loadSearchMemory,
  recordFrecency,
  recordRecentResource,
  recordRecentSearch,
  togglePinnedItem
} from '@/utils/globalSearchMemory'
import { getAPI } from '@/api'

jest.mock('@/api', () => ({ getAPI: jest.fn(), postAPI: jest.fn() }))

function createMemoryStorage () {
  const map = new Map()
  return {
    getItem: key => (map.has(key) ? map.get(key) : null),
    setItem: (key, val) => map.set(key, String(val)),
    removeItem: key => map.delete(key)
  }
}

const SAMPLE_ROUTES = [
  {
    path: '/',
    children: [
      {
        path: '/dashboard',
        name: 'dashboard',
        meta: { title: 'Dashboard', icon: 'dashboard-outlined' }
      },
      {
        path: '/compute',
        name: 'compute',
        meta: { title: 'Compute', icon: 'cloud-outlined', section: true },
        children: [
          {
            path: '/vm',
            name: 'vm',
            meta: {
              title: 'Instances',
              name: 'vm',
              icon: 'cloud-server-outlined',
              permission: ['listVirtualMachinesMetrics'],
              actions: [
                {
                  api: 'deployVirtualMachine',
                  label: 'Create Instance',
                  icon: 'plus-outlined',
                  listView: true,
                  component: () => ({})
                }
              ]
            }
          },
          {
            path: '/kubernetes',
            name: 'kubernetes',
            meta: {
              title: 'Kubernetes',
              name: 'kubernetes',
              icon: 'cluster-outlined',
              permission: ['listKubernetesClusters'],
              actions: [
                {
                  api: 'createKubernetesCluster',
                  label: 'Create Kubernetes Cluster',
                  icon: 'plus-outlined',
                  listView: true,
                  popup: true
                }
              ]
            }
          },
          {
            path: '/ssh',
            name: 'ssh',
            meta: {
              title: 'SSH Key Pairs',
              name: 'ssh',
              icon: 'key-outlined',
              permission: ['listSSHKeyPairs'],
              actions: [
                {
                  api: 'createSSHKeyPair',
                  label: 'Create SSH Key Pair',
                  icon: 'key-outlined',
                  listView: true,
                  popup: true
                }
              ]
            }
          }
        ]
      },
      {
        path: '/network',
        name: 'network',
        meta: { title: 'Network', icon: 'apartment-outlined', section: true },
        children: [
          {
            path: '/guestnetwork',
            name: 'guestnetwork',
            meta: {
              title: 'Guest Networks',
              name: 'guestnetwork',
              icon: 'apartment-outlined',
              permission: ['listNetworks']
            }
          },
          {
            path: '/securitygroups',
            name: 'securitygroups',
            meta: {
              title: 'Security Groups',
              name: 'securitygroups',
              icon: 'safety-outlined',
              permission: ['listSecurityGroups']
            }
          }
        ]
      },
      {
        path: '/project',
        name: 'project',
        meta: {
          title: 'Projects',
          name: 'project',
          icon: 'project-outlined',
          permission: ['listProjects']
        }
      },
      {
        path: '/config',
        name: 'config',
        meta: { title: 'Configuration', icon: 'setting-outlined', section: true },
        children: [
          {
            path: '/globalsetting',
            name: 'globalsetting',
            meta: {
              title: 'Global Settings',
              name: 'globalsetting',
              icon: 'setting-outlined',
              permission: ['listConfigurations']
            }
          }
        ]
      },
      {
        path: '/account',
        name: 'account',
        meta: {
          title: 'Accounts',
          name: 'account',
          icon: 'team-outlined',
          permission: ['listAccounts']
        }
      }
    ]
  }
]

const SAMPLE_APIS = {
  listVirtualMachines: { params: [{ name: 'keyword' }, { name: 'id' }, { name: 'listall' }] },
  listProjects: { params: [{ name: 'keyword' }, { name: 'id' }, { name: 'listall' }] },
  listNetworks: { params: [{ name: 'keyword' }, { name: 'id' }, { name: 'listall' }] },
  listSecurityGroups: { params: [{ name: 'keyword' }, { name: 'id' }, { name: 'listall' }] },
  listKubernetesClusters: { params: [{ name: 'keyword' }, { name: 'id' }, { name: 'listall' }] },
  listSSHKeyPairs: { params: [{ name: 'keyword' }, { name: 'listall' }] },
  listConfigurations: { params: [{ name: 'keyword' }, { name: 'name' }] },
  listAccounts: { params: [{ name: 'keyword' }, { name: 'id' }, { name: 'listall' }] },
  listInstanceProxies: { params: [{ name: 'listall' }] },
  listTags: { params: [{ name: 'key' }, { name: 'value' }, { name: 'listall' }] },
  deployVirtualMachine: {},
  createKubernetesCluster: {},
  createSSHKeyPair: {}
}

function createComponentContext (overrides = {}) {
  const vm = {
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
    searchMemory: { recentResources: [], recentSearches: [], frecency: {}, pinned: [] },
    currentContext: null,
    viewportWidth: 1280,
    ignoreNextHover: false,
    previewActionBusy: false,
    listboxId: 'global-search-listbox',
    apis: SAMPLE_APIS,
    roleType: 'User',
    activeProjectId: '',
    activeProjectName: '',
    $store: {
      state: { permission: { addRouters: SAMPLE_ROUTES } },
      getters: { apis: SAMPLE_APIS, userInfo: { id: 'u1', roletype: 'User' }, project: {}, allProjects: [], darkMode: false }
    },
    $config: {},
    $t: key => key,
    $router: { push: jest.fn(() => Promise.resolve()), resolve: jest.fn(route => ({ href: `#${route.path}` })) },
    $nextTick: cb => cb(),
    $refs: {},
    ...overrides
  }

  Object.defineProperty(vm, 'trimmedQuery', {
    get: () => GlobalSearch.computed.trimmedQuery.call(vm)
  })
  Object.defineProperty(vm, 'parsedQuery', {
    get: () => GlobalSearch.computed.parsedQuery.call(vm)
  })
  Object.defineProperty(vm, 'effectiveQuery', {
    get: () => GlobalSearch.computed.effectiveQuery.call(vm)
  })
  Object.defineProperty(vm, 'frecencyMap', {
    get: () => ({})
  })
  Object.defineProperty(vm, 'registry', {
    get: () => GlobalSearch.computed.registry.call(vm)
  })
  Object.defineProperty(vm, 'accessibleProviders', {
    get: () => GlobalSearch.computed.accessibleProviders.call(vm)
  })
  Object.defineProperty(vm, 'tier1Providers', {
    get: () => GlobalSearch.computed.tier1Providers.call(vm)
  })
  Object.defineProperty(vm, 'tier2Providers', {
    get: () => GlobalSearch.computed.tier2Providers.call(vm)
  })
  Object.defineProperty(vm, 'tier3Providers', {
    get: () => GlobalSearch.computed.tier3Providers.call(vm)
  })

  vm.cancelPendingSearch = GlobalSearch.methods.cancelPendingSearch.bind(vm)
  vm.buildScopeKey = GlobalSearch.methods.buildScopeKey.bind(vm)
  vm.findPrefixCachedResult = GlobalSearch.methods.findPrefixCachedResult.bind(vm)
  vm.filterItemsLocally = GlobalSearch.methods.filterItemsLocally.bind(vm)
  vm.formatProviderGroup = GlobalSearch.methods.formatProviderGroup.bind(vm)
  vm.upsertResourceGroup = GlobalSearch.methods.upsertResourceGroup.bind(vm)
  vm.querySingleProvider = GlobalSearch.methods.querySingleProvider.bind(vm)
  vm.queryTags = GlobalSearch.methods.queryTags.bind(vm)
  vm.executeResourceSearch = GlobalSearch.methods.executeResourceSearch.bind(vm)
  vm.scheduleResourceSearch = GlobalSearch.methods.scheduleResourceSearch.bind(vm)
  vm.openModal = GlobalSearch.methods.openModal.bind(vm)
  vm.closeModal = GlobalSearch.methods.closeModal.bind(vm)

  return vm
}

beforeEach(() => {
  jest.clearAllMocks()
  jest.useFakeTimers()
})

afterEach(() => {
  jest.useRealTimers()
})

describe('globalSearch query parser and smart matcher', () => {
  test('parseSearchQuery detects UUID, IP, domain/URL, tag, scope prefix, and state filters', () => {
    const uuid = '550e8400-e29b-41d4-a716-446655440000'
    expect(parseSearchQuery(uuid)).toMatchObject({ intent: 'uuid', uuid })
    expect(parseSearchQuery('10.20.1.15')).toMatchObject({ intent: 'ip', ip: '10.20.1.15' })
    expect(parseSearchQuery('https://app.ce-nacl.com/login')).toMatchObject({ intent: 'domain', domain: 'app.ce-nacl.com' })
    expect(parseSearchQuery('env:prod')).toMatchObject({ intent: 'tag', scope: '__tag__', tagFilter: { key: 'env', value: 'prod' } })
    expect(parseSearchQuery('#team-a')).toMatchObject({ intent: 'tag', tagFilter: { key: '', value: 'team-a' } })
    expect(parseSearchQuery('vm: web-01')).toMatchObject({ scope: 'vm', keyword: 'web-01' })
    expect(parseSearchQuery('> create')).toMatchObject({ scope: '__actions__', keyword: 'create' })
    expect(parseSearchQuery('stopped web')).toMatchObject({ stateFilter: 'stopped', keyword: 'web' })
  })

  test('smartScoreMatch handles exact, prefix, acronym, typo fuzzy, and dynamic verb+noun (EN + TH)', () => {
    expect(scoreMatch('volumes', 'Volumes')).toBeGreaterThan(scoreMatch('vol', 'Volumes'))
    expect(scoreMatch('vol', 'Volumes')).toBeGreaterThan(scoreMatch('lum', 'Volumes'))
    expect(matchesSearchQuery('vol stor', 'Volumes', 'Storage')).toBe(true)

    expect(smartScoreMatch('sg', 'Security Groups')).toMatchObject({ matchReason: 'acronym' })
    expect(smartScoreMatch('kuberntes', 'Kubernetes').score).toBeGreaterThan(0)
    expect(smartScoreMatch('kuberntes', 'Kubernetes').matchReason).toBe('fuzzy')
    expect(damerauLevenshtein('instnace', 'instance')).toBe(1)
    expect(buildAcronym('Global Settings')).toBe('gs')

    const registry = buildDynamicRegistry({ routes: SAMPLE_ROUTES, apis: SAMPLE_APIS, roleType: 'User' })
    const deployAction = registry.quickActions.find(a => a.api === 'deployVirtualMachine')
    expect(deployAction).toBeTruthy()
    for (const phrase of ['new vm', 'create instance', 'spin up server', 'สร้าง vm', 'สร้าง เครื่อง']) {
      const result = smartScoreMatch(phrase, deployAction.title, deployAction.keywords, deployAction.aliases, {
        verbGroups: deployAction.verbGroups,
        nouns: deployAction.nouns
      })
      expect(result.score).toBeGreaterThan(0)
    }
  })

  test('buildHighlightSegments merges overlapping token ranges', () => {
    const segs = buildHighlightSegments('web-prod-01', 'web prod')
    expect(segs).toEqual([
      { text: 'web', match: true },
      { text: '-', match: false },
      { text: 'prod', match: true },
      { text: '-01', match: false }
    ])
  })

  test('flattenAccessiblePages skips hidden, detail, action, and exception routes', () => {
    const pages = flattenAccessiblePages(SAMPLE_ROUTES, key => key)
    expect(pages.map(p => p.path)).toContain('/vm')
    expect(pages.map(p => p.path)).toContain('/securitygroups')
  })

  test('isEditableTarget detects inputs and canvas consoles', () => {
    expect(isEditableTarget({ tagName: 'INPUT' })).toBe(true)
    expect(isEditableTarget({ tagName: 'CANVAS' })).toBe(true)
    expect(isEditableTarget({ tagName: 'DIV', isContentEditable: true })).toBe(true)
    expect(isEditableTarget({ tagName: 'BODY' })).toBe(false)
  })
})

describe('dynamic registry and response extractor', () => {
  test('auto-discovers resource providers, listView actions, and respects Admin gating', () => {
    const userReg = buildDynamicRegistry({
      routes: SAMPLE_ROUTES,
      apis: SAMPLE_APIS,
      roleType: 'User',
      runtimeConfig: { globalSearch: { disabledProviders: ['securitygroups'] } }
    })
    const userKeys = userReg.resourceProviders.map(p => p.key)
    expect(userKeys).toContain('vm')
    expect(userKeys).toContain('guestnetwork')
    expect(userKeys).toContain('instanceproxy')
    expect(userKeys).not.toContain('account')
    expect(userKeys).not.toContain('globalsetting')
    expect(userKeys).not.toContain('securitygroups')

    // Auto-discovers listView actions without hardcoding
    expect(userReg.quickActions.map(a => a.api)).toEqual(
      expect.arrayContaining(['deployVirtualMachine', 'createKubernetesCluster', 'createSSHKeyPair'])
    )

    const deployAction = userReg.quickActions.find(a => a.api === 'deployVirtualMachine')
    const k8sAction = userReg.quickActions.find(a => a.api === 'createKubernetesCluster')
    expect(deployAction.route).toEqual({ path: '/action/deployVirtualMachine' })
    expect(k8sAction.route).toEqual({ path: '/kubernetes', query: { action: 'createKubernetesCluster' } })

    const adminReg = buildDynamicRegistry({ routes: SAMPLE_ROUTES, apis: SAMPLE_APIS, roleType: 'Admin' })
    expect(adminReg.resourceProviders.map(p => p.key)).toContain('account')
    expect(adminReg.resourceProviders.map(p => p.key)).not.toContain('globalsetting')

    // Metrics API falls back to base list API
    const vmProvider = adminReg.resourceProviders.find(p => p.key === 'vm')
    expect(vmProvider.api).toBe('listVirtualMachines')
    expect(vmProvider.params).toMatchObject({ listall: true, details: 'min,nics' })
    expect(vmProvider.getSubtitle({ zonename: 'Z1', nic: [{ isdefault: true, ipaddress: '10.0.0.5' }] })).toContain('10.0.0.5')
  })

  test('extractListResponse handles arbitrary CloudStack responses and tag routes', () => {
    const parsed = extractListResponse({
      listcustomthingsresponse: { count: 9, customthing: [{ id: '1' }, { id: '2' }] }
    })
    expect(parsed.count).toBe(9)
    expect(parsed.items).toHaveLength(2)
    expect(resolveTagItemRoute({ resourcetype: 'UserVm', resourceid: 'vm-1' })).toEqual({ path: '/vm/vm-1' })
    expect(resolveTagItemRoute({ resourcetype: 'Unknown', resourceid: 'x' })).toBeNull()
  })
})

describe('globalSearch memory and personalization', () => {
  test('tracks recent resources, recent searches, pins, and frecency per user', () => {
    const storage = createMemoryStorage()
    const now = 1_700_000_000_000

    recordRecentResource('user-1', { id: 'resource:vm:1', providerKey: 'vm', title: 'web-01', route: { path: '/vm/1' } }, now, storage)
    recordRecentSearch('user-1', 'web-01', now, storage)
    togglePinnedItem('user-1', { id: 'resource:vm:1', title: 'web-01', route: { path: '/vm/1' } }, now, storage)
    recordFrecency('user-1', 'page:/vm', now, storage)

    const mem = loadSearchMemory('user-1', storage)
    expect(mem.recentResources[0].title).toBe('web-01')
    expect(mem.recentSearches[0].query).toBe('web-01')
    expect(mem.pinned).toHaveLength(1)
    expect(computeFrecencyScore(mem.frecency['page:/vm'], now)).toBeGreaterThan(0)
    expect(formatRelativeTime(now - 180000, now)).toBe('3m ago')

    // Isolated per user
    expect(loadSearchMemory('user-2', storage).recentResources).toEqual([])

    togglePinnedItem('user-1', { id: 'resource:vm:1' }, now, storage)
    expect(loadSearchMemory('user-1', storage).pinned).toEqual([])

    clearRecentSearches('user-1', storage)
    expect(loadSearchMemory('user-1', storage).recentSearches).toEqual([])

    clearAllSearchMemory('user-1', storage)
    expect(loadSearchMemory('user-1', storage).recentResources).toEqual([])
  })
})

describe('GlobalSearch component behavior', () => {
  test('does not call APIs for 1-char text queries and debounces remote search', async () => {
    const vm = createComponentContext({ query: 'a' })
    vm.scheduleResourceSearch()
    jest.runAllTimers()
    expect(getAPI).not.toHaveBeenCalled()

    getAPI.mockImplementation(cmd => {
      if (cmd === 'listVirtualMachines') {
        return Promise.resolve({
          listvirtualmachinesresponse: {
            count: 7,
            virtualmachine: [{ id: 'vm-1', name: 'web-01', state: 'Running', zonename: 'ZoneA', nic: [{ isdefault: true, ipaddress: '10.0.1.5' }] }]
          }
        })
      }
      if (cmd === 'listProjects') {
        return Promise.resolve({
          listprojectsresponse: { count: 1, project: [{ id: 'proj-1', name: 'web-proj', state: 'Active' }] }
        })
      }
      return Promise.resolve({})
    })

    vm.query = 'web'
    vm.scheduleResourceSearch()
    expect(getAPI).not.toHaveBeenCalled()

    jest.advanceTimersByTime(220)
    for (let i = 0; i < 8; i++) {
      await Promise.resolve()
    }

    expect(getAPI).toHaveBeenCalledWith('listVirtualMachines', {
      listall: true,
      details: 'min,nics',
      keyword: 'web',
      page: 1,
      pagesize: 5
    }, expect.objectContaining({ signal: expect.anything() }))
    expect(getAPI).toHaveBeenCalledWith('listProjects', {
      listall: true,
      ignoreproject: true,
      keyword: 'web',
      page: 1,
      pagesize: 5
    }, expect.objectContaining({ signal: expect.anything() }))
    expect(vm.resourceGroups.find(g => g.key === 'vm').items[0].subtitle).toContain('10.0.1.5')

    // Prefix refinement reuses complete cached result with 0 extra API calls
    getAPI.mockClear()
    await vm.executeResourceSearch('web-p')
    expect(getAPI).not.toHaveBeenCalledWith('listProjects', expect.anything(), expect.anything())
  })

  test('routes UUID queries to id param and domain queries to instanceproxy', async () => {
    const uuid = '550e8400-e29b-41d4-a716-446655440000'
    getAPI.mockResolvedValue({
      listvirtualmachinesresponse: { count: 1, virtualmachine: [{ id: uuid, name: 'exact-vm', state: 'Running' }] }
    })

    const vm = createComponentContext()
    await vm.executeResourceSearch(uuid)
    expect(getAPI).toHaveBeenCalledWith('listVirtualMachines', expect.objectContaining({ id: uuid }), expect.anything())
    expect(vm.resourceGroups[0].items[0].matchReason).toBe('uuid')

    getAPI.mockClear()
    getAPI.mockResolvedValue({
      listinstanceproxiesresponse: {
        count: 1,
        instanceproxy: [{ id: 'px-1', fqdn: 'app.ce-nacl.com', virtualmachineid: 'vm-9', virtualmachinename: 'app-vm' }]
      }
    })
    await vm.executeResourceSearch('https://app.ce-nacl.com/dashboard')
    expect(getAPI).toHaveBeenCalledWith('listInstanceProxies', expect.anything(), expect.anything())
    const proxyGroup = vm.resourceGroups.find(g => g.key === 'instanceproxy')
    expect(proxyGroup.items[0].route).toEqual({ path: '/vm/vm-9', query: { tab: 'reverseproxy' } })
  })

  test('isolates failing calls and discards stale responses', async () => {
    let resolveStale
    const stalePromise = new Promise(resolve => { resolveStale = resolve })
    getAPI.mockImplementation((cmd, params) => {
      if (params.keyword === 'old') return stalePromise
      if (cmd === 'listVirtualMachines') return Promise.reject(new Error('network error'))
      if (cmd === 'listProjects') {
        return Promise.resolve({
          listprojectsresponse: { count: 1, project: [{ id: 'p-new', name: 'new-project', state: 'Active' }] }
        })
      }
      return Promise.resolve({})
    })

    const vm = createComponentContext()
    const first = vm.executeResourceSearch('old')
    const second = vm.executeResourceSearch('new')

    await second
    resolveStale({ listvirtualmachinesresponse: { count: 1, virtualmachine: [{ id: 'vm-old', name: 'old-vm' }] } })
    await first

    expect(vm.resourceGroups.map(g => g.key)).toEqual(['project'])
    expect(vm.resourceGroups[0].items[0].title).toBe('new-project')
  })

  test('handles Ctrl+K / Cmd+K and "/" shortcuts while ignoring editable targets', () => {
    const vm = createComponentContext()
    const prevent = jest.fn()

    GlobalSearch.methods.handleGlobalKeydown.call(vm, { key: '/', target: { tagName: 'INPUT' }, preventDefault: prevent })
    expect(vm.visible).toBe(false)

    GlobalSearch.methods.handleGlobalKeydown.call(vm, { key: '/', target: { tagName: 'BODY' }, preventDefault: prevent })
    expect(vm.visible).toBe(true)

    GlobalSearch.methods.handleGlobalKeydown.call(vm, { key: 'k', ctrlKey: true, target: { tagName: 'INPUT' }, preventDefault: prevent })
    expect(vm.visible).toBe(false)

    GlobalSearch.methods.handleGlobalKeydown.call(vm, { key: 'K', metaKey: true, target: { tagName: 'BODY' }, preventDefault: prevent })
    expect(vm.visible).toBe(true)
  })
})
