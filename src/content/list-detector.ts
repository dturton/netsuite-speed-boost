import { CACHEABLE_RECORD_TYPES } from '@/shared/constants'

export interface ListPageRecord {
  recordType: string
  internalId: string
}

/**
 * Detect if the current page is a list or search results page containing
 * links to cacheable records.
 */
export function isListPage(url: URL): boolean {
  const path = url.pathname.toLowerCase()
  return (
    path.includes('/searchresults.nl') ||
    path.includes('/transactionlist.nl') ||
    path.includes('/list.nl') ||
    url.searchParams.has('searchtype')
  )
}

/**
 * Extract record links from a list/search results page.
 * Scans all anchor tags for NetSuite record URLs.
 */
export function extractRecordLinks(doc: Document): ListPageRecord[] {
  const records: ListPageRecord[] = []
  const seen = new Set<string>()

  const links = doc.querySelectorAll<HTMLAnchorElement>('a[href*="id="]')

  for (const link of links) {
    try {
      const href = link.href
      if (!href) continue

      const linkUrl = new URL(href, window.location.origin)
      const recordType = (
        linkUrl.searchParams.get('rectype') ||
        linkUrl.searchParams.get('type') ||
        ''
      ).toLowerCase()
      const internalId = linkUrl.searchParams.get('id') || ''

      if (!recordType || !internalId) continue
      if (!CACHEABLE_RECORD_TYPES.includes(recordType as (typeof CACHEABLE_RECORD_TYPES)[number])) continue

      // Skip edit mode links
      if (linkUrl.searchParams.get('e') === 'T') continue

      const dedupeKey = `${recordType}:${internalId}`
      if (seen.has(dedupeKey)) continue
      seen.add(dedupeKey)

      records.push({ recordType, internalId })
    } catch {
      // Skip malformed URLs
    }
  }

  return records
}
