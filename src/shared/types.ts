export interface PageContext {
  accountId: string
  userId: string
  roleId: string
  recordType: string
  internalId: string
}

export type PageMode = 'view' | 'edit' | 'unknown'

export interface CacheEntry {
  key: string
  html: string
  capturedAt: number
  versionKey: string
  versionCheckedAt: number
  ttlBackstop: number
  byteSize: number
  lastAccessedAt: number
  url: string
  recordType: string
  internalId: string
  partialKey: string
}

export interface VersionSignal {
  mainModified: string
  relatedCount: number
  relatedMaxModified: string | null
}

export interface Metrics {
  totalHits: number
  totalMisses: number
  totalVersionChecks: number
  estimatedMsSaved: number
  rollingAvgUncachedLoadMs: number
  rollingAvgVersionCheckMs: number
}

export interface Settings {
  proxyBaseUrl: string
  ttlBackstopMs: number
  maxCacheSizeBytes: number
  enabled: boolean
  enabledRecordTypes: Record<string, boolean>
}

// Message types — content script <-> service worker
export type MessageRequest =
  | { type: 'CACHE_LOOKUP'; partialKey: string }
  | { type: 'CACHE_PUT'; entry: CacheEntry }
  | { type: 'CACHE_DELETE'; key: string }
  | { type: 'CACHE_CLEAR' }
  | { type: 'VERSION_CHECK'; accountId: string; recordType: string; internalId: string; cachedVersionKey: string }
  | { type: 'VERSION_CHECK_BATCH'; accountId: string; recordType: string; ids: string[] }
  | { type: 'GET_METRICS' }
  | { type: 'GET_SETTINGS' }
  | { type: 'UPDATE_SETTINGS'; settings: Partial<Settings> }
  | { type: 'RECORD_HIT'; msSaved: number }
  | { type: 'RECORD_MISS'; loadMs: number }
  | { type: 'RECORD_VERSION_CHECK'; durationMs: number }

export type MessageResponse =
  | { type: 'CACHE_LOOKUP_RESULT'; entry: CacheEntry | null }
  | { type: 'CACHE_PUT_RESULT'; success: boolean }
  | { type: 'CACHE_DELETE_RESULT'; success: boolean }
  | { type: 'CACHE_CLEAR_RESULT'; success: boolean }
  | { type: 'VERSION_CHECK_RESULT'; isStale: boolean; newVersionKey: string | null }
  | { type: 'VERSION_CHECK_BATCH_RESULT'; staleIds: string[] }
  | { type: 'METRICS_RESULT'; metrics: Metrics }
  | { type: 'SETTINGS_RESULT'; settings: Settings }
  | { type: 'ACK' }
  | { type: 'ERROR'; message: string }
