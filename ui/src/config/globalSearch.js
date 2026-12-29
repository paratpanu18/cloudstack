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

export const MIN_REMOTE_QUERY_LENGTH = 2
export const REMOTE_PAGE_SIZE = 5
export const DEBOUNCE_MS = 220
export const CACHE_TTL_MS = 25000
export const MAX_SUGGESTED_PAGES = 6
export const MAX_RECENT_RESOURCES = 8
export const MAX_RECENT_SEARCHES = 6
export const MAX_PINNED_ITEMS = 8
export const MAX_TIER1_PROVIDERS = 8

export const SUGGESTED_PAGE_PATHS = [
  '/dashboard',
  '/vm',
  '/volume',
  '/guestnetwork',
  '/vpc',
  '/publicip',
  '/kubernetes',
  '/ssh',
  '/project',
  '/globalsetting',
  '/host'
]

export const VERB_SYNONYMS = {
  create: ['create', 'new', 'add', 'deploy', 'launch', 'spin', 'spin up', 'make', 'build', 'provision', 'start', 'register', 'upload', 'import', 'สร้าง', 'เพิ่ม', 'เปิด', 'ลงทะเบียน'],
  register: ['register', 'upload', 'import', 'add', 'new', 'create', 'ลงทะเบียน', 'อัปโหลด', 'เพิ่ม'],
  update: ['edit', 'update', 'modify', 'change', 'configure', 'แก้ไข', 'ปรับ', 'ตั้งค่า'],
  delete: ['delete', 'remove', 'destroy', 'drop', 'ลบ', 'เอาออก'],
  list: ['list', 'show', 'view', 'find', 'browse', 'manage', 'ดู', 'แสดง', 'จัดการ']
}

export const NOUN_SYNONYMS = {
  vm: ['vm', 'vms', 'instance', 'instances', 'virtual machine', 'server', 'servers', 'cloud server', 'compute', 'machine', 'เครื่อง', 'เซิร์ฟเวอร์', 'อินสแตนซ์'],
  volume: ['volume', 'volumes', 'disk', 'disks', 'storage', 'hdd', 'ssd', 'drive', 'ดิสก์', 'โวลุ่ม', 'สตอเรจ'],
  guestnetwork: ['network', 'networks', 'guest network', 'isolated', 'shared', 'l2', 'subnet', 'net', 'เครือข่าย', 'เน็ต'],
  vpc: ['vpc', 'vpcs', 'virtual private cloud', 'private cloud'],
  publicip: ['ip', 'ips', 'public ip', 'publicip', 'address', 'floating ip', 'nat', 'ไอพี'],
  kubernetes: ['kubernetes', 'k8s', 'cks', 'cluster', 'clusters', 'container', 'containers', 'คูเบอร์เนทีส'],
  template: ['template', 'templates', 'image', 'images', 'os', 'ami', 'เทมเพลต', 'อิมเมจ'],
  iso: ['iso', 'isos', 'cd', 'dvd', 'image', 'boot'],
  snapshot: ['snapshot', 'snapshots', 'snap', 'backup', 'สแนปช็อต', 'สำรอง'],
  vmsnapshot: ['vm snapshot', 'vmsnapshot', 'instance snapshot', 'checkpoint'],
  ssh: ['ssh', 'key', 'keys', 'keypair', 'key pair', 'ssh key', 'คีย์'],
  project: ['project', 'projects', 'workspace', 'โปรเจกต์', 'โครงการ'],
  account: ['account', 'accounts', 'tenant', 'บัญชี'],
  accountuser: ['user', 'users', 'member', 'person', 'ผู้ใช้', 'สมาชิก'],
  domain: ['domain', 'domains', 'org', 'organization', 'โดเมน', 'องค์กร'],
  globalsetting: ['setting', 'settings', 'config', 'configuration', 'global setting', 'global settings', 'gs', 'parameter', 'ตั้งค่า', 'คอนฟิก'],
  host: ['host', 'hosts', 'node', 'nodes', 'hypervisor', 'kvm', 'server', 'โฮสต์', 'โหนด'],
  zone: ['zone', 'zones', 'datacenter', 'dc', 'region', 'โซน'],
  cluster: ['cluster', 'clusters', 'compute cluster'],
  pod: ['pod', 'pods', 'rack'],
  storagepool: ['primary storage', 'storagepool', 'pool', 'datastore'],
  imagestore: ['secondary storage', 'imagestore', 'nfs', 's3'],
  router: ['router', 'routers', 'vr', 'virtual router', 'เราเตอร์'],
  systemvm: ['systemvm', 'system vm', 'ssvm', 'cpvm', 'console proxy'],
  securitygroups: ['security group', 'security groups', 'sg', 'firewall', 'rules', 'ไฟร์วอลล์'],
  affinitygroup: ['affinity', 'anti-affinity', 'placement'],
  serviceoffering: ['service offering', 'compute offering', 'flavor', 'plan', 'size', 'cpu', 'ram', 'สเปก'],
  diskoffering: ['disk offering', 'volume offering', 'storage plan'],
  networkoffering: ['network offering'],
  vpcoffering: ['vpc offering'],
  event: ['event', 'events', 'log', 'logs', 'audit', 'activity', 'ประวัติ', 'ล็อก'],
  alert: ['alert', 'alerts', 'warning', 'error', 'alarm', 'แจ้งเตือน'],
  role: ['role', 'roles', 'permission', 'permissions', 'rbac', 'สิทธิ์'],
  userdata: ['userdata', 'user data', 'cloud-init', 'script', 'startup'],
  instanceproxy: ['proxy', 'reverse proxy', 'expose', 'exposed', 'fqdn', 'url', 'website', 'web', 'โดเมน', 'เว็บ', 'พร็อกซี'],
  proxydomains: ['proxy domain', 'proxy domains', 'reverse proxy', 'domain suffix', 'พร็อกซี'],
  vnfapp: ['vnf', 'appliance', 'gateway'],
  loadbalancer: ['lb', 'load balancer', 'loadbalancer', 'balancer'],
  vpncustomergateway: ['vpn', 'ipsec', 'tunnel'],
  autoscalevmgroup: ['autoscale', 'auto scale', 'scaling'],
  backuprepository: ['backup', 'repo', 'repository']
}

export const STATE_KEYWORDS = new Set([
  'running', 'stopped', 'starting', 'stopping', 'error', 'destroyed', 'expunging',
  'allocated', 'ready', 'active', 'disabled', 'enabled', 'up', 'down', 'alert',
  'implemented', 'created', 'pending', 'offline', 'online', 'disconnected'
])

export const SCOPE_ALIASES = {
  vm: 'vm',
  vms: 'vm',
  instance: 'vm',
  instances: 'vm',
  server: 'vm',
  vol: 'volume',
  volume: 'volume',
  volumes: 'volume',
  disk: 'volume',
  net: 'guestnetwork',
  network: 'guestnetwork',
  vpc: 'vpc',
  ip: 'publicip',
  publicip: 'publicip',
  k8s: 'kubernetes',
  cks: 'kubernetes',
  kubernetes: 'kubernetes',
  tpl: 'template',
  template: 'template',
  iso: 'iso',
  snap: 'snapshot',
  snapshot: 'snapshot',
  ssh: 'ssh',
  key: 'ssh',
  proj: 'project',
  project: 'project',
  acc: 'account',
  account: 'account',
  user: 'accountuser',
  dom: 'domain',
  domain: 'domain',
  cfg: 'globalsetting',
  config: 'globalsetting',
  setting: 'globalsetting',
  settings: 'globalsetting',
  host: 'host',
  node: 'host',
  zone: 'zone',
  router: 'router',
  vr: 'router',
  sg: 'securitygroups',
  proxy: 'instanceproxy',
  url: 'instanceproxy',
  tag: '__tag__',
  tags: '__tag__',
  page: '__pages__',
  pages: '__pages__',
  act: '__actions__',
  action: '__actions__',
  actions: '__actions__',
  cmd: '__commands__',
  command: '__commands__',
  commands: '__commands__'
}

export const IP_SENSITIVE_PROVIDERS = new Set([
  'vm', 'publicip', 'guestnetwork', 'vpc', 'router', 'host', 'systemvm', 'ilbvm', 'vnfapp'
])

export const TAG_ROUTE_MAP = {
  UserVm: '/vm',
  VM: '/vm',
  Volume: '/volume',
  Snapshot: '/snapshot',
  VMSnapshot: '/vmsnapshot',
  Network: '/guestnetwork',
  VPC: '/vpc',
  PublicIpAddress: '/publicip',
  Template: '/template',
  ISO: '/iso',
  Project: '/project',
  SecurityGroup: '/securitygroups',
  AffinityGroup: '/affinitygroup',
  SSHKeyPair: '/ssh',
  KubernetesCluster: '/kubernetes',
  Host: '/host',
  Zone: '/zone',
  Pod: '/pod',
  Cluster: '/cluster',
  StoragePool: '/storagepool',
  Account: '/account',
  Domain: '/domain'
}

export const EXCLUDED_ROUTE_NAMES = new Set([
  'dashboard',
  'apidocs',
  'infrasummary',
  'comment',
  'ldapsetting',
  'oauthsetting',
  'hypervisorcapability',
  'guestosmapping',
  'metrics',
  'quota',
  'quotasummary',
  'quotabalance',
  'quotatariff',
  'quotastatement',
  'quotaemailtemplate',
  'cloudian'
])

const getVmIp = item => {
  if (item.ipaddress) return item.ipaddress
  if (Array.isArray(item.nic) && item.nic.length > 0) {
    const defaultNic = item.nic.find(n => n.isdefault) || item.nic[0]
    return defaultNic?.ipaddress || defaultNic?.ip6address || ''
  }
  return item.ip6address || ''
}

export const PROVIDER_OVERRIDES = {
  vm: {
    tier: 1,
    priority: 100,
    params: { listall: true, details: 'min,nics' },
    getTitle: item => item.displayname || item.name || item.id,
    getSubtitle: item => [item.zonename, getVmIp(item), item.account].filter(Boolean).slice(0, 3).join(' · '),
    getState: item => item.state || '',
    getPreviewFields: item => ([
      { key: 'ipaddress', label: 'IP Address', value: getVmIp(item), copyable: true },
      { key: 'exposeddomain', label: 'Domain', value: item.exposeddomain || '', link: item.exposeddomainurl || (item.exposeddomain ? `https://${String(item.exposeddomain).split(',')[0].trim()}` : ''), copyable: true },
      { key: 'zonename', label: 'Zone', value: item.zonename || '' },
      { key: 'serviceofferingname', label: 'Offering', value: item.serviceofferingname || '' },
      { key: 'templatename', label: 'Template', value: item.templatename || '' },
      { key: 'hostname', label: 'Host', value: item.hostname || '' },
      { key: 'account', label: 'Account', value: item.account || '' },
      { key: 'id', label: 'UUID', value: item.id || '', copyable: true, mono: true }
    ])
  },
  volume: {
    tier: 1,
    priority: 90,
    getTitle: item => item.name || item.id,
    getSubtitle: item => [item.type, item.vmname, item.size ? `${Math.round(item.size / 1073741824)} GB` : ''].filter(Boolean).join(' · '),
    getState: item => item.state || '',
    getPreviewFields: item => ([
      { key: 'type', label: 'Type', value: item.type || '' },
      { key: 'vmname', label: 'Attached VM', value: item.vmname || '' },
      { key: 'size', label: 'Size', value: item.size ? `${(item.size / 1073741824).toFixed(1)} GB` : '' },
      { key: 'zonename', label: 'Zone', value: item.zonename || '' },
      { key: 'storage', label: 'Storage', value: item.storage || '' },
      { key: 'id', label: 'UUID', value: item.id || '', copyable: true, mono: true }
    ])
  },
  guestnetwork: {
    tier: 1,
    priority: 85,
    api: 'listNetworks',
    getTitle: item => item.name || item.id,
    getSubtitle: item => [item.cidr, item.type, item.zonename].filter(Boolean).join(' · '),
    getState: item => item.state || ''
  },
  vpc: {
    tier: 1,
    priority: 80,
    getTitle: item => item.name || item.id,
    getSubtitle: item => [item.cidr, item.zonename].filter(Boolean).join(' · '),
    getState: item => item.state || ''
  },
  publicip: {
    tier: 1,
    priority: 82,
    getTitle: item => item.ipaddress || item.id,
    getSubtitle: item => [item.associatednetworkname || item.vpcname, item.virtualmachinename, item.zonename].filter(Boolean).join(' · '),
    getState: item => item.state || ''
  },
  kubernetes: {
    tier: 1,
    priority: 78,
    getTitle: item => item.name || item.id,
    getSubtitle: item => [item.kubernetesversionname, item.zonename].filter(Boolean).join(' · '),
    getState: item => item.state || ''
  },
  project: {
    tier: 1,
    priority: 75,
    params: { listall: true, ignoreproject: true },
    getTitle: item => item.name || item.id,
    getSubtitle: item => (item.displaytext && item.displaytext !== item.name) ? item.displaytext : (item.domain || ''),
    getState: item => item.state || ''
  },
  account: {
    tier: 2,
    priority: 70,
    adminOnly: true,
    params: { listall: true, ignoreproject: true },
    getTitle: item => item.name || item.id,
    getSubtitle: item => [item.domain, item.rolename].filter(Boolean).join(' · '),
    getState: item => item.state || ''
  },
  accountuser: {
    tier: 2,
    priority: 68,
    adminOnly: true,
    params: { listall: true, ignoreproject: true },
    getTitle: item => item.username || item.id,
    getSubtitle: item => {
      const fullName = [item.firstname, item.lastname].filter(Boolean).join(' ')
      return [fullName, item.account, item.email].filter(Boolean).join(' · ')
    },
    getState: item => item.state || ''
  },
  domain: {
    tier: 2,
    priority: 65,
    adminOnly: true,
    params: { listall: true, ignoreproject: true },
    getTitle: item => item.name || item.id,
    getSubtitle: item => item.path || '',
    getState: () => ''
  },
  host: {
    tier: 2,
    priority: 72,
    adminOnly: true,
    params: { listall: true, ignoreproject: true },
    getTitle: item => item.name || item.id,
    getSubtitle: item => [item.ipaddress, item.clustername, item.zonename].filter(Boolean).join(' · '),
    getState: item => item.state || ''
  },
  zone: {
    tier: 2,
    priority: 60,
    params: { ignoreproject: true },
    getTitle: item => item.name || item.id,
    getSubtitle: item => [item.networktype, item.allocationstate].filter(Boolean).join(' · '),
    getState: item => item.allocationstate || ''
  },
  router: {
    tier: 2,
    priority: 66,
    adminOnly: true,
    params: { listall: true, ignoreproject: true },
    getTitle: item => item.name || item.id,
    getSubtitle: item => [item.publicip || item.guestipaddress, item.zonename].filter(Boolean).join(' · '),
    getState: item => item.state || ''
  },
  systemvm: {
    tier: 2,
    priority: 62,
    adminOnly: true,
    params: { ignoreproject: true },
    getTitle: item => item.name || item.id,
    getSubtitle: item => [item.systemvmtype, item.publicip, item.zonename].filter(Boolean).join(' · '),
    getState: item => item.state || ''
  },
  globalsetting: {
    tier: 2,
    priority: 74,
    adminOnly: true,
    api: 'listConfigurations',
    params: { ignoreproject: true },
    getTitle: item => item.name || '',
    getSubtitle: item => [item.value !== undefined && item.value !== null ? `= ${item.value}` : '', item.category || ''].filter(Boolean).join(' · '),
    getState: () => '',
    getItemRoute: item => ({ path: '/globalsetting', query: { filter: item.name } }),
    getViewAllRoute: keyword => ({ path: '/globalsetting', query: { filter: keyword } }),
    getPreviewFields: item => ([
      { key: 'name', label: 'Setting', value: item.name || '', copyable: true, mono: true },
      { key: 'value', label: 'Value', value: item.value !== undefined && item.value !== null ? String(item.value) : '(empty)', copyable: true, mono: true },
      { key: 'defaultvalue', label: 'Default', value: item.defaultvalue !== undefined && item.defaultvalue !== null ? String(item.defaultvalue) : '' },
      { key: 'category', label: 'Category', value: item.category || '' },
      { key: 'description', label: 'Description', value: item.description || '' }
    ])
  },
  template: {
    tier: 3,
    priority: 55,
    params: { templatefilter: 'self', listall: true },
    adminParams: { templatefilter: 'all', listall: true },
    getTitle: item => item.name || item.id,
    getSubtitle: item => [item.ostypename, item.hypervisor, item.arch].filter(Boolean).join(' · '),
    getState: item => item.isready ? 'Ready' : (item.status || '')
  },
  iso: {
    tier: 3,
    priority: 52,
    params: { isofilter: 'self', listall: true },
    adminParams: { isofilter: 'all', listall: true },
    getTitle: item => item.name || item.id,
    getSubtitle: item => [item.ostypename, item.zonename].filter(Boolean).join(' · '),
    getState: item => item.isready ? 'Ready' : (item.status || '')
  },
  snapshot: {
    tier: 3,
    priority: 54,
    getTitle: item => item.name || item.id,
    getSubtitle: item => [item.volumename, item.intervaltype].filter(Boolean).join(' · '),
    getState: item => item.state || ''
  },
  ssh: {
    tier: 3,
    priority: 58,
    supportsId: false,
    getTitle: item => item.name || item.id,
    getSubtitle: item => item.fingerprint || '',
    getState: () => ''
  },
  proxydomains: {
    tier: 2,
    priority: 56,
    getTitle: item => item.domain || item.id,
    getSubtitle: item => item.description || (item.ispublic ? 'Public' : 'Private'),
    getState: () => '',
    getViewAllRoute: keyword => ({ path: '/proxydomains', query: { keyword } })
  }
}

export const EXTRA_VIRTUAL_PROVIDERS = [
  {
    key: 'instanceproxy',
    api: 'listInstanceProxies',
    label: 'label.reverseproxy',
    icon: 'global-outlined',
    listPath: '/vm',
    tier: 2,
    priority: 88,
    clientFilter: true,
    params: { listall: true, pagesize: -1 },
    getTitle: item => item.fqdn || item.url || item.id,
    getSubtitle: item => [item.virtualmachinename, item.forwardport ? `:${item.forwardport}` : ''].filter(Boolean).join(' · '),
    getState: item => item.enabled === false ? 'Disabled' : 'Enabled',
    getItemRoute: item => ({ path: `/vm/${item.virtualmachineid}`, query: { tab: 'reverseproxy' } }),
    getSearchText: item => [item.fqdn, item.url, item.virtualmachinename, item.forwardhost, item.domain].filter(Boolean).join(' '),
    getPreviewFields: item => ([
      { key: 'fqdn', label: 'Domain', value: item.fqdn || '', link: item.url || (item.fqdn ? `https://${item.fqdn}` : ''), copyable: true },
      { key: 'virtualmachinename', label: 'Instance', value: item.virtualmachinename || '' },
      { key: 'target', label: 'Target', value: [item.forwardscheme || 'http', '://', item.forwardhost || '', item.forwardport ? `:${item.forwardport}` : ''].join(''), mono: true },
      { key: 'virtualmachineid', label: 'VM UUID', value: item.virtualmachineid || '', copyable: true, mono: true }
    ])
  }
]

// Backwards-compatible exports kept for callers importing the legacy config names.
export const RESOURCE_PROVIDERS = [
  'vm', 'volume', 'guestnetwork', 'vpc', 'publicip',
  'kubernetes', 'project', 'account', 'accountuser', 'domain'
].map(key => ({
  key,
  api: PROVIDER_OVERRIDES[key]?.api || `list${key}`,
  listPath: `/${key}`,
  ...PROVIDER_OVERRIDES[key]
}))

export const QUICK_ACTIONS = []
