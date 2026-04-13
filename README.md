# SuiteBoost — Instant NetSuite Page Loads

Chrome extension (Manifest V3) that caches rendered NetSuite transaction pages locally and serves them instantly on revisit. Cache invalidation is **version-based**, not time-based: before serving a cached page, SuiteBoost makes a lightweight SuiteQL query for the record's `lastmodifieddate` and only serves the cache if the version hasn't changed.

## How it works

1. **First visit** — NetSuite loads normally. SuiteBoost captures the rendered HTML (scripts stripped) and stores it in IndexedDB.
2. **Revisit** — SuiteBoost serves the cached HTML instantly (~200ms), then fires a background version check via SuiteQL. If the record changed, the cache is invalidated and the page reloads.
3. **List views** — When viewing a list of records, SuiteBoost batch-validates all cached records in a single SuiteQL query, proactively invalidating stale entries.

### What makes this better than HTTP cache

- Zero stale data — version checks catch every modification
- Cache lifetimes measured in weeks, not minutes
- Survives NetSuite's `Cache-Control: no-store` headers (we cache post-render DOM)
- Role-aware — switching roles serves different cached views

## Install

```bash
pnpm install
pnpm build
```

1. Open `chrome://extensions`
2. Enable "Developer mode"
3. Click "Load unpacked" and select the `dist/` folder

## Development

```bash
pnpm dev     # Vite dev server with HMR
pnpm test    # Run tests
pnpm build   # Production build
```

After `pnpm dev`, load the `dist/` folder as an unpacked extension. Content script and popup changes hot-reload automatically.

## Proxy setup

SuiteBoost requires an **OAuth 1.0a proxy** for SuiteQL queries. The proxy holds NetSuite credentials — the extension never sees them.

### Proxy contract

```
POST {proxyBaseUrl}/suiteql
Content-Type: application/json

{
  "accountId": "1234567",
  "query": "SELECT lastmodifieddate FROM transaction WHERE id = 12345",
  "params": ["12345"]
}

Response:
{
  "rows": [{ "lastmodifieddate": "2026-04-01T14:23:11Z" }]
}
```

Configure the proxy URL in the extension popup → Settings tab.

## Testing against a real NetSuite account

1. Deploy or configure the OAuth proxy with valid NetSuite credentials
2. Set the proxy URL in extension settings
3. Navigate to any Sales Order, Invoice, or other supported record
4. First visit: page loads normally (captured to cache)
5. Navigate away, then back: page loads instantly with ⚡ badge
6. Edit the record in another tab, then revisit: fresh version is served

## Supported record types

- Sales Order (`salesord`)
- Purchase Order (`purchord`)
- Invoice (`invoice`)
- Vendor Bill (`vendorbill`)
- Item Fulfillment (`itemfulfillment`)
- Customer (`customer`)
- Vendor (`vendor`)
- Item (`item`)

## SuiteQL governance

Each version check costs ~1 governance unit. Batched checks cost ~1 unit regardless of row count. NetSuite allows 1,000 units/hour — well within budget even for heavy users.

## Architecture

```
src/
  background/          # MV3 service worker
    service-worker.ts  # Message router, listener registration
    cache-manager.ts   # IndexedDB CRUD + LRU eviction
    version-checker.ts # SuiteQL version queries, SHA-1 hashing, batching
    proxy-client.ts    # Fetch wrapper for OAuth proxy
    metrics.ts         # Time-saved counter
  content/             # Injected into NetSuite pages
    main.ts            # Orchestrator: detect → lookup → inject/capture
    context-extractor  # Extracts accountId, userId, roleId, recordType, id
    page-detector.ts   # Is this page cacheable?
    html-capture.ts    # Captures sanitized HTML snapshot
    html-injector.ts   # Injects cached HTML into page
    badge.ts           # Floating "⚡ Instant" indicator (Shadow DOM)
    list-detector.ts   # Detects list pages, extracts record links
  popup/               # Extension popup
    App.tsx            # Metrics + Settings tabs
  shared/              # Shared types, constants, DB schema
```

## Cache key format

```
{accountId}:{userId}:{roleId}:{recordType}:{internalId}
```

Includes `roleId` to prevent cross-role data leaks (different roles see different field-level visibility).

## Version key computation

```
SHA-1(lastmodifieddate + "|" + relatedCount + "|" + relatedMaxModified)
```

The `relatedMaxModified` component catches changes to child records (fulfillments, payments applied, etc.) that update via `createdfrom` linkage.

## Known limitations

- **Static snapshot** — cached pages are read-only renders. Inline scripts are stripped, so dynamic content (computed totals, dropdowns) is frozen at capture time.
- **No iframe content** — sublist iframes are not captured. Only the top document is cached.
- **SPA navigation** — NetSuite sometimes uses `history.pushState`; the content script only fires on full navigations.
- **Proxy dependency** — version checking requires the OAuth proxy. Without it, the extension degrades to TTL-based invalidation with a warning badge.

## Roadmap (Phase 7+)

- **Saved search result caching** — cache search/list results, not just individual records
- **Prefetch record bodies** — after batch-validating a list, preload uncached records in the background
- **SuiteQL Copilot integration** — combine with a SuiteQL query builder for instant analytics
- **Cross-device sync** — sync cache metadata (not HTML) for smarter prefetching
- **Custom record type support** — allow users to add custom record types with custom version queries
