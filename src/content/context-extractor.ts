import type { PageContext, PageMode } from '@/shared/types'

/**
 * Phase A: Extract what we can from the URL alone (available at document_start).
 * Returns a partial context — userId and roleId will be empty strings.
 */
export function extractFromUrl(url: URL): Partial<PageContext> & { mode: PageMode } {
  const hostname = url.hostname
  const accountId = hostname.split('.')[0] || ''

  const params = url.searchParams
  const recordType = (params.get('rectype') || params.get('type') || '').toLowerCase()
  const internalId = params.get('id') || ''

  const editParam = params.get('e')
  const mode: PageMode = editParam === 'T' ? 'edit' : recordType && internalId ? 'view' : 'unknown'

  return {
    accountId,
    recordType,
    internalId,
    userId: '',
    roleId: '',
    mode,
  }
}

/**
 * Phase B: Extract userId and roleId from the DOM (available at DOMContentLoaded).
 * Falls back to parsing the NLUserPrefs cookie.
 */
export function extractFromDom(doc: Document): { userId: string; roleId: string } {
  // Try hidden fields first (most reliable)
  const userField = doc.querySelector<HTMLInputElement>('#hddn_ns_userid, input[name="nsUserId"]')
  const roleField = doc.querySelector<HTMLInputElement>('#hddn_ns_roleid, input[name="nsRoleId"]')

  let userId = userField?.value || ''
  let roleId = roleField?.value || ''

  // Try NS global variables via inline script content
  if (!userId || !roleId) {
    const scripts = doc.querySelectorAll('script')
    for (const script of scripts) {
      const text = script.textContent || ''
      if (!userId) {
        const userMatch = text.match(/NS\.userId\s*=\s*['"]?(\d+)['"]?/)
          || text.match(/nlapiGetUser\(\)\s*==\s*['"]?(\d+)['"]?/)
        if (userMatch) userId = userMatch[1]
      }
      if (!roleId) {
        const roleMatch = text.match(/NS\.roleId\s*=\s*['"]?(\d+)['"]?/)
          || text.match(/nlapiGetRole\(\)\s*==\s*['"]?(\d+)['"]?/)
        if (roleMatch) roleId = roleMatch[1]
      }
      if (userId && roleId) break
    }
  }

  // Fallback: parse NLUserPrefs cookie
  if (!userId || !roleId) {
    const cookie = parseCookie(doc.cookie, 'NLUserPrefs')
    if (cookie) {
      const parts = cookie.split('~')
      // Cookie format varies but typically: userId~roleId~...
      if (!userId && parts[0]) userId = parts[0]
      if (!roleId && parts[1]) roleId = parts[1]
    }
  }

  return { userId, roleId }
}

/**
 * Build the composite cache key that uniquely identifies a cached page.
 * Includes roleId to prevent cross-role data leaks.
 */
export function buildCacheKey(ctx: PageContext): string {
  return `${ctx.accountId}:${ctx.userId}:${ctx.roleId}:${ctx.recordType}:${ctx.internalId}`
}

/**
 * Build a partial cache key for early lookup at document_start
 * (before userId/roleId are available from DOM).
 */
export function buildPartialKey(accountId: string, recordType: string, internalId: string): string {
  return `${accountId}:${recordType}:${internalId}`
}

function parseCookie(cookieString: string, name: string): string | null {
  const match = cookieString.match(new RegExp(`(?:^|;\\s*)${name}=([^;]*)`))
  return match ? decodeURIComponent(match[1]) : null
}
