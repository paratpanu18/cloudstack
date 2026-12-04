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

import { flushPromises, mount } from '@vue/test-utils'
import { postAPI } from '@/api'
import BulkDeleteAccounts from '@/views/iam/BulkDeleteAccounts.vue'

jest.mock('@/api', () => ({ postAPI: jest.fn() }))

const accounts = [
  { id: 'one', name: 'One', domainpath: 'ROOT/Example', state: 'enabled' },
  { id: 'two', name: 'Two', domainpath: 'ROOT/Example', state: 'locked' },
  { id: 'three', name: 'Three', domainpath: 'ROOT/Example', state: 'disabled' }
]

let wrapper
let pollJob

function mountBatch (selectedItems = accounts) {
  pollJob = jest.fn()
  wrapper = mount(BulkDeleteAccounts, {
    attachTo: document.body,
    props: { selectedItems, selectedRowKeys: selectedItems.map(account => account.id) },
    global: {
      mocks: {
        $t: key => key,
        $store: { getters: { userInfo: { accountid: 'caller' } } },
        $pollJob: pollJob
      }
    }
  })
}

beforeEach(() => jest.clearAllMocks())
afterEach(() => wrapper.unmount())

test('requires exact confirmation and collects every deletion result in a mixed-state batch', async () => {
  postAPI.mockImplementation((command, { id }) => Promise.resolve({ deleteaccountresponse: { jobid: id } }))
  mountBatch()

  const confirmation = wrapper.get('input#bulk-delete-confirmation')
  const submit = wrapper.get('button[type="submit"]')
  await confirmation.setValue('delete')
  expect(submit.element.disabled).toBe(true)
  submit.element.click()
  expect(postAPI).not.toHaveBeenCalled()

  await confirmation.setValue('DELETE')
  expect(submit.element.disabled).toBe(false)
  submit.element.click()
  await flushPromises()
  await wrapper.vm.deleteAccounts()
  expect(postAPI).toHaveBeenCalledTimes(1)
  pollJob.mock.calls[0][0].successMethod()
  await flushPromises()
  pollJob.mock.calls[1][0].errorMethod({ jobresult: { errortext: 'Account has protected instances' } })
  await flushPromises()
  pollJob.mock.calls[2][0].successMethod()
  await flushPromises()

  expect(postAPI.mock.calls).toEqual(accounts.map(({ id }) => ['deleteAccount', { id }]))
  expect(wrapper.vm.results.two.error).toBe('Account has protected instances')
  expect(wrapper.vm.results.three.status).toBe('message.delete.account.success')
  expect(wrapper.emitted('refresh-data')).toHaveLength(1)
})

test.each([
  { id: 'caller', name: 'Caller' },
  { id: 'default', name: 'Default', isdefault: true }
])('blocks a batch containing the protected account $id', async account => {
  mountBatch([...accounts, account])
  await wrapper.setData({ form: { confirmation: 'DELETE' } })
  await wrapper.vm.deleteAccounts()
  expect(postAPI).not.toHaveBeenCalled()
})
