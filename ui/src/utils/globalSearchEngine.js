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
  EXCLUDED_ROUTE_NAMES,
  EXTRA_VIRTUAL_PROVIDERS,
  IP_SENSITIVE_PROVIDERS,
  NOUN_SYNONYMS,
  PROVIDER_OVERRIDES,
  SCOPE_ALIASES,
  STATE_KEYWORDS,
  TAG_ROUTE_MAP,
  VERB_SYNONYMS
} from '@/config/globalSearch'

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const IPV4_REGEX = /^\d{1,3}(?:\.\d{1,3}){1,3}(?:\/\d{1,2})?$/
const IPV6_REGEX = /^(?:[0-9a-f]{0,4}:){2,7}[0-9a-f]{0,4}(?:\/\d{1,3})?$/i
const URL_PREFIX_REGEX = /^https?:\/\//i
const DOMAIN_LIKE_REGEX = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9-]{2,}(?::\d+)?(?:\/.*)?$/i
const TAG_KV_REGEX = /^([a-z0-9_.-]+)=([^=]+)$/i

const WORD_TO_VERB_GROUP = new Map()
for (const [group, words] of Object.entries(VERB_SYNONYMS)) {
  for (const word of words) {
    WORD_TO_VERB_GROUP.set(word.toLowerCase(), group)
  }
}

function normalizeText (value) {
  return String(value || '').trim().toLowerCase()
}

export function buildAcronym (text) {
  const words = String(text || '')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .split(/[^a-zA-Z0-9]+/)
    .filter(Boolean)
  if (words.length < 2) {
    return ''
  }
  return words.map(w => w[0].toLowerCase()).join('')
}

export function damerauLevenshtein (a, b, maxDistance = 2) {
  const s = a || ''
  const t = b || ''
  const m = s.length
  const n = t.length
  if (Math.abs(m - n) > maxDistance) {
    return maxDistance + 1
  }
  if (m === 0) return n
  if (n === 0) return m

  const dp = []
  for (let i = 0; i <= m; i++) {
    dp[i] = new Array(n + 1).fill(0)
    dp[i][0] = i
  }
  for (let j = 0; j <= n; j++) {
    dp[0][j] = j
  }

  for (let i = 1; i <= m; i++) {
    let rowMin = maxDistance + 1
    for (let j = 1; j <= n; j++) {
      const cost = s[i - 1] === t[j - 1] ? 0 : 1
      let val = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      )
      if (i > 1 && j > 1 && s[i - 1] === t[j - 2] && s[i - 2] === t[j - 1]) {
        val = Math.min(val, dp[i - 2][j - 2] + 1)
      }
      dp[i][j] = val
      if (val < rowMin) rowMin = val
    }
    if (rowMin > maxDistance) {
      return maxDistance + 1
    }
  }
  return dp[m][n]
}

export function findHighlightRanges (text, query) {
  const source = String(text || '')
  const rawQuery = normalizeText(query)
  if (!source || !rawQuery) {
    return []
  }
  const lower = source.toLowerCase()
  const tokens = [...new Set(rawQuery.split(/\s+/).filter(t => t.length >= 1))]
    .sort((a, b) => b.length - a.length)
  const ranges = []

  for (const token of tokens) {
    let start = 0
    while (start < lower.length) {
      const idx = lower.indexOf(token, start)
      if (idx === -1) break
      ranges.push([idx, idx + token.length])
      start = idx + token.length
    }
  }

  if (ranges.length === 0) {
    return []
  }

  ranges.sort((a, b) => a[0] - b[0] || b[1] - a[1])
  const merged = [ranges[0]]
  for (let i = 1; i < ranges.length; i++) {
    const prev = merged[merged.length - 1]
    const curr = ranges[i]
    if (curr[0] <= prev[1]) {
      prev[1] = Math.max(prev[1], curr[1])
    } else {
      merged.push(curr)
    }
  }
  return merged
}

export function buildHighlightSegments (text, query) {
  const source = String(text || '')
  const ranges = findHighlightRanges(source, query)
  if (ranges.length === 0) {
    return [{ text: source, match: false }]
  }
  const segments = []
  let cursor = 0
  for (const [start, end] of ranges) {
    if (start > cursor) {
      segments.push({ text: source.slice(cursor, start), match: false })
    }
    segments.push({ text: source.slice(start, end), match: true })
    cursor = end
  }
  if (cursor < source.length) {
    segments.push({ text: source.slice(cursor), match: false })
  }
  return segments
}

export function parseSearchQuery (rawInput, explicitScope = null) {
  const raw = String(rawInput || '').trim()
  let scope = explicitScope || null
  let remaining = raw
  let scopeLabel = explicitScope || ''

  if (!scope && remaining.startsWith('>')) {
    scope = '__actions__'
    scopeLabel = 'actions'
    remaining = remaining.slice(1).trim()
  } else if (!scope && remaining.startsWith('#')) {
    scope = '__tag__'
    scopeLabel = 'tag'
    const tagValue = remaining.slice(1).trim()
    return {
      raw,
      text: tagValue,
      keyword: tagValue,
      scope,
      scopeLabel,
      intent: 'tag',
      uuid: null,
      ip: null,
      domain: null,
      stateFilter: null,
      tagFilter: { key: '', value: tagValue }
    }
  } else if (!scope && !URL_PREFIX_REGEX.test(remaining)) {
    const colonMatch = remaining.match(/^([a-z]+):\s*(.*)$/i)
    if (colonMatch) {
      const alias = colonMatch[1].toLowerCase()
      if (SCOPE_ALIASES[alias]) {
        scope = SCOPE_ALIASES[alias]
        scopeLabel = alias
        remaining = colonMatch[2].trim()
      } else if (colonMatch[2].trim()) {
        // Treat unknown key:value (e.g. env:prod) as a resource tag search
        const key = colonMatch[1]
        const value = colonMatch[2].trim()
        return {
          raw,
          text: `${key}=${value}`,
          keyword: value,
          scope: '__tag__',
          scopeLabel: 'tag',
          intent: 'tag',
          uuid: null,
          ip: null,
          domain: null,
          stateFilter: null,
          tagFilter: { key, value }
        }
      }
    }
  }

  let tagFilter = null
  if (scope === '__tag__') {
    const kv = remaining.match(TAG_KV_REGEX) || remaining.match(/^([a-z0-9_.-]+):\s*(.+)$/i)
    if (kv) {
      tagFilter = { key: kv[1].trim(), value: kv[2].trim() }
    } else if (remaining) {
      tagFilter = { key: '', value: remaining }
    }
    return {
      raw,
      text: remaining,
      keyword: tagFilter?.value || remaining,
      scope,
      scopeLabel: scopeLabel || 'tag',
      intent: 'tag',
      uuid: null,
      ip: null,
      domain: null,
      stateFilter: null,
      tagFilter
    }
  }

  const kvMatch = !scope && remaining.match(TAG_KV_REGEX)
  if (kvMatch) {
    tagFilter = { key: kvMatch[1].trim(), value: kvMatch[2].trim() }
    return {
      raw,
      text: remaining,
      keyword: kvMatch[2].trim(),
      scope: '__tag__',
      scopeLabel: 'tag',
      intent: 'tag',
      uuid: null,
      ip: null,
      domain: null,
      stateFilter: null,
      tagFilter
    }
  }

  let uuid = null
  let ip = null
  let domain = null
  let intent = 'text'

  if (UUID_REGEX.test(remaining)) {
    uuid = remaining.toLowerCase()
    intent = 'uuid'
  } else if (IPV4_REGEX.test(remaining) || (remaining.includes(':') && IPV6_REGEX.test(remaining))) {
    ip = remaining
    intent = 'ip'
  } else if (URL_PREFIX_REGEX.test(remaining) || DOMAIN_LIKE_REGEX.test(remaining)) {
    const stripped = remaining
      .replace(URL_PREFIX_REGEX, '')
      .split('/')[0]
      .split('?')[0]
      .split('#')[0]
      .split(':')[0]
      .toLowerCase()
    if (stripped && stripped.includes('.')) {
      domain = stripped
      intent = 'domain'
      remaining = stripped
    }
  }

  let stateFilter = null
  let keyword = remaining
  if (intent === 'text') {
    const parts = remaining.split(/\s+/).filter(Boolean)
    if (parts.length >= 2) {
      const stateIdx = parts.findIndex(part => STATE_KEYWORDS.has(part.toLowerCase()))
      if (stateIdx !== -1) {
        const rest = parts.filter((_, idx) => idx !== stateIdx).join(' ')
        if (rest) {
          stateFilter = parts[stateIdx].toLowerCase()
          keyword = rest
        }
      }
    }
  }

  return {
    raw,
    text: remaining,
    keyword,
    scope,
    scopeLabel,
    intent,
    uuid,
    ip,
    domain,
    stateFilter,
    tagFilter
  }
}

export function getMergedNounSynonyms (extraSynonyms = {}) {
  const merged = {}
  for (const [key, list] of Object.entries(NOUN_SYNONYMS)) {
    merged[key] = [...list]
  }
  if (extraSynonyms && typeof extraSynonyms === 'object') {
    for (const [key, list] of Object.entries(extraSynonyms)) {
      if (!Array.isArray(list)) continue
      merged[key] = [...new Set([...(merged[key] || []), ...list.map(v => String(v).toLowerCase())])]
    }
  }
  return merged
}

export function detectVerbGroups (text) {
  const normalized = normalizeText(text)
    .replace(/([a-z])([A-Z])/g, '$1 $2')
  const groups = new Set()
  for (const [group, words] of Object.entries(VERB_SYNONYMS)) {
    if (words.some(w => normalized.includes(w.toLowerCase()))) {
      groups.add(group)
    }
  }
  return [...groups]
}

export function expandActionAliases (actionApi, label, parentKey, nounSynonyms = NOUN_SYNONYMS) {
  const splitApi = String(actionApi || '').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase()
  const verbGroups = detectVerbGroups(`${splitApi} ${label || ''}`)
  const nouns = new Set(nounSynonyms[parentKey] || [])
  if (parentKey) nouns.add(parentKey.toLowerCase())

  const aliases = new Set()
  const nounList = [...nouns].slice(0, 8)
  for (const vGroup of verbGroups) {
    const verbs = (VERB_SYNONYMS[vGroup] || []).slice(0, 8)
    for (const verb of verbs) {
      for (const noun of nounList) {
        aliases.add(`${verb} ${noun}`)
      }
    }
  }
  return {
    verbGroups,
    nouns: [...nouns],
    aliases: [...aliases]
  }
}

export function smartScoreMatch (query, primaryText, secondaryText = '', aliases = [], options = {}) {
  const normalized = normalizeText(query)
  if (!normalized) {
    return { score: 1, matchReason: '' }
  }
  const tokens = normalized.split(/\s+/).filter(Boolean)
  const primary = normalizeText(primaryText)
  const secondary = normalizeText(secondaryText)
  const normalizedAliases = Array.isArray(aliases)
    ? aliases.map(alias => normalizeText(alias)).filter(Boolean)
    : []
  const combined = [primary, secondary, ...normalizedAliases].join(' ').trim()
  const acronym = options.acronym || buildAcronym(primaryText)

  // Fast exact / prefix / substring / multi-token checks
  const allTokensSubstring = tokens.every(token => combined.includes(token))
  if (allTokensSubstring) {
    if (primary === normalized) return { score: 100, matchReason: '' }
    if (normalizedAliases.some(a => a === normalized)) return { score: 95, matchReason: 'alias' }
    if (primary.startsWith(normalized)) return { score: 82, matchReason: '' }
    if (normalizedAliases.some(a => a.startsWith(normalized))) return { score: 76, matchReason: 'alias' }
    if (primary.includes(normalized)) return { score: 62, matchReason: '' }
    if (normalizedAliases.some(a => a.includes(normalized))) return { score: 52, matchReason: 'alias' }
    if (tokens.every(t => primary.includes(t))) return { score: 44, matchReason: '' }
    if (options.verbGroups && options.verbGroups.length > 0 && tokens.some(t => WORD_TO_VERB_GROUP.has(t))) {
      return { score: 48, matchReason: 'alias' }
    }
    return { score: 26, matchReason: '' }
  }

  // Acronym match (e.g., "sg" -> "Security Groups", "vr" -> "Virtual Routers")
  if (tokens.length === 1 && acronym && acronym === normalized) {
    return { score: 78, matchReason: 'acronym' }
  }
  if (tokens.length === 1 && acronym && normalized.length >= 2 && acronym.startsWith(normalized)) {
    return { score: 56, matchReason: 'acronym' }
  }

  // Dynamic Thai/English verb + noun match (for auto-discovered actions)
  if (options.verbGroups && options.verbGroups.length > 0 && options.nouns && options.nouns.length > 0) {
    const hasVerb = tokens.some(t => options.verbGroups.includes(WORD_TO_VERB_GROUP.get(t)))
    const hasNoun = tokens.some(t => options.nouns.some(n => n === t || (t.length >= 2 && n.includes(t))))
    const allMatched = tokens.every(t =>
      options.verbGroups.includes(WORD_TO_VERB_GROUP.get(t)) ||
      options.nouns.some(n => n === t || (t.length >= 2 && n.includes(t))) ||
      combined.includes(t)
    )
    if (hasVerb && hasNoun && allMatched) {
      return { score: 86, matchReason: 'alias' }
    }
    // Single Thai/English phrase without spaces (e.g. "สร้างvm")
    const verbHit = options.verbGroups.some(g =>
      (VERB_SYNONYMS[g] || []).some(v => normalized.includes(v.toLowerCase()))
    )
    const nounHit = options.nouns.some(n => n.length >= 2 && normalized.includes(n.toLowerCase()))
    if (verbHit && nounHit) {
      return { score: 84, matchReason: 'alias' }
    }
  }

  // Fuzzy match (bounded Damerau-Levenshtein) for typo tolerance
  const words = combined
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .split(/[\s\-_/›·,.:]+/)
    .filter(w => w.length >= 3)

  let matchedCount = 0
  let totalPenalty = 0
  let usedFuzzy = false

  for (const token of tokens) {
    if (combined.includes(token)) {
      matchedCount++
      continue
    }
    if (token.length === acronym.length && token === acronym) {
      matchedCount++
      usedFuzzy = true
      continue
    }
    if (token.length < 3) {
      return { score: 0, matchReason: '' }
    }
    const maxDist = token.length <= 5 ? 1 : 2
    let bestDist = maxDist + 1
    for (const word of words) {
      const dist = damerauLevenshtein(token, word, maxDist)
      if (dist < bestDist) {
        bestDist = dist
        if (bestDist === 1) break
      }
    }
    if (bestDist <= maxDist) {
      matchedCount++
      totalPenalty += bestDist * 8
      usedFuzzy = true
    } else {
      return { score: 0, matchReason: '' }
    }
  }

  if (matchedCount === tokens.length && usedFuzzy) {
    return { score: Math.max(12, 38 - totalPenalty), matchReason: 'fuzzy' }
  }

  return { score: 0, matchReason: '' }
}

export function extractListResponse (json) {
  if (!json || typeof json !== 'object') {
    return { items: [], count: 0, responseKey: '', itemsKey: '' }
  }
  const responseKey = Object.keys(json).find(k => k.toLowerCase().includes('response')) || ''
  const response = responseKey ? json[responseKey] : json
  if (!response || typeof response !== 'object') {
    return { items: [], count: 0, responseKey, itemsKey: '' }
  }
  const count = typeof response.count === 'number' ? response.count : undefined
  const itemsKey = Object.keys(response).find(k => k !== 'count' && Array.isArray(response[k])) || ''
  const items = itemsKey ? response[itemsKey] : []
  return {
    items,
    count: count !== undefined ? count : items.length,
    responseKey,
    itemsKey
  }
}

export function hasApiParam (apis, apiName, paramName) {
  const schema = apis && apis[apiName]
  if (!schema || !Array.isArray(schema.params)) {
    return null
  }
  const target = paramName.toLowerCase()
  return schema.params.some(p => p && String(p.name || '').toLowerCase() === target)
}

export function resolveListApi (apis, routeMeta = {}) {
  const perms = Array.isArray(routeMeta.permission) ? routeMeta.permission : []
  if (perms.length === 0) {
    return ''
  }
  let apiName = perms[0]
  if (apiName && apiName.endsWith('Metrics')) {
    const baseApi = apiName.replace(/Metrics$/, '')
    if (apis && baseApi in apis) {
      apiName = baseApi
    }
  }
  if (!apiName || !(apiName in (apis || {}))) {
    return ''
  }
  if (!/^list/i.test(apiName)) {
    return ''
  }
  return apiName
}

function defaultGetTitle (item) {
  return item.displayname || item.name || item.username || item.domain || item.fqdn || item.ipaddress || item.hostname || item.title || item.id || ''
}

function defaultGetSubtitle (item) {
  return [
    item.displaytext && item.displaytext !== item.name ? item.displaytext : '',
    item.zonename,
    item.ipaddress && item.name ? item.ipaddress : '',
    item.account,
    item.path
  ].filter(Boolean).slice(0, 2).join(' · ')
}

function defaultGetState (item) {
  return item.state || item.allocationstate || ''
}

export function defaultGetPreviewFields (item) {
  const candidates = [
    { key: 'id', label: 'UUID', value: item.id, copyable: true, mono: true },
    { key: 'ipaddress', label: 'IP Address', value: item.ipaddress, copyable: true },
    { key: 'cidr', label: 'CIDR', value: item.cidr, copyable: true, mono: true },
    { key: 'zonename', label: 'Zone', value: item.zonename },
    { key: 'account', label: 'Account', value: item.account },
    { key: 'domain', label: 'Domain', value: item.domain || item.path },
    { key: 'ostypename', label: 'OS Type', value: item.ostypename },
    { key: 'hypervisor', label: 'Hypervisor', value: item.hypervisor },
    { key: 'description', label: 'Description', value: item.description || item.displaytext }
  ]
  return candidates.filter(f => f.value !== undefined && f.value !== null && String(f.value).trim() !== '')
}

export function buildDynamicRegistry ({
  routes = [],
  apis = {},
  roleType = '',
  translate = key => key,
  runtimeConfig = {},
  frecencyMap = {}
}) {
  const isAdmin = ['Admin', 'DomainAdmin'].includes(roleType)
  const gsConfig = (runtimeConfig && runtimeConfig.globalSearch) || {}
  const disabledSet = new Set(Array.isArray(gsConfig.disabledProviders) ? gsConfig.disabledProviders : [])
  const nounSynonyms = getMergedNounSynonyms(gsConfig.synonyms)

  const root = Array.isArray(routes)
    ? routes.find(route => route && route.path === '/')
    : null
  const topLevel = root && Array.isArray(root.children) ? root.children : []

  const pages = []
  const resourceProviders = []
  const quickActions = []
  const seenPagePaths = new Set()
  const seenProviderKeys = new Set()
  const seenActionKeys = new Set()

  const registerActionsFromRoute = (route, parentKey, parentTitle, parentIcon) => {
    const actions = route?.meta?.actions
    if (!Array.isArray(actions) || !route.path) {
      return
    }
    for (const action of actions) {
      if (!action || !action.listView || !action.api || !(action.api in apis)) {
        continue
      }
      if (action.show === false) {
        continue
      }
      const actionLabelKey = action.label || action.api
      const dedupeKey = `${action.api}:${actionLabelKey}`
      if (seenActionKeys.has(dedupeKey)) {
        continue
      }
      seenActionKeys.add(dedupeKey)

      const title = translate(actionLabelKey)
      const usesDedicatedRoute = Boolean(action.component && !action.popup)
      const targetRoute = usesDedicatedRoute
        ? { path: `/action/${action.api}` }
        : { path: route.path, query: { action: action.api } }

      const expansion = expandActionAliases(action.api, `${title} ${parentTitle}`, parentKey, nounSynonyms)
      const keywords = [
        action.api.replace(/([a-z])([A-Z])/g, '$1 $2'),
        parentKey,
        parentTitle,
        ...expansion.nouns
      ].filter(Boolean).join(' ')

      quickActions.push({
        id: `action:${dedupeKey}`,
        key: action.api,
        api: action.api,
        type: 'action',
        parentKey,
        title,
        subtitle: parentTitle || '',
        icon: action.icon || parentIcon || 'thunderbolt-outlined',
        route: targetRoute,
        aliases: expansion.aliases,
        verbGroups: expansion.verbGroups,
        nouns: expansion.nouns,
        acronym: buildAcronym(title),
        keywords
      })
    }
  }

  const registerRouteNode = (route, parentTitle = '', parentIcon = '') => {
    if (!route || !route.path || route.path.includes(':') || route.path.startsWith('/action/') || route.path.startsWith('/exception')) {
      return
    }
    const meta = route.meta || {}
    const routeKey = meta.name || route.name || route.path.replace(/^\//, '')
    const title = meta.title ? translate(meta.title) : ''
    const icon = meta.icon || parentIcon || 'file-text-outlined'

    // Even hidden routes like /accountuser can be searchable resource providers for admins
    if (!route.hidden && meta.title && !seenPagePaths.has(route.path)) {
      seenPagePaths.add(route.path)
      const nounWords = nounSynonyms[routeKey] || []
      pages.push({
        id: `page:${route.path}`,
        key: routeKey,
        path: route.path,
        title,
        sectionTitle: parentTitle,
        breadcrumb: parentTitle ? `${parentTitle} › ${title}` : title,
        icon,
        acronym: buildAcronym(title),
        keywords: [route.name || '', routeKey, route.path.replace(/\//g, ' '), ...nounWords].filter(Boolean).join(' ')
      })
    }

    if (!route.hidden) {
      registerActionsFromRoute(route, routeKey, title || parentTitle, icon)
    }

    if (seenProviderKeys.has(routeKey) || disabledSet.has(routeKey) || EXCLUDED_ROUTE_NAMES.has(routeKey)) {
      return
    }

    const override = PROVIDER_OVERRIDES[routeKey] || null
    if (override?.adminOnly && !isAdmin) {
      return
    }

    const apiName = override?.api || resolveListApi(apis, meta)
    if (!apiName || !(apiName in apis)) {
      return
    }

    const supportsKeyword = override?.clientFilter ? true : (hasApiParam(apis, apiName, 'keyword') !== false)
    const supportsId = override?.supportsId !== undefined
      ? override.supportsId
      : (hasApiParam(apis, apiName, 'id') !== false)
    const supportsListAll = hasApiParam(apis, apiName, 'listall')

    if (!supportsKeyword && !supportsId) {
      return
    }

    const baseParams = {}
    if (supportsListAll !== false && !override?.params?.ignoreproject && override?.params?.listall !== false) {
      baseParams.listall = true
    }
    const mergedParams = {
      ...baseParams,
      ...(override?.params || {}),
      ...(isAdmin && override?.adminParams ? override.adminParams : {})
    }

    const frecencyBoost = Number(frecencyMap[`provider:${routeKey}`] || 0)
    const baseTier = override?.tier || 3
    const priority = (override?.priority || 40) + Math.min(20, frecencyBoost * 2)

    seenProviderKeys.add(routeKey)
    resourceProviders.push({
      key: routeKey,
      api: apiName,
      label: meta.title || override?.label || routeKey,
      icon,
      listPath: route.path,
      tier: baseTier,
      priority,
      supportsKeyword,
      supportsId,
      supportsListAll: supportsListAll !== false,
      ipSensitive: IP_SENSITIVE_PROVIDERS.has(routeKey),
      adminOnly: Boolean(override?.adminOnly),
      params: mergedParams,
      getTitle: override?.getTitle || defaultGetTitle,
      getSubtitle: override?.getSubtitle || defaultGetSubtitle,
      getState: override?.getState || defaultGetState,
      getItemRoute: override?.getItemRoute || (item => ({ path: `${route.path}/${item.id}` })),
      getViewAllRoute: override?.getViewAllRoute || (keyword => ({ path: route.path, query: { keyword } })),
      getPreviewFields: override?.getPreviewFields || defaultGetPreviewFields,
      synonyms: nounSynonyms[routeKey] || []
    })
  }

  for (const route of topLevel) {
    if (!route || route.path?.startsWith('/exception') || route.path?.startsWith('/action/')) {
      continue
    }
    const meta = route.meta || {}
    const sectionTitle = meta.title ? translate(meta.title) : ''
    const validChildren = Array.isArray(route.children)
      ? route.children.filter(child => child && child.path && !child.path.includes(':') && !child.path.startsWith('/action/'))
      : []

    if (meta.section && validChildren.length > 0) {
      for (const child of validChildren) {
        registerRouteNode(child, sectionTitle, meta.icon)
      }
    } else {
      registerRouteNode(route, '', meta.icon)
    }
  }

  // Register virtual/cross-cutting providers (e.g. NaCl Instance Reverse Proxies)
  for (const extra of EXTRA_VIRTUAL_PROVIDERS) {
    if (seenProviderKeys.has(extra.key) || disabledSet.has(extra.key)) {
      continue
    }
    if (extra.adminOnly && !isAdmin) {
      continue
    }
    if (!(extra.api in apis)) {
      continue
    }
    seenProviderKeys.add(extra.key)
    resourceProviders.push({
      ...extra,
      supportsKeyword: true,
      supportsId: Boolean(extra.supportsId),
      synonyms: nounSynonyms[extra.key] || []
    })
  }

  // Extra optional pages from runtime config.json
  if (Array.isArray(gsConfig.extraPages)) {
    for (const extra of gsConfig.extraPages) {
      if (!extra || !extra.path || !extra.title || seenPagePaths.has(extra.path)) {
        continue
      }
      seenPagePaths.add(extra.path)
      pages.push({
        id: `page:${extra.path}`,
        key: extra.key || extra.path,
        path: extra.path,
        title: extra.title,
        sectionTitle: extra.section || '',
        breadcrumb: extra.section ? `${extra.section} › ${extra.title}` : extra.title,
        icon: extra.icon || 'link-outlined',
        acronym: buildAcronym(extra.title),
        keywords: extra.keywords || ''
      })
    }
  }

  resourceProviders.sort((a, b) => a.tier - b.tier || b.priority - a.priority)

  return {
    pages,
    resourceProviders,
    quickActions,
    nounSynonyms,
    tagRouteMap: TAG_ROUTE_MAP
  }
}

export function resolveTagItemRoute (tag) {
  const path = TAG_ROUTE_MAP[tag?.resourcetype]
  if (!path || !tag?.resourceid) {
    return null
  }
  return { path: `${path}/${tag.resourceid}` }
}
