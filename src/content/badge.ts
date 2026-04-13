type BadgeState = 'verifying' | 'verified' | 'stale' | 'error' | 'warning'

const BADGE_ID = 'suite-boost-badge'
const AUTO_HIDE_MS = 8000

let badgeRoot: HTMLElement | null = null
let hideTimeout: ReturnType<typeof setTimeout> | null = null

const BADGE_STYLES = `
  :host {
    all: initial;
    position: fixed;
    bottom: 16px;
    right: 16px;
    z-index: 2147483647;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  }
  .badge {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 8px 14px;
    border-radius: 8px;
    font-size: 13px;
    line-height: 1;
    box-shadow: 0 2px 8px rgba(0,0,0,0.15);
    cursor: pointer;
    transition: opacity 0.3s, transform 0.3s;
    user-select: none;
  }
  .badge:hover {
    transform: translateY(-1px);
    box-shadow: 0 4px 12px rgba(0,0,0,0.2);
  }
  .badge--verifying {
    background: #fef3c7;
    color: #92400e;
    border: 1px solid #fbbf24;
  }
  .badge--verified {
    background: #d1fae5;
    color: #065f46;
    border: 1px solid #34d399;
  }
  .badge--stale {
    background: #fef3c7;
    color: #92400e;
    border: 1px solid #fbbf24;
  }
  .badge--error, .badge--warning {
    background: #fee2e2;
    color: #991b1b;
    border: 1px solid #f87171;
  }
  .badge--hidden {
    opacity: 0;
    transform: translateY(8px);
    pointer-events: none;
  }
  .icon {
    font-size: 15px;
  }
  .refresh-btn {
    margin-left: 4px;
    padding: 2px 6px;
    border-radius: 4px;
    font-size: 11px;
    border: 1px solid currentColor;
    background: transparent;
    color: inherit;
    cursor: pointer;
    opacity: 0.7;
  }
  .refresh-btn:hover {
    opacity: 1;
    background: rgba(0,0,0,0.05);
  }
`

/**
 * Show the SuiteBoost badge on the current page.
 * Uses Shadow DOM to isolate from NetSuite's CSS.
 */
export function showBadge(state: BadgeState, message: string, onRefresh?: () => void): void {
  removeBadge()

  const host = document.createElement('div')
  host.id = BADGE_ID
  const shadow = host.attachShadow({ mode: 'closed' })

  const style = document.createElement('style')
  style.textContent = BADGE_STYLES

  const badge = document.createElement('div')
  badge.className = `badge badge--${state}`

  const icon = document.createElement('span')
  icon.className = 'icon'
  icon.textContent = state === 'verified' ? '⚡' : state === 'verifying' ? '⏳' : '⚠️'

  const text = document.createElement('span')
  text.textContent = message

  badge.appendChild(icon)
  badge.appendChild(text)

  if (onRefresh) {
    const btn = document.createElement('button')
    btn.className = 'refresh-btn'
    btn.textContent = '↻'
    btn.title = 'Force refresh'
    btn.addEventListener('click', (e) => {
      e.stopPropagation()
      onRefresh()
    })
    badge.appendChild(btn)
  }

  shadow.appendChild(style)
  shadow.appendChild(badge)
  document.body.appendChild(host)
  badgeRoot = host

  // Auto-hide after delay for verified state
  if (state === 'verified') {
    hideTimeout = setTimeout(() => {
      badge.classList.add('badge--hidden')
      setTimeout(() => removeBadge(), 300)
    }, AUTO_HIDE_MS)
  }
}

/**
 * Update the badge state and message in-place.
 */
export function updateBadge(state: BadgeState, message: string): void {
  if (!badgeRoot?.shadowRoot) return

  const badge = badgeRoot.shadowRoot.querySelector('.badge')
  if (!badge) return

  badge.className = `badge badge--${state}`

  const icon = badge.querySelector('.icon')
  if (icon) {
    icon.textContent = state === 'verified' ? '⚡' : state === 'verifying' ? '⏳' : '⚠️'
  }

  const text = badge.querySelector('span:nth-child(2)')
  if (text) {
    text.textContent = message
  }

  if (state === 'verified' && !hideTimeout) {
    hideTimeout = setTimeout(() => {
      badge.classList.add('badge--hidden')
      setTimeout(() => removeBadge(), 300)
    }, AUTO_HIDE_MS)
  }
}

export function removeBadge(): void {
  if (hideTimeout) {
    clearTimeout(hideTimeout)
    hideTimeout = null
  }
  badgeRoot?.remove()
  badgeRoot = null
}
