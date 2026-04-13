import { extractFromUrl, extractFromDom, buildCacheKey, buildPartialKey } from './context-extractor'
import { isCacheableFromUrl, hasBlockedContent } from './page-detector'
import { capturePageHtml } from './html-capture'
import { injectCachedHtml, forceReload } from './html-injector'
import { showBadge, updateBadge } from './badge'
import { isListPage, extractRecordLinks } from './list-detector'
import { sendToBackground } from '@/shared/messaging'
import { DEFAULT_TTL_BACKSTOP_MS } from '@/shared/constants'
import type { CacheEntry, MessageResponse } from '@/shared/types'

const navigationStart = performance.now()

// Phase A: runs at document_start — extract what we can from the URL
const url = new URL(window.location.href)
const urlContext = extractFromUrl(url)

const isCacheable = isCacheableFromUrl({
  hostname: url.hostname,
  recordType: urlContext.recordType || '',
  internalId: urlContext.internalId || '',
  mode: urlContext.mode,
})

if (isCacheable) {
  const partialKey = buildPartialKey(
    urlContext.accountId || '',
    urlContext.recordType || '',
    urlContext.internalId || '',
  )

  handleCacheLookup(partialKey).catch((err) =>
    console.error('[SuiteBoost] Cache lookup error:', err),
  )
} else if (isListPage(url)) {
  // List page — batch validate cached records in the background
  waitForLoad().then(() => handleListPrefetch()).catch((err) =>
    console.error('[SuiteBoost] List prefetch error:', err),
  )
}

async function handleCacheLookup(partialKey: string): Promise<void> {
  const response = await sendToBackground({ type: 'CACHE_LOOKUP', partialKey })

  if (response.type === 'CACHE_LOOKUP_RESULT' && response.entry) {
    await handleCacheHit(response.entry, partialKey)
  } else {
    console.log('[SuiteBoost] Cache miss for', partialKey)
    await waitForLoad()
    await handleCapture()
  }
}

async function handleCacheHit(entry: CacheEntry, _partialKey: string): Promise<void> {
  console.log('[SuiteBoost] Cache hit for', entry.key)

  // Wait for enough DOM to verify and inject
  await waitForDomReady()

  // Verify full key matches (same user + role)
  const { userId, roleId } = extractFromDom(document)
  if (!userId || !roleId) {
    console.warn('[SuiteBoost] Could not extract userId/roleId, falling through to normal load')
    await waitForLoad()
    await handleCapture()
    return
  }

  const fullKey = buildCacheKey({
    accountId: urlContext.accountId || '',
    userId,
    roleId,
    recordType: urlContext.recordType || '',
    internalId: urlContext.internalId || '',
  })

  if (entry.key !== fullKey) {
    console.log('[SuiteBoost] Full key mismatch — different user/role')
    await waitForLoad()
    await handleCapture()
    return
  }

  // Check blocked content on the live page
  if (hasBlockedContent(document)) {
    console.log('[SuiteBoost] Blocked content detected, invalidating cache')
    await sendToBackground({ type: 'CACHE_DELETE', key: fullKey })
    return
  }

  // Check TTL backstop
  const age = Date.now() - entry.capturedAt
  if (age > (entry.ttlBackstop || DEFAULT_TTL_BACKSTOP_MS)) {
    console.log('[SuiteBoost] TTL backstop expired, forcing fresh load')
    await sendToBackground({ type: 'CACHE_DELETE', key: fullKey })
    forceReload()
    return
  }

  // Inject cached HTML
  const injected = injectCachedHtml(entry.html)
  if (!injected) {
    console.warn('[SuiteBoost] HTML injection failed, falling through')
    return
  }

  const loadTime = Math.round(performance.now() - navigationStart)
  console.log(`[SuiteBoost] Cached page served in ${loadTime}ms`)

  // Show verifying badge
  showBadge('verifying', 'Instant — verifying...', () => {
    sendToBackground({ type: 'CACHE_DELETE', key: fullKey }).then(() => forceReload())
  })

  // Fire version check (non-blocking relative to render)
  const versionResponse = await sendToBackground({
    type: 'VERSION_CHECK',
    accountId: urlContext.accountId || '',
    recordType: urlContext.recordType || '',
    internalId: urlContext.internalId || '',
    cachedVersionKey: entry.versionKey,
  })

  handleVersionCheckResult(versionResponse, fullKey)
}

function handleVersionCheckResult(response: MessageResponse, cacheKey: string): void {
  if (response.type === 'VERSION_CHECK_RESULT') {
    if (response.isStale) {
      console.log('[SuiteBoost] Version mismatch — refreshing')
      updateBadge('stale', 'Content changed — refreshing...')
      sendToBackground({ type: 'CACHE_DELETE', key: cacheKey }).then(() => {
        setTimeout(() => forceReload(), 500)
      })
    } else {
      const checkedSecondsAgo = 0 // just checked
      updateBadge('verified', `Instant — verified ${checkedSecondsAgo}s ago`)
    }
  } else if (response.type === 'ERROR') {
    console.warn('[SuiteBoost] Version check error:', response.message)
    updateBadge('warning', 'Instant — could not verify freshness')
  }
}

async function handleCapture(): Promise<void> {
  if (hasBlockedContent(document)) {
    console.log('[SuiteBoost] Blocked content detected, not caching')
    return
  }

  const { userId, roleId } = extractFromDom(document)
  if (!userId || !roleId) {
    console.warn('[SuiteBoost] Could not extract userId/roleId, not caching')
    return
  }

  const fullContext = {
    accountId: urlContext.accountId || '',
    userId,
    roleId,
    recordType: urlContext.recordType || '',
    internalId: urlContext.internalId || '',
  }

  const key = buildCacheKey(fullContext)
  const partialKey = buildPartialKey(fullContext.accountId, fullContext.recordType, fullContext.internalId)

  const capture = capturePageHtml(document)
  if (!capture) {
    console.warn('[SuiteBoost] Could not capture page HTML')
    return
  }

  const loadTime = Math.round(performance.now() - navigationStart)

  const entry: CacheEntry = {
    key,
    partialKey,
    html: capture.html,
    capturedAt: Date.now(),
    versionKey: '',
    versionCheckedAt: 0,
    ttlBackstop: DEFAULT_TTL_BACKSTOP_MS,
    byteSize: capture.byteSize,
    lastAccessedAt: Date.now(),
    url: window.location.href,
    recordType: fullContext.recordType,
    internalId: fullContext.internalId,
  }

  const response = await sendToBackground({ type: 'CACHE_PUT', entry })
  if (response.type === 'CACHE_PUT_RESULT' && response.success) {
    console.log(
      `[SuiteBoost] Page cached: ${key} (${Math.round(capture.byteSize / 1024)}KB, loaded in ${loadTime}ms)`,
    )
  }

  // Record uncached load time for metrics
  await sendToBackground({ type: 'RECORD_MISS', loadMs: loadTime })
}

function waitForDomReady(): Promise<void> {
  return new Promise((resolve) => {
    if (document.readyState !== 'loading') {
      resolve()
    } else {
      document.addEventListener('DOMContentLoaded', () => resolve(), { once: true })
    }
  })
}

function waitForLoad(): Promise<void> {
  return new Promise((resolve) => {
    if (document.readyState === 'complete') {
      resolve()
    } else {
      window.addEventListener('load', () => resolve(), { once: true })
    }
  })
}

async function handleListPrefetch(): Promise<void> {
  const records = extractRecordLinks(document)
  if (records.length === 0) return

  // Group by record type for batched queries
  const byType = new Map<string, string[]>()
  for (const r of records) {
    const ids = byType.get(r.recordType) || []
    ids.push(r.internalId)
    byType.set(r.recordType, ids)
  }

  const accountId = urlContext.accountId || ''

  for (const [recordType, ids] of byType) {
    try {
      const response = await sendToBackground({
        type: 'VERSION_CHECK_BATCH',
        accountId,
        recordType,
        ids,
      })
      if (response.type === 'VERSION_CHECK_BATCH_RESULT' && response.staleIds.length > 0) {
        console.log(`[SuiteBoost] Prefetch invalidated ${response.staleIds.length} stale ${recordType} entries`)
      }
    } catch (err) {
      console.warn('[SuiteBoost] List prefetch error for', recordType, err)
    }
  }

  console.log(`[SuiteBoost] List prefetch complete: ${records.length} records across ${byType.size} types`)
}
