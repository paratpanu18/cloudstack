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

import { mount, flushPromises } from '@vue/test-utils'
import { getAPI, postAPI } from '@/api'
import store from '@/store'
import LinkDomainToLdap from '@/views/iam/LinkDomainToLdap.vue'

jest.mock('@/api', () => ({ getAPI: jest.fn(), postAPI: jest.fn() }))
jest.mock('@/store', () => ({
  getters: {
    apis: { listRoles: {}, linkDomainToLdap: {} },
    features: {},
    userInfo: { roletype: 'DomainAdmin' }
  }
}))

const confirm = jest.fn()
const resource = { id: 'domain-1' }
let wrapper

beforeEach(() => {
  jest.clearAllMocks()
  store.getters.apis = { listRoles: {}, linkDomainToLdap: {} }
  postAPI.mockResolvedValue({})
})

afterEach(() => wrapper.unmount())

async function mountForm (dynamicRolesEnabled) {
  store.getters.features.dynamicrolesenabled = dynamicRolesEnabled
  wrapper = mount(LinkDomainToLdap, {
    attachTo: document.body,
    props: { resource },
    global: {
      mocks: { $t: key => key, $confirm: confirm, $notification: { success: jest.fn(), error: jest.fn() } }
    }
  })
  await flushPromises()
}

test('submits the selected custom role for the LDAP domain link', async () => {
  const role = { id: 'role-1', name: 'Operator', type: 'User' }
  getAPI.mockResolvedValue({ listrolesresponse: { role: [role, { id: 'admin', type: 'Admin' }] } })
  await mountForm(true)

  expect(getAPI).toHaveBeenCalledWith('listRoles', { state: 'enabled' })
  expect(wrapper.vm.roles).toEqual([role])
  await wrapper.setData({ form: { ldapdomain: 'operators', assignment: 'role', roleid: role.id } })
  wrapper.get('button[type="submit"]').element.click()
  await flushPromises()

  expect(postAPI).toHaveBeenCalledWith('linkDomainToLdap', {
    domainid: resource.id, type: 'GROUP', ldapdomain: 'operators', roleid: role.id
  })
  expect(wrapper.emitted('refresh-data')).toHaveLength(1)
  expect(wrapper.emitted('close-action')).toHaveLength(1)
})

test('submits the account type when dynamic roles are disabled', async () => {
  await mountForm(false)

  expect(getAPI).not.toHaveBeenCalled()
  await wrapper.setData({ form: { ldapdomain: 'admins', accounttype: '2' } })
  wrapper.get('button[type="submit"]').element.click()
  await flushPromises()

  expect(postAPI).toHaveBeenCalledWith('linkDomainToLdap', {
    domainid: resource.id, type: 'GROUP', ldapdomain: 'admins', accounttype: '2'
  })
})

test('displays and edits an existing role mapping using its public UUID', async () => {
  store.getters.apis.listDomainLdapLink = {}
  store.getters.apis.updateDomainLdapLink = {}
  const link = { type: 'OU', ldapdomain: 'operators', accounttype: 0, roleid: 15, roleuuid: 'role-1', rolename: 'Operator' }
  getAPI.mockResolvedValue({ listdomainldaplinkresponse: { ldaplink: [link] } })
  await mountForm(false)

  expect(getAPI).toHaveBeenCalledWith('listDomainLdapLink', { domainid: resource.id })
  expect(wrapper.vm.assignmentLabel).toBe('Operator')
  wrapper.vm.editLink()
  expect(wrapper.vm.form).toMatchObject({ type: 'OU', ldapdomain: 'operators', assignment: 'role', roleid: 'role-1' })
  wrapper.vm.form.ldapdomain = 'staff'
  await wrapper.vm.handleSubmit()

  expect(postAPI).toHaveBeenCalledWith('updateDomainLdapLink', {
    domainid: resource.id, type: 'OU', ldapdomain: 'staff', roleid: 'role-1'
  })
})

test('unlinks the selected domain only after confirmation', async () => {
  store.getters.apis.listDomainLdapLink = {}
  store.getters.apis.unlinkDomainFromLdap = {}
  getAPI.mockResolvedValue({ listdomainldaplinkresponse: { ldaplink: [{ type: 'GROUP', ldapdomain: 'students', accounttype: 0 }] } })
  await mountForm(false)

  wrapper.vm.confirmUnlink()
  expect(postAPI).not.toHaveBeenCalled()
  await confirm.mock.calls[0][0].onOk()

  expect(postAPI).toHaveBeenCalledWith('unlinkDomainFromLdap', { domainid: resource.id })
  expect(wrapper.emitted('refresh-data')).toHaveLength(1)
})
