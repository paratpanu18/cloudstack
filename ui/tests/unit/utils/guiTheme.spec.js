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

import { applyCustomGuiTheme } from '@/utils/guiTheme'
import { vueProps } from '@/vue-app'
import { getAPI } from '@/api'
import { getStoredDarkMode } from '@/utils/theme'

jest.mock('@/vue-app', () => ({
  vueProps: {
    $config: {},
    $store: { dispatch: jest.fn() },
    $localStorage: { get: jest.fn(), set: jest.fn() }
  }
}))

jest.mock('@/api', () => ({
  getAPI: jest.fn()
}))

jest.mock('../locales', () => ({
  loadLanguageAsync: jest.fn()
}), { virtual: true })

jest.mock('@/utils/theme', () => ({
  getStoredDarkMode: jest.fn()
}))

beforeEach(() => {
  jest.clearAllMocks()
  document.body.innerHTML = '<link id="favicon" rel="icon" href="" />'
  window.less = { modifyVars: jest.fn() }
  global.fetch = jest.fn(() => Promise.resolve({
    json: () => Promise.resolve({
      favicon: 'cloud.ico',
      theme: { '@primary-color': '#1890ff', '@layout-mode': 'light' },
      error: {},
      userCard: {},
      plugins: []
    })
  }))
  vueProps.$config = {
    favicon: 'cloud.ico',
    theme: { '@primary-color': '#1890ff', '@layout-mode': 'light' },
    error: {},
    userCard: {},
    plugins: []
  }
})

describe('applyCustomGuiTheme', () => {
  test('preserves stored dark mode and skips modifyVars when theme is unchanged', async () => {
    getStoredDarkMode.mockReturnValue(true)
    getAPI.mockResolvedValue({ listguithemesresponse: {} })

    await applyCustomGuiTheme(null, null)

    expect(vueProps.$store.dispatch).not.toHaveBeenCalled()
    expect(window.less.modifyVars).not.toHaveBeenCalled()
  })

  test('syncs dark mode non-destructively only when user has no stored preference and theme specifies @layout-mode', async () => {
    getStoredDarkMode.mockReturnValue(null)
    getAPI.mockResolvedValue({
      listguithemesresponse: {
        guiThemes: [{
          jsonconfiguration: JSON.stringify({
            theme: { '@primary-color': '#222222', '@layout-mode': 'dark' }
          })
        }]
      }
    })

    await applyCustomGuiTheme('acct-1', 'dom-1')

    expect(vueProps.$store.dispatch).toHaveBeenCalledWith('SyncDarkMode', true)
    expect(vueProps.$store.dispatch).not.toHaveBeenCalledWith('SetDarkMode', expect.anything())
    expect(window.less.modifyVars).toHaveBeenCalledWith({
      '@primary-color': '#222222',
      '@layout-mode': 'dark'
    })
  })
})
