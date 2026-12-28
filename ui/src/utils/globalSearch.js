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

import { QUICK_ACTIONS, RESOURCE_PROVIDERS } from '@/config/globalSearch'

export function isEditableTarget (target) {
  if (!target || typeof target !== 'object') {
    return false
  }
  const tagName = (target.tagName || '').toUpperCase()
  if (['INPUT', 'TEXTAREA', 'SELECT', 'CANVAS'].includes(tagName)) {
    return true
  }
  if (target.isContentEditable) {
    return true
  }
  if (typeof target.getAttribute === 'function' && target.getAttribute('contenteditable') === 'true') {
    return true
  }
  if (typeof target.closest === 'function' && target.closest('[contenteditable="true"]')) {
    return true
  }
  return false
}

export function scoreMatch (query, primaryText, secondaryText = '', aliases = []) {
  const normalized = (query || '').trim().toLowerCase()
  if (!normalized) {
    return 1
  }
  const tokens = normalized.split(/\s+/).filter(Boolean)
  const primary = (primaryText || '').toLowerCase()
  const secondary = (secondaryText || '').toLowerCase()
  const normalizedAliases = Array.isArray(aliases)
    ? aliases.map(alias => (alias || '').toLowerCase()).filter(Boolean)
    : []
  const combined = [primary, secondary, ...normalizedAliases].join(' ').trim()

  for (const token of tokens) {
    if (!combined.includes(token)) {
      return 0
    }
  }

  if (primary === normalized) {
    return 100
  }
  if (normalizedAliases.some(alias => alias === normalized)) {
    return 95
  }
  if (primary.startsWith(normalized)) {
    return 80
  }
  if (normalizedAliases.some(alias => alias.startsWith(normalized))) {
    return 75
  }
  if (primary.includes(normalized)) {
    return 60
  }
  if (normalizedAliases.some(alias => alias.includes(normalized))) {
    return 50
  }
  if (tokens.every(token => primary.includes(token))) {
    return 40
  }
  return 20
}

export function matchesSearchQuery (query, primaryText, secondaryText = '', aliases = []) {
  return scoreMatch(query, primaryText, secondaryText, aliases) > 0
}

export function flattenAccessiblePages (routes, translate = key => key) {
  const root = Array.isArray(routes)
    ? routes.find(route => route && route.path === '/')
    : null
  const topLevel = root && Array.isArray(root.children) ? root.children : []
  const pages = []
  const seenPaths = new Set()

  const addPage = (route, parentTitle = '', parentIcon = '') => {
    if (!route || route.hidden || !route.path) {
      return
    }
    if (route.path.includes(':') || route.path.startsWith('/action/') || route.path.startsWith('/exception')) {
      return
    }
    if (seenPaths.has(route.path)) {
      return
    }
    const meta = route.meta || {}
    if (!meta.title) {
      return
    }
    const title = translate(meta.title)
    const icon = meta.icon || parentIcon || 'file-text-outlined'
    const breadcrumb = parentTitle ? `${parentTitle} › ${title}` : title

    seenPaths.add(route.path)
    pages.push({
      id: `page:${route.path}`,
      path: route.path,
      title,
      sectionTitle: parentTitle,
      breadcrumb,
      icon,
      keywords: [route.name || '', route.path.replace(/\//g, ' ')].filter(Boolean).join(' ')
    })
  }

  for (const route of topLevel) {
    if (!route || route.hidden) {
      continue
    }
    const meta = route.meta || {}
    if (route.path && (route.path.startsWith('/exception') || route.path.startsWith('/action/'))) {
      continue
    }

    const sectionTitle = meta.title ? translate(meta.title) : ''
    const validChildren = Array.isArray(route.children)
      ? route.children.filter(child => (
        child &&
        !child.hidden &&
        child.path &&
        !child.path.includes(':') &&
        !child.path.startsWith('/action/')
      ))
      : []

    if (meta.section && validChildren.length > 0) {
      for (const child of validChildren) {
        addPage(child, sectionTitle, meta.icon)
      }
    } else {
      addPage(route, '', meta.icon)
    }
  }

  return pages
}

export function getAccessibleResourceProviders (apis = {}, roleType = '') {
  const isAdmin = ['Admin', 'DomainAdmin'].includes(roleType)
  return RESOURCE_PROVIDERS.filter(provider => {
    if (!(provider.api in apis)) {
      return false
    }
    if (provider.adminOnly && !isAdmin) {
      return false
    }
    return true
  })
}

export function getAccessibleQuickActions (apis = {}) {
  return QUICK_ACTIONS.filter(action => action.api in apis)
}
