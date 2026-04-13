import { NETSUITE_BODY_SELECTOR, NETSUITE_BODY_FALLBACK } from '@/shared/constants'

export interface CaptureResult {
  html: string
  byteSize: number
}

/**
 * Capture the rendered page HTML for caching.
 * Strips all <script> tags, on* attributes, and nonce attributes
 * to produce a safe, read-only snapshot.
 */
export function capturePageHtml(doc: Document): CaptureResult | null {
  const target = doc.querySelector(NETSUITE_BODY_SELECTOR)
    || doc.querySelector(NETSUITE_BODY_FALLBACK)

  if (!target) return null

  const clone = target.cloneNode(true) as HTMLElement

  // Strip all script elements
  const scripts = clone.querySelectorAll('script')
  for (const script of scripts) {
    script.remove()
  }

  // Strip on* event handler attributes from all elements
  const allElements = clone.querySelectorAll('*')
  for (const el of allElements) {
    const attrs = Array.from(el.attributes)
    for (const attr of attrs) {
      if (attr.name.startsWith('on')) {
        el.removeAttribute(attr.name)
      }
      if (attr.name === 'nonce') {
        el.removeAttribute('nonce')
      }
    }
  }

  const html = clone.outerHTML
  // JS strings are UTF-16, so each char is ~2 bytes
  const byteSize = html.length * 2

  return { html, byteSize }
}
