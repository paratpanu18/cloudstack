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

import {
  MAX_PINNED_ITEMS,
  MAX_RECENT_RESOURCES,
  MAX_RECENT_SEARCHES
} from '@/config/globalSearch'

const STORAGE_PREFIX = 'cs.globalSearch.v2'

function getStorageKey (userId) {
  return `${STORAGE_PREFIX}:${userId || 'default'}`
}

function getStorage (storageOverride) {
  if (storageOverride) {
    return storageOverride
  }
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage
    }
  } catch (e) {
    return null
  }
  return null
}

function createEmptyMemory () {
  return {
    recentResources: [],
    recentSearches: [],
    frecency: {},
    pinned: []
  }
}

export function loadSearchMemory (userId, storageOverride) {
  const storage = getStorage(storageOverride)
  if (!storage) {
    return createEmptyMemory()
  }
  try {
    const raw = storage.getItem(getStorageKey(userId))
    if (!raw) {
      return createEmptyMemory()
    }
    const parsed = JSON.parse(raw)
    return {
      recentResources: Array.isArray(parsed.recentResources) ? parsed.recentResources : [],
      recentSearches: Array.isArray(parsed.recentSearches) ? parsed.recentSearches : [],
      frecency: parsed.frecency && typeof parsed.frecency === 'object' ? parsed.frecency : {},
      pinned: Array.isArray(parsed.pinned) ? parsed.pinned : []
    }
  } catch (e) {
    return createEmptyMemory()
  }
}

export function saveSearchMemory (userId, memory, storageOverride) {
  const storage = getStorage(storageOverride)
  if (!storage) {
    return
  }
  try {
    storage.setItem(getStorageKey(userId), JSON.stringify(memory))
  } catch (e) {
    // Ignore quota or privacy-mode storage errors
  }
}

export function recordRecentResource (userId, entry, now = Date.now(), storageOverride) {
  if (!entry || !entry.id || !entry.route) {
    return loadSearchMemory(userId, storageOverride)
  }
  const memory = loadSearchMemory(userId, storageOverride)
  const sanitized = {
    id: entry.id,
    type: entry.type || 'resource',
    providerKey: entry.providerKey || '',
    title: entry.title || entry.id,
    subtitle: entry.subtitle || '',
    state: entry.state || '',
    icon: entry.icon || 'file-text-outlined',
    route: entry.route,
    projectId: entry.projectId || '',
    visitedAt: now
  }
  memory.recentResources = [
    sanitized,
    ...memory.recentResources.filter(item => item.id !== sanitized.id)
  ].slice(0, MAX_RECENT_RESOURCES)

  if (sanitized.providerKey) {
    bumpFrecencyEntry(memory, `provider:${sanitized.providerKey}`, now)
  }
  saveSearchMemory(userId, memory, storageOverride)
  return memory
}

export function recordRecentSearch (userId, query, now = Date.now(), storageOverride) {
  const trimmed = String(query || '').trim()
  if (trimmed.length < 2) {
    return loadSearchMemory(userId, storageOverride)
  }
  const memory = loadSearchMemory(userId, storageOverride)
  memory.recentSearches = [
    { query: trimmed, at: now },
    ...memory.recentSearches.filter(item => item.query.toLowerCase() !== trimmed.toLowerCase())
  ].slice(0, MAX_RECENT_SEARCHES)
  saveSearchMemory(userId, memory, storageOverride)
  return memory
}

export function clearRecentSearches (userId, storageOverride) {
  const memory = loadSearchMemory(userId, storageOverride)
  memory.recentSearches = []
  saveSearchMemory(userId, memory, storageOverride)
  return memory
}

function bumpFrecencyEntry (memory, key, now) {
  const prev = memory.frecency[key] || { count: 0, lastAt: now }
  memory.frecency[key] = {
    count: prev.count + 1,
    lastAt: now
  }
}

export function recordFrecency (userId, key, now = Date.now(), storageOverride) {
  if (!key) {
    return loadSearchMemory(userId, storageOverride)
  }
  const memory = loadSearchMemory(userId, storageOverride)
  bumpFrecencyEntry(memory, key, now)
  saveSearchMemory(userId, memory, storageOverride)
  return memory
}

export function computeFrecencyScore (entry, now = Date.now()) {
  if (!entry || !entry.count) {
    return 0
  }
  const ageHours = Math.max(0, (now - (entry.lastAt || now)) / 3600000)
  let weight = 1
  if (ageHours < 4) weight = 4
  else if (ageHours < 24) weight = 3
  else if (ageHours < 168) weight = 2
  else if (ageHours < 720) weight = 1.2
  return Math.round(Math.min(10, Math.log2(entry.count + 1)) * weight * 10) / 10
}

export function getFrecencyMap (memory, now = Date.now()) {
  const map = {}
  const frecency = (memory && memory.frecency) || {}
  for (const [key, entry] of Object.entries(frecency)) {
    map[key] = computeFrecencyScore(entry, now)
  }
  return map
}

export function togglePinnedItem (userId, item, now = Date.now(), storageOverride) {
  if (!item || !item.id) {
    return loadSearchMemory(userId, storageOverride)
  }
  const memory = loadSearchMemory(userId, storageOverride)
  const exists = memory.pinned.some(p => p.id === item.id)
  if (exists) {
    memory.pinned = memory.pinned.filter(p => p.id !== item.id)
  } else {
    memory.pinned = [
      {
        id: item.id,
        type: item.type || 'resource',
        providerKey: item.providerKey || '',
        title: item.title || item.id,
        subtitle: item.subtitle || '',
        state: item.state || '',
        icon: item.icon || 'flag-outlined',
        route: item.route,
        pinnedAt: now
      },
      ...memory.pinned
    ].slice(0, MAX_PINNED_ITEMS)
  }
  saveSearchMemory(userId, memory, storageOverride)
  return memory
}

export function clearAllSearchMemory (userId, storageOverride) {
  const empty = createEmptyMemory()
  saveSearchMemory(userId, empty, storageOverride)
  return empty
}

export function formatRelativeTime (timestamp, now = Date.now()) {
  if (!timestamp) {
    return ''
  }
  const diffSec = Math.max(0, Math.floor((now - timestamp) / 1000))
  if (diffSec < 60) return 'just now'
  const diffMin = Math.floor(diffSec / 60)
  if (diffMin < 60) return `${diffMin}m ago`
  const diffHour = Math.floor(diffMin / 60)
  if (diffHour < 24) return `${diffHour}h ago`
  const diffDay = Math.floor(diffHour / 24)
  if (diffDay < 30) return `${diffDay}d ago`
  const diffMonth = Math.floor(diffDay / 30)
  return `${diffMonth}mo ago`
}
