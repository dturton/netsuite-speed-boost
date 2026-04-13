import { CACHEABLE_RECORD_TYPES, BLOCKED_CONTENT_PATTERNS } from '@/shared/constants'
import type { PageMode } from '@/shared/types'

interface DetectionInput {
  hostname: string
  recordType: string
  internalId: string
  mode: PageMode
}

/**
 * Phase A: Quick check from URL data alone (document_start).
 * Returns true if the page is potentially cacheable based on URL.
 */
export function isCacheableFromUrl(input: DetectionInput): boolean {
  if (!input.hostname.endsWith('.app.netsuite.com')) return false
  if (input.mode === 'edit') return false
  if (input.mode === 'unknown') return false
  if (!input.recordType || !input.internalId) return false
  if (!CACHEABLE_RECORD_TYPES.includes(input.recordType as (typeof CACHEABLE_RECORD_TYPES)[number])) {
    return false
  }
  return true
}

/**
 * Phase B: Check rendered page content for blocked patterns (after DOM ready).
 * Must be called after DOMContentLoaded to inspect body text.
 */
export function hasBlockedContent(doc: Document): boolean {
  const bodyText = (doc.body?.textContent || '').toLowerCase()
  return BLOCKED_CONTENT_PATTERNS.some((pattern) => bodyText.includes(pattern))
}
