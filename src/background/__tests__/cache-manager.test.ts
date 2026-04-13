import { describe, it, expect, beforeEach } from 'vitest'
import {
  getCacheEntry,
  getCacheEntryByPartialKey,
  putCacheEntry,
  deleteCacheEntry,
  clearCache,
  getTotalSize,
  getEntryCount,
  evictIfOver,
} from '../cache-manager'
import type { CacheEntry } from '@/shared/types'

function makeEntry(overrides: Partial<CacheEntry> = {}): CacheEntry {
  const id = overrides.internalId || String(Math.random())
  return {
    key: overrides.key || `acct:user:role:salesord:${id}`,
    partialKey: overrides.partialKey || `acct:salesord:${id}`,
    html: overrides.html || '<div>Test content</div>',
    capturedAt: overrides.capturedAt || Date.now(),
    versionKey: overrides.versionKey || 'abc123',
    versionCheckedAt: overrides.versionCheckedAt || Date.now(),
    ttlBackstop: overrides.ttlBackstop || 86400000,
    byteSize: overrides.byteSize || 1000,
    lastAccessedAt: overrides.lastAccessedAt || Date.now(),
    url: overrides.url || 'https://test.app.netsuite.com/test',
    recordType: overrides.recordType || 'salesord',
    internalId: overrides.internalId || id,
  }
}

beforeEach(async () => {
  await clearCache()
})

describe('putCacheEntry / getCacheEntry', () => {
  it('stores and retrieves an entry by key', async () => {
    const entry = makeEntry({ key: 'test:key:1', partialKey: 'test:1' })
    await putCacheEntry(entry)
    const retrieved = await getCacheEntry('test:key:1')
    expect(retrieved).not.toBeNull()
    expect(retrieved!.html).toBe(entry.html)
  })

  it('returns null for missing key', async () => {
    const result = await getCacheEntry('nonexistent')
    expect(result).toBeNull()
  })

  it('updates lastAccessedAt on get', async () => {
    const entry = makeEntry({ key: 'test:access', partialKey: 'test:access', lastAccessedAt: 1000 })
    await putCacheEntry(entry)
    const before = Date.now()
    const retrieved = await getCacheEntry('test:access')
    expect(retrieved!.lastAccessedAt).toBeGreaterThanOrEqual(before)
  })
})

describe('getCacheEntryByPartialKey', () => {
  it('retrieves by partial key', async () => {
    const entry = makeEntry({ key: 'acct:u1:r1:salesord:42', partialKey: 'acct:salesord:42' })
    await putCacheEntry(entry)
    const retrieved = await getCacheEntryByPartialKey('acct:salesord:42')
    expect(retrieved).not.toBeNull()
    expect(retrieved!.key).toBe('acct:u1:r1:salesord:42')
  })
})

describe('deleteCacheEntry', () => {
  it('removes an entry', async () => {
    const entry = makeEntry({ key: 'delete:me', partialKey: 'delete:me' })
    await putCacheEntry(entry)
    await deleteCacheEntry('delete:me')
    const result = await getCacheEntry('delete:me')
    expect(result).toBeNull()
  })
})

describe('clearCache', () => {
  it('removes all entries', async () => {
    await putCacheEntry(makeEntry({ key: 'a', partialKey: 'a' }))
    await putCacheEntry(makeEntry({ key: 'b', partialKey: 'b' }))
    await clearCache()
    expect(await getEntryCount()).toBe(0)
  })
})

describe('getTotalSize', () => {
  it('sums byte sizes of all entries', async () => {
    await putCacheEntry(makeEntry({ key: 'a', partialKey: 'a', byteSize: 500 }))
    await putCacheEntry(makeEntry({ key: 'b', partialKey: 'b', byteSize: 300 }))
    const total = await getTotalSize()
    expect(total).toBe(800)
  })
})

describe('evictIfOver', () => {
  it('evicts oldest-accessed entries to stay under limit', async () => {
    // putCacheEntry sets lastAccessedAt to Date.now(), so we insert
    // with delays to ensure ordering
    const db = await import('@/shared/db').then((m) => m.getDB())

    const old = makeEntry({ key: 'old', partialKey: 'old', byteSize: 300, lastAccessedAt: 1000 })
    const mid = makeEntry({ key: 'mid', partialKey: 'mid', byteSize: 300, lastAccessedAt: 5000 })
    const fresh = makeEntry({ key: 'fresh', partialKey: 'fresh', byteSize: 300, lastAccessedAt: 9000 })

    // Write directly to DB to preserve lastAccessedAt values
    await db.put('pages', old)
    await db.put('pages', mid)
    await db.put('pages', fresh)

    // Total is 900, limit is 500 — should evict 2 oldest
    const evicted = await evictIfOver(500)
    expect(evicted).toBe(2)

    expect(await getEntryCount()).toBe(1)
    const remaining = await getCacheEntry('fresh')
    expect(remaining).not.toBeNull()
  })

  it('does not evict when under limit', async () => {
    await putCacheEntry(makeEntry({ key: 'a', partialKey: 'a', byteSize: 100 }))
    const evicted = await evictIfOver(1000)
    expect(evicted).toBe(0)
  })
})
