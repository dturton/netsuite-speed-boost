export const CACHEABLE_RECORD_TYPES = [
  'salesord',
  'purchord',
  'invoice',
  'vendorbill',
  'itemfulfillment',
  'customer',
  'vendor',
  'item',
] as const

export type RecordType = (typeof CACHEABLE_RECORD_TYPES)[number]

export const DEFAULT_TTL_BACKSTOP_MS = 24 * 60 * 60 * 1000 // 24 hours
export const MAX_CACHE_SIZE_BYTES = 500 * 1024 * 1024 // 500 MB
export const RECHECK_WINDOW_MS = 30 * 1000 // 30 seconds
export const PREFETCH_CACHE_TTL_MS = 30 * 1000 // 30 seconds for in-memory version map
export const BATCH_MAX_IDS = 50
export const DB_NAME = 'suite-boost-cache'
export const DB_VERSION = 1

export const DEFAULT_SETTINGS = {
  proxyBaseUrl: '',
  ttlBackstopMs: DEFAULT_TTL_BACKSTOP_MS,
  maxCacheSizeBytes: MAX_CACHE_SIZE_BYTES,
  enabled: true,
  enabledRecordTypes: Object.fromEntries(
    CACHEABLE_RECORD_TYPES.map((t) => [t, true]),
  ) as Record<string, boolean>,
}

export const NETSUITE_BODY_SELECTOR = '#div__body'
export const NETSUITE_BODY_FALLBACK = 'body'

export const BLOCKED_CONTENT_PATTERNS = ['approval required', 'locked'] as const
