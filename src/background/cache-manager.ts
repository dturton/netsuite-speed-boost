import { getDB } from '@/shared/db'
import type { CacheEntry } from '@/shared/types'
import { MAX_CACHE_SIZE_BYTES } from '@/shared/constants'

export async function getCacheEntry(key: string): Promise<CacheEntry | null> {
  const db = await getDB()
  const entry = await db.get('pages', key)
  if (!entry) return null

  // Touch lastAccessedAt on read
  entry.lastAccessedAt = Date.now()
  await db.put('pages', entry)
  return entry
}

export async function getCacheEntryByPartialKey(partialKey: string): Promise<CacheEntry | null> {
  const db = await getDB()
  const entry = await db.getFromIndex('pages', 'by-partialKey', partialKey)
  if (!entry) return null

  entry.lastAccessedAt = Date.now()
  await db.put('pages', entry)
  return entry
}

export async function putCacheEntry(entry: CacheEntry): Promise<void> {
  const db = await getDB()
  entry.lastAccessedAt = Date.now()
  await db.put('pages', entry)
  await evictIfOver(MAX_CACHE_SIZE_BYTES)
}

export async function deleteCacheEntry(key: string): Promise<void> {
  const db = await getDB()
  await db.delete('pages', key)
}

export async function clearCache(): Promise<void> {
  const db = await getDB()
  await db.clear('pages')
}

export async function getTotalSize(): Promise<number> {
  const db = await getDB()
  let total = 0
  const tx = db.transaction('pages', 'readonly')
  let cursor = await tx.store.openCursor()
  while (cursor) {
    total += cursor.value.byteSize
    cursor = await cursor.continue()
  }
  return total
}

export async function getEntryCount(): Promise<number> {
  const db = await getDB()
  return db.count('pages')
}

export async function evictIfOver(limitBytes: number): Promise<number> {
  const db = await getDB()
  let total = 0
  let evicted = 0

  // First pass: compute total size
  const tx1 = db.transaction('pages', 'readonly')
  let cursor1 = await tx1.store.openCursor()
  while (cursor1) {
    total += cursor1.value.byteSize
    cursor1 = await cursor1.continue()
  }

  if (total <= limitBytes) return 0

  // Second pass: evict oldest-accessed entries until under budget
  const tx2 = db.transaction('pages', 'readwrite')
  const index = tx2.store.index('by-lastAccessed')
  let cursor2 = await index.openCursor() // ascending = oldest first

  while (cursor2 && total > limitBytes) {
    total -= cursor2.value.byteSize
    evicted++
    await cursor2.delete()
    cursor2 = await cursor2.continue()
  }

  return evicted
}

export async function updateVersionChecked(key: string, versionKey: string): Promise<void> {
  const db = await getDB()
  const entry = await db.get('pages', key)
  if (!entry) return
  entry.versionKey = versionKey
  entry.versionCheckedAt = Date.now()
  await db.put('pages', entry)
}
