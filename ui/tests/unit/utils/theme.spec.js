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

import { vueProps } from '@/vue-app'
import { DARK_MODE } from '@/store/mutation-types'
import {
  getStoredDarkMode,
  resolveInitialDarkMode,
  applyDarkModeClass,
  toggleThemeWithTransition,
  initSystemThemeListener,
  resetSystemThemeListenerForTests
} from '@/utils/theme'

describe('utils/theme', () => {
  let originalMatchMedia
  let originalStartViewTransition
  let originalAnimate
  let originalInnerWidth
  let originalInnerHeight
  let originalLocalStorage

  beforeEach(() => {
    originalMatchMedia = window.matchMedia
    originalStartViewTransition = document.startViewTransition
    originalAnimate = document.documentElement.animate
    originalInnerWidth = window.innerWidth
    originalInnerHeight = window.innerHeight
    originalLocalStorage = vueProps.$localStorage
    resetSystemThemeListenerForTests()

    document.documentElement.classList.remove('dark-mode', 'theme-transitioning')
    document.body.classList.remove('dark-mode')
    document.documentElement.style.colorScheme = ''

    Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: 1200 })
    Object.defineProperty(window, 'innerHeight', { writable: true, configurable: true, value: 800 })
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      configurable: true,
      value: jest.fn().mockImplementation((query) => ({
        matches: false,
        media: query,
        addEventListener: jest.fn(),
        removeEventListener: jest.fn()
      }))
    })

    document.documentElement.animate = jest.fn()
    vueProps.$localStorage = {
      get: jest.fn((key, defaultVal) => defaultVal),
      set: jest.fn()
    }
  })

  afterEach(() => {
    Object.defineProperty(window, 'matchMedia', { writable: true, configurable: true, value: originalMatchMedia })
    Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: originalInnerWidth })
    Object.defineProperty(window, 'innerHeight', { writable: true, configurable: true, value: originalInnerHeight })
    document.startViewTransition = originalStartViewTransition
    document.documentElement.animate = originalAnimate
    vueProps.$localStorage = originalLocalStorage
    jest.clearAllMocks()
  })

  describe('resolveInitialDarkMode', () => {
    it('defaults to browser prefers-color-scheme: dark when no value is stored', () => {
      window.matchMedia.mockImplementation((query) => ({
        matches: query === '(prefers-color-scheme: dark)',
        media: query
      }))
      expect(getStoredDarkMode()).toBeNull()
      expect(resolveInitialDarkMode()).toBe(true)
    })

    it('defaults to light when browser prefers light and no value is stored', () => {
      window.matchMedia.mockImplementation(() => ({
        matches: false
      }))
      expect(resolveInitialDarkMode()).toBe(false)
    })

    it('respects stored false even when browser prefers dark', () => {
      vueProps.$localStorage.get.mockImplementation((key) => key === DARK_MODE ? false : null)
      window.matchMedia.mockImplementation((query) => ({
        matches: query === '(prefers-color-scheme: dark)'
      }))
      expect(resolveInitialDarkMode()).toBe(false)
    })

    it('respects stored true even when browser prefers light', () => {
      vueProps.$localStorage.get.mockImplementation((key) => key === DARK_MODE ? true : null)
      window.matchMedia.mockImplementation(() => ({
        matches: false
      }))
      expect(resolveInitialDarkMode()).toBe(true)
    })
  })

  describe('applyDarkModeClass', () => {
    it('adds dark-mode class and sets colorScheme to dark when true', () => {
      applyDarkModeClass(true)
      expect(document.documentElement.classList.contains('dark-mode')).toBe(true)
      expect(document.body.classList.contains('dark-mode')).toBe(true)
      expect(document.documentElement.style.colorScheme).toBe('dark')
    })

    it('removes dark-mode class and sets colorScheme to light when false', () => {
      applyDarkModeClass(true)
      applyDarkModeClass(false)
      expect(document.documentElement.classList.contains('dark-mode')).toBe(false)
      expect(document.body.classList.contains('dark-mode')).toBe(false)
      expect(document.documentElement.style.colorScheme).toBe('light')
    })
  })

  describe('toggleThemeWithTransition', () => {
    it('animates circular clipPath from button coordinates using startViewTransition', async () => {
      const applyFn = jest.fn()
      document.startViewTransition = jest.fn((cb) => {
        cb()
        return { ready: Promise.resolve() }
      })

      const event = {
        currentTarget: {
          getBoundingClientRect: () => ({ left: 1000, top: 20, width: 40, height: 40 })
        }
      }

      await toggleThemeWithTransition(event, true, applyFn)

      expect(document.startViewTransition).toHaveBeenCalledTimes(1)
      expect(applyFn).toHaveBeenCalledWith(true)
      expect(document.documentElement.animate).toHaveBeenCalledTimes(1)
      const [keyframes, options] = document.documentElement.animate.mock.calls[0]
      expect(keyframes.clipPath[0]).toBe('circle(0px at 1020px 40px)')
      expect(keyframes.clipPath[1]).toMatch(/^circle\(\d+(\.\d+)?px at 1020px 40px\)$/)
      expect(options.pseudoElement).toBe('::view-transition-new(root)')
    })

    it('skips view transition animation when prefers-reduced-motion is reduce', async () => {
      const applyFn = jest.fn()
      document.startViewTransition = jest.fn()
      window.matchMedia.mockImplementation((query) => ({
        matches: query === '(prefers-reduced-motion: reduce)'
      }))

      await toggleThemeWithTransition(null, true, applyFn)

      expect(document.startViewTransition).not.toHaveBeenCalled()
      expect(applyFn).toHaveBeenCalledWith(true)
    })

    it('falls back cleanly when startViewTransition is unavailable', async () => {
      const applyFn = jest.fn()
      delete document.startViewTransition

      await toggleThemeWithTransition(null, true, applyFn)

      expect(applyFn).toHaveBeenCalledWith(true)
      expect(document.documentElement.classList.contains('theme-transitioning')).toBe(true)
    })
  })

  describe('initSystemThemeListener', () => {
    it('dispatches SyncDarkMode on OS change only when no preference is stored', () => {
      let changeHandler = null
      window.matchMedia.mockImplementation(() => ({
        matches: false,
        addEventListener: jest.fn((evt, cb) => {
          if (evt === 'change') changeHandler = cb
        })
      }))

      const mockStore = { dispatch: jest.fn() }
      initSystemThemeListener(mockStore)

      changeHandler({ matches: true })
      expect(mockStore.dispatch).toHaveBeenCalledWith('SyncDarkMode', true)

      vueProps.$localStorage.get.mockImplementation((key) => key === DARK_MODE ? false : null)
      mockStore.dispatch.mockClear()
      changeHandler({ matches: true })
      expect(mockStore.dispatch).not.toHaveBeenCalled()
    })
  })
})
