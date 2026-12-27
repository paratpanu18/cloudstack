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

let systemThemeListenerAttached = false

export function getStoredDarkMode () {
  if (!vueProps || !vueProps.$localStorage || typeof vueProps.$localStorage.get !== 'function') {
    return null
  }
  const stored = vueProps.$localStorage.get(DARK_MODE, null)
  return typeof stored === 'boolean' ? stored : null
}

export function getSystemDarkMode () {
  return Boolean(
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-color-scheme: dark)').matches
  )
}

export function resolveInitialDarkMode () {
  const stored = getStoredDarkMode()
  return typeof stored === 'boolean' ? stored : getSystemDarkMode()
}

export function applyDarkModeClass (isDark) {
  if (typeof document === 'undefined') {
    return
  }
  const root = document.documentElement
  if (root && root.classList) {
    root.classList.toggle('dark-mode', Boolean(isDark))
    if (root.style) {
      root.style.colorScheme = isDark ? 'dark' : 'light'
    }
  }
  if (document.body && document.body.classList) {
    document.body.classList.toggle('dark-mode', Boolean(isDark))
  }
}

export async function toggleThemeWithTransition (event, nextDarkMode, applyFn) {
  const hasWindow = typeof window !== 'undefined'
  const hasDocument = typeof document !== 'undefined'
  const prefersReducedMotion = Boolean(
    hasWindow &&
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )

  if (prefersReducedMotion || !hasDocument || !hasWindow || typeof document.startViewTransition !== 'function') {
    if (!prefersReducedMotion && hasDocument && document.documentElement && document.documentElement.classList) {
      document.documentElement.classList.add('theme-transitioning')
      setTimeout(() => {
        document.documentElement.classList.remove('theme-transitioning')
      }, 300)
    }
    if (typeof applyFn === 'function') {
      applyFn(nextDarkMode)
    }
    return
  }

  let x = window.innerWidth / 2
  let y = window.innerHeight / 2

  if (event && event.currentTarget && typeof event.currentTarget.getBoundingClientRect === 'function') {
    const rect = event.currentTarget.getBoundingClientRect()
    x = rect.left + rect.width / 2
    y = rect.top + rect.height / 2
  } else if (event && typeof event.clientX === 'number' && typeof event.clientY === 'number') {
    x = event.clientX
    y = event.clientY
  }

  const endRadius = Math.hypot(
    Math.max(x, window.innerWidth - x),
    Math.max(y, window.innerHeight - y)
  )

  try {
    const transition = document.startViewTransition(async () => {
      if (typeof applyFn === 'function') {
        await applyFn(nextDarkMode)
      }
    })
    await transition.ready
    if (document.documentElement && typeof document.documentElement.animate === 'function') {
      document.documentElement.animate(
        {
          clipPath: [
            `circle(0px at ${x}px ${y}px)`,
            `circle(${endRadius}px at ${x}px ${y}px)`
          ]
        },
        {
          duration: 450,
          easing: 'cubic-bezier(0.4, 0, 0.2, 1)',
          pseudoElement: '::view-transition-new(root)'
        }
      )
    }
  } catch (e) {
    // Fallback if view transition is aborted or unsupported at runtime
    if (typeof applyFn === 'function') {
      applyFn(nextDarkMode)
    }
  }
}

export function initSystemThemeListener (store) {
  if (systemThemeListenerAttached || typeof window === 'undefined' || !window.matchMedia) {
    return
  }
  const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)')
  const handleChange = (e) => {
    if (getStoredDarkMode() === null && store && typeof store.dispatch === 'function') {
      store.dispatch('SyncDarkMode', Boolean(e.matches))
    }
  }
  if (typeof mediaQuery.addEventListener === 'function') {
    mediaQuery.addEventListener('change', handleChange)
  } else if (typeof mediaQuery.addListener === 'function') {
    mediaQuery.addListener(handleChange)
  }
  systemThemeListenerAttached = true
}

export function resetSystemThemeListenerForTests () {
  systemThemeListenerAttached = false
}
