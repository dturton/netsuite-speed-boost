import { executeSuiteQL, ProxyError } from './proxy-client'
import { VERSION_QUERIES, BATCH_VERSION_QUERY } from '@/shared/version-queries'
import { RECHECK_WINDOW_MS, BATCH_MAX_IDS } from '@/shared/constants'
import type { RecordType } from '@/shared/constants'
import type { VersionSignal } from '@/shared/types'

// In-memory recheck timestamps — resets when SW terminates (acceptable)
const recheckTimestamps = new Map<string, number>()

export interface VersionCheckResult {
  isStale: boolean
  newVersionKey: string | null
  error?: string
}

/**
 * Check whether a cached record is still fresh by querying the proxy for
 * the current version signal and comparing the computed hash.
 */
export async function checkVersion(
  accountId: string,
  recordType: string,
  internalId: string,
  cachedVersionKey: string,
): Promise<VersionCheckResult> {
  const cacheKey = `${accountId}:${recordType}:${internalId}`

  // Short-circuit: skip if checked within recheck window
  const lastCheck = recheckTimestamps.get(cacheKey)
  if (lastCheck && Date.now() - lastCheck < RECHECK_WINDOW_MS) {
    return { isStale: false, newVersionKey: null }
  }

  try {
    const query = VERSION_QUERIES[recordType as RecordType]
    if (!query) {
      return { isStale: false, newVersionKey: null, error: `No version query for ${recordType}` }
    }

    const rows = await executeSuiteQL(accountId, query, [internalId])
    if (rows.length === 0) {
      // Record might have been deleted
      return { isStale: true, newVersionKey: null }
    }

    const signal: VersionSignal = {
      mainModified: String(rows[0].mainModified || rows[0].main_modified || ''),
      relatedCount: Number(rows[0].relatedCount || rows[0].related_count || 0),
      relatedMaxModified: rows[0].relatedMaxModified
        ? String(rows[0].relatedMaxModified)
        : rows[0].related_max_modified
          ? String(rows[0].related_max_modified)
          : null,
    }

    const newVersionKey = await computeVersionKey(signal)

    recheckTimestamps.set(cacheKey, Date.now())

    // If no cached version key yet (first version check after capture), not stale
    if (!cachedVersionKey) {
      return { isStale: false, newVersionKey }
    }

    return {
      isStale: newVersionKey !== cachedVersionKey,
      newVersionKey,
    }
  } catch (err) {
    if (err instanceof ProxyError) {
      console.warn('[SuiteBoost] Version check failed:', err.message)
      return {
        isStale: false,
        newVersionKey: null,
        error: err.message,
      }
    }
    throw err
  }
}

/**
 * Batch version check for list view prefetch.
 * Returns the set of IDs whose version has changed (stale).
 */
export async function checkVersionBatch(
  accountId: string,
  recordType: string,
  idToVersionKey: Map<string, string>,
): Promise<{ staleIds: string[]; newVersionKeys: Map<string, string> }> {
  const ids = Array.from(idToVersionKey.keys())
  const staleIds: string[] = []
  const newVersionKeys = new Map<string, string>()

  // Process in chunks of BATCH_MAX_IDS
  for (let i = 0; i < ids.length; i += BATCH_MAX_IDS) {
    const chunk = ids.slice(i, i + BATCH_MAX_IDS)
    const query = BATCH_VERSION_QUERY(chunk)

    try {
      const rows = await executeSuiteQL(accountId, query, chunk)

      for (const row of rows) {
        const id = String(row.id)
        const mainModified = String(row.mainModified || row.main_modified || '')

        // Batch queries only return mainModified (no related counts)
        // This is a simpler but slightly less precise check
        const signal: VersionSignal = {
          mainModified,
          relatedCount: 0,
          relatedMaxModified: null,
        }

        const versionKey = await computeVersionKey(signal)
        newVersionKeys.set(id, versionKey)

        const cachedKey = idToVersionKey.get(id)
        if (cachedKey && versionKey !== cachedKey) {
          staleIds.push(id)
        }

        // Update recheck timestamp
        recheckTimestamps.set(`${accountId}:${recordType}:${id}`, Date.now())
      }
    } catch (err) {
      console.warn('[SuiteBoost] Batch version check failed for chunk:', err)
      // On error, don't mark anything as stale — conservative approach
    }
  }

  return { staleIds, newVersionKeys }
}

/**
 * Compute a version key by hashing the version signal with SHA-1.
 */
export async function computeVersionKey(signal: VersionSignal): Promise<string> {
  const input = `${signal.mainModified}|${signal.relatedCount}|${signal.relatedMaxModified ?? ''}`
  const encoder = new TextEncoder()
  const data = encoder.encode(input)
  const hashBuffer = await crypto.subtle.digest('SHA-1', data)
  const hashArray = Array.from(new Uint8Array(hashBuffer))
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('')
}

/**
 * Clear the in-memory recheck cache (useful for testing / forced refresh).
 */
export function clearRecheckCache(): void {
  recheckTimestamps.clear()
}
