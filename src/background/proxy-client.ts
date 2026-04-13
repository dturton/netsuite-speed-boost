import { DEFAULT_SETTINGS } from '@/shared/constants'
import type { Settings } from '@/shared/types'

export interface SuiteQLResponse {
  rows: Record<string, string | number | null>[]
}

async function getProxyBaseUrl(): Promise<string> {
  const result = await chrome.storage.sync.get('settings')
  const settings = (result.settings as Settings) || DEFAULT_SETTINGS
  return settings.proxyBaseUrl
}

/**
 * Execute a SuiteQL query via the OAuth proxy.
 * The proxy holds all NetSuite credentials — the extension never sees them.
 */
export async function executeSuiteQL(
  accountId: string,
  query: string,
  params: string[] = [],
): Promise<Record<string, string | number | null>[]> {
  const baseUrl = await getProxyBaseUrl()
  if (!baseUrl) {
    throw new ProxyError('Proxy URL not configured. Set it in SuiteBoost settings.', 'NOT_CONFIGURED')
  }

  const url = `${baseUrl.replace(/\/+$/, '')}/suiteql`

  let response: Response
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ accountId, query, params }),
    })
  } catch (err) {
    throw new ProxyError(
      `Proxy unreachable at ${baseUrl}: ${err instanceof Error ? err.message : String(err)}`,
      'NETWORK_ERROR',
    )
  }

  if (!response.ok) {
    const body = await response.text().catch(() => '')
    if (response.status === 401) {
      throw new ProxyError('Proxy authentication failed (401). Check proxy configuration.', 'AUTH_ERROR')
    }
    throw new ProxyError(
      `Proxy returned ${response.status}: ${body.slice(0, 200)}`,
      'SERVER_ERROR',
    )
  }

  const data = (await response.json()) as SuiteQLResponse
  return data.rows || []
}

export class ProxyError extends Error {
  code: 'NOT_CONFIGURED' | 'NETWORK_ERROR' | 'AUTH_ERROR' | 'SERVER_ERROR'

  constructor(message: string, code: ProxyError['code']) {
    super(message)
    this.name = 'ProxyError'
    this.code = code
  }
}
