import { NETSUITE_BODY_SELECTOR } from '@/shared/constants'

/**
 * Inject cached HTML into the current page, replacing the main content area.
 * Uses a targeted replacement strategy rather than document.write to preserve
 * the page shell (styles, head, navigation).
 */
export function injectCachedHtml(html: string): boolean {
  try {
    // Try targeted injection into the main content container
    const target = document.querySelector(NETSUITE_BODY_SELECTOR)
    if (target) {
      target.outerHTML = html
      return true
    }

    // Fallback: replace body content
    if (document.body) {
      document.body.innerHTML = html
      return true
    }

    return false
  } catch (err) {
    console.error('[SuiteBoost] HTML injection failed:', err)
    return false
  }
}

/**
 * Force a hard reload, bypassing the cache.
 */
export function forceReload(): void {
  window.location.reload()
}
