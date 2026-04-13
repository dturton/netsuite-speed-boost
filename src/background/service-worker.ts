import type { MessageRequest, MessageResponse } from '@/shared/types'
import {
  getCacheEntryByPartialKey,
  putCacheEntry,
  deleteCacheEntry,
  clearCache,
  updateVersionChecked,
} from './cache-manager'
import { checkVersion, checkVersionBatch, clearRecheckCache } from './version-checker'
import { getMetrics, recordHit, recordMiss, recordVersionCheck } from './metrics'
import { DEFAULT_SETTINGS } from '@/shared/constants'
import type { Settings } from '@/shared/types'

// CRITICAL: All listeners MUST be registered synchronously at the top level.
// MV3 service workers terminate after ~30s idle. Listeners registered inside
// async callbacks will not survive a restart.

chrome.runtime.onInstalled.addListener(() => {
  console.log('[SuiteBoost] Extension installed')
})

chrome.runtime.onMessage.addListener(
  (message: MessageRequest, _sender, sendResponse: (response: MessageResponse) => void) => {
    handleMessage(message)
      .then(sendResponse)
      .catch((err) => {
        console.error('[SuiteBoost] Message handler error:', err)
        sendResponse({ type: 'ERROR', message: String(err) })
      })
    return true // keep channel open for async response
  },
)

async function handleMessage(message: MessageRequest): Promise<MessageResponse> {
  switch (message.type) {
    case 'CACHE_LOOKUP': {
      const entry = await getCacheEntryByPartialKey(message.partialKey)
      return { type: 'CACHE_LOOKUP_RESULT', entry }
    }

    case 'CACHE_PUT': {
      await putCacheEntry(message.entry)
      return { type: 'CACHE_PUT_RESULT', success: true }
    }

    case 'CACHE_DELETE': {
      await deleteCacheEntry(message.key)
      clearRecheckCache()
      return { type: 'CACHE_DELETE_RESULT', success: true }
    }

    case 'CACHE_CLEAR': {
      await clearCache()
      clearRecheckCache()
      return { type: 'CACHE_CLEAR_RESULT', success: true }
    }

    case 'VERSION_CHECK': {
      const result = await checkVersion(
        message.accountId,
        message.recordType,
        message.internalId,
        message.cachedVersionKey,
      )

      // If we got a new version key and record isn't stale, update the stored entry
      if (!result.isStale && result.newVersionKey) {
        const entry = await getCacheEntryByPartialKey(
          `${message.accountId}:${message.recordType}:${message.internalId}`,
        )
        if (entry) {
          await updateVersionChecked(entry.key, result.newVersionKey)
        }
      }

      return {
        type: 'VERSION_CHECK_RESULT',
        isStale: result.isStale,
        newVersionKey: result.newVersionKey,
      }
    }

    case 'VERSION_CHECK_BATCH': {
      // Build a map of id -> versionKey from cached entries
      // The content script sends the IDs; we look up cached version keys
      const idToVersionKey = new Map<string, string>()
      for (const id of message.ids) {
        const partialKey = `${message.accountId}:${message.recordType}:${id}`
        const entry = await getCacheEntryByPartialKey(partialKey)
        if (entry && entry.versionKey) {
          idToVersionKey.set(id, entry.versionKey)
        }
      }

      if (idToVersionKey.size === 0) {
        return { type: 'VERSION_CHECK_BATCH_RESULT', staleIds: [] }
      }

      const { staleIds } = await checkVersionBatch(
        message.accountId,
        message.recordType,
        idToVersionKey,
      )

      // Invalidate stale entries
      for (const id of staleIds) {
        const partialKey = `${message.accountId}:${message.recordType}:${id}`
        const entry = await getCacheEntryByPartialKey(partialKey)
        if (entry) {
          await deleteCacheEntry(entry.key)
        }
      }

      return { type: 'VERSION_CHECK_BATCH_RESULT', staleIds }
    }

    case 'GET_METRICS': {
      const metrics = await getMetrics()
      return { type: 'METRICS_RESULT', metrics }
    }

    case 'RECORD_HIT': {
      await recordHit(message.msSaved)
      return { type: 'ACK' }
    }

    case 'RECORD_MISS': {
      await recordMiss(message.loadMs)
      return { type: 'ACK' }
    }

    case 'RECORD_VERSION_CHECK': {
      await recordVersionCheck(message.durationMs)
      return { type: 'ACK' }
    }

    case 'GET_SETTINGS': {
      const result = await chrome.storage.sync.get('settings')
      const settings = (result.settings as Settings) || DEFAULT_SETTINGS
      return { type: 'SETTINGS_RESULT', settings }
    }

    case 'UPDATE_SETTINGS': {
      const current = await chrome.storage.sync.get('settings')
      const existing = (current.settings as Settings) || DEFAULT_SETTINGS
      const updated = { ...existing, ...message.settings }
      await chrome.storage.sync.set({ settings: updated })
      return { type: 'SETTINGS_RESULT', settings: updated }
    }

    default:
      return { type: 'ERROR', message: 'Unknown message type' }
  }
}
