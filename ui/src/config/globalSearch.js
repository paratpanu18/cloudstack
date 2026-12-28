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
export const DEBOUNCE_MS = 300
export const MAX_SUGGESTED_PAGES = 6

export const SUGGESTED_PAGE_PATHS = [
  '/dashboard',
  '/vm',
  '/volume',
  '/guestnetwork',
  '/vpc',
  '/publicip',
  '/kubernetes',
  '/ssh',
  '/project'
]

export const RESOURCE_PROVIDERS = [
  {
    key: 'vm',
    api: 'listVirtualMachines',
    responseKey: 'listvirtualmachinesresponse',
    itemsKey: 'virtualmachine',
    label: 'label.instances',
    icon: 'cloud-server-outlined',
    listPath: '/vm',
    params: { listall: true, details: 'min' },
    getTitle: item => item.displayname || item.name || item.id,
    getSubtitle: item => [item.zonename, item.ipaddress].filter(Boolean).join(' · '),
    getState: item => item.state || ''
  },
  {
    key: 'volume',
    api: 'listVolumes',
    responseKey: 'listvolumesresponse',
    itemsKey: 'volume',
    label: 'label.volumes',
    icon: 'hdd-outlined',
    listPath: '/volume',
    params: { listall: true },
    getTitle: item => item.name || item.id,
    getSubtitle: item => [item.type, item.vmname].filter(Boolean).join(' · '),
    getState: item => item.state || ''
  },
  {
    key: 'guestnetwork',
    api: 'listNetworks',
    responseKey: 'listnetworksresponse',
    itemsKey: 'network',
    label: 'label.guest.networks',
    icon: 'apartment-outlined',
    listPath: '/guestnetwork',
    params: { listall: true },
    getTitle: item => item.name || item.id,
    getSubtitle: item => [item.cidr, item.zonename].filter(Boolean).join(' · '),
    getState: item => item.state || ''
  },
  {
    key: 'vpc',
    api: 'listVPCs',
    responseKey: 'listvpcsresponse',
    itemsKey: 'vpc',
    label: 'label.vpcs',
    icon: 'deployment-unit-outlined',
    listPath: '/vpc',
    params: { listall: true },
    getTitle: item => item.name || item.id,
    getSubtitle: item => [item.cidr, item.zonename].filter(Boolean).join(' · '),
    getState: item => item.state || ''
  },
  {
    key: 'publicip',
    api: 'listPublicIpAddresses',
    responseKey: 'listpublicipaddressesresponse',
    itemsKey: 'publicipaddress',
    label: 'label.public.ip.addresses',
    icon: 'environment-outlined',
    listPath: '/publicip',
    params: { listall: true },
    getTitle: item => item.ipaddress || item.id,
    getSubtitle: item => [item.associatednetworkname || item.vpcname, item.zonename].filter(Boolean).join(' · '),
    getState: item => item.state || ''
  },
  {
    key: 'kubernetes',
    api: 'listKubernetesClusters',
    responseKey: 'listkubernetesclustersresponse',
    itemsKey: 'kubernetescluster',
    label: 'label.kubernetes.cluster',
    icon: 'cluster-outlined',
    listPath: '/kubernetes',
    params: { listall: true },
    getTitle: item => item.name || item.id,
    getSubtitle: item => item.zonename || '',
    getState: item => item.state || ''
  },
  {
    key: 'project',
    api: 'listProjects',
    responseKey: 'listprojectsresponse',
    itemsKey: 'project',
    label: 'label.projects',
    icon: 'project-outlined',
    listPath: '/project',
    params: { listall: true, ignoreproject: true },
    getTitle: item => item.name || item.id,
    getSubtitle: item => (item.displaytext && item.displaytext !== item.name) ? item.displaytext : (item.domain || ''),
    getState: item => item.state || ''
  },
  {
    key: 'account',
    api: 'listAccounts',
    responseKey: 'listaccountsresponse',
    itemsKey: 'account',
    label: 'label.accounts',
    icon: 'team-outlined',
    listPath: '/account',
    params: { listall: true, ignoreproject: true },
    adminOnly: true,
    getTitle: item => item.name || item.id,
    getSubtitle: item => [item.domain, item.rolename].filter(Boolean).join(' · '),
    getState: item => item.state || ''
  },
  {
    key: 'accountuser',
    api: 'listUsers',
    responseKey: 'listusersresponse',
    itemsKey: 'user',
    label: 'label.users',
    icon: 'user-outlined',
    listPath: '/accountuser',
    params: { listall: true, ignoreproject: true },
    adminOnly: true,
    getTitle: item => item.username || item.id,
    getSubtitle: item => {
      const fullName = [item.firstname, item.lastname].filter(Boolean).join(' ')
      return [fullName, item.account].filter(Boolean).join(' · ')
    },
    getState: item => item.state || ''
  },
  {
    key: 'domain',
    api: 'listDomains',
    responseKey: 'listdomainsresponse',
    itemsKey: 'domain',
    label: 'label.domains',
    icon: 'block-outlined',
    listPath: '/domain',
    params: { listall: true, ignoreproject: true },
    adminOnly: true,
    getTitle: item => item.name || item.id,
    getSubtitle: item => item.path || '',
    getState: () => ''
  }
]

export const QUICK_ACTIONS = [
  {
    key: 'deployVirtualMachine',
    api: 'deployVirtualMachine',
    label: 'label.create.instance',
    icon: 'cloud-server-outlined',
    route: { path: '/action/deployVirtualMachine' },
    aliases: [
      'create instance',
      'new instance',
      'add instance',
      'launch instance',
      'deploy instance',
      'create vm',
      'new vm',
      'add vm',
      'launch vm',
      'deploy vm',
      'spin up vm',
      'create virtual machine',
      'new virtual machine',
      'deploy virtual machine',
      'create server',
      'new server',
      'create cloud server',
      'new cloud server'
    ],
    keywords: 'vm vms instance instances virtual machine server servers cloud compute new create add deploy launch spin up make build provision start'
  },
  {
    key: 'createKubernetesCluster',
    api: 'createKubernetesCluster',
    label: 'label.kubernetes.cluster.create',
    icon: 'cluster-outlined',
    route: { path: '/kubernetes', query: { action: 'createKubernetesCluster' } },
    keywords: 'kubernetes k8s cks cluster create'
  },
  {
    key: 'createVolume',
    api: 'createVolume',
    label: 'label.action.create.volume',
    icon: 'hdd-outlined',
    route: { path: '/volume', query: { action: 'createVolume' } },
    keywords: 'volume disk storage create add'
  },
  {
    key: 'createNetwork',
    api: 'createNetwork',
    label: 'label.add.network',
    icon: 'apartment-outlined',
    route: { path: '/guestnetwork', query: { action: 'createNetwork' } },
    keywords: 'network guest isolated shared create add'
  },
  {
    key: 'createVPC',
    api: 'createVPC',
    label: 'label.add.vpc',
    icon: 'deployment-unit-outlined',
    route: { path: '/vpc', query: { action: 'createVPC' } },
    keywords: 'vpc virtual private cloud network create add'
  },
  {
    key: 'registerTemplate',
    api: 'registerTemplate',
    label: 'label.action.register.template',
    icon: 'picture-outlined',
    route: { path: '/template', query: { action: 'registerTemplate' } },
    keywords: 'template image register url add'
  },
  {
    key: 'registerIso',
    api: 'registerIso',
    label: 'label.action.register.iso',
    icon: 'file-zip-outlined',
    route: { path: '/iso', query: { action: 'registerIso' } },
    keywords: 'iso image register url add'
  },
  {
    key: 'createSSHKeyPair',
    api: 'createSSHKeyPair',
    label: 'label.create.ssh.key.pair',
    icon: 'key-outlined',
    route: { path: '/ssh', query: { action: 'createSSHKeyPair' } },
    keywords: 'ssh key pair create add'
  },
  {
    key: 'createProject',
    api: 'createProject',
    label: 'label.create.project',
    icon: 'project-outlined',
    route: { path: '/project', query: { action: 'createProject' } },
    keywords: 'project new create add'
  },
  {
    key: 'deployVnfAppliance',
    api: 'deployVnfAppliance',
    label: 'label.vnf.appliance.add',
    icon: 'gateway-outlined',
    route: { path: '/action/deployVnfAppliance' },
    keywords: 'vnf appliance deploy add network'
  }
]
