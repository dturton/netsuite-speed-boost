import { describe, it, expect } from 'vitest'
import { extractFromUrl, buildCacheKey, buildPartialKey } from '../context-extractor'

describe('extractFromUrl', () => {
  it('extracts accountId from hostname', () => {
    const url = new URL('https://1234567.app.netsuite.com/app/accounting/transactions/salesord.nl?id=999&rectype=salesord')
    const ctx = extractFromUrl(url)
    expect(ctx.accountId).toBe('1234567')
  })

  it('extracts recordType and internalId from params', () => {
    const url = new URL('https://1234567.app.netsuite.com/app/accounting/transactions/salesord.nl?id=42&rectype=salesord')
    const ctx = extractFromUrl(url)
    expect(ctx.recordType).toBe('salesord')
    expect(ctx.internalId).toBe('42')
  })

  it('detects edit mode', () => {
    const url = new URL('https://1234567.app.netsuite.com/app/accounting/transactions/salesord.nl?id=42&rectype=salesord&e=T')
    const ctx = extractFromUrl(url)
    expect(ctx.mode).toBe('edit')
  })

  it('detects view mode', () => {
    const url = new URL('https://1234567.app.netsuite.com/app/accounting/transactions/salesord.nl?id=42&rectype=salesord')
    const ctx = extractFromUrl(url)
    expect(ctx.mode).toBe('view')
  })

  it('returns unknown mode when missing required params', () => {
    const url = new URL('https://1234567.app.netsuite.com/app/center/card.nl')
    const ctx = extractFromUrl(url)
    expect(ctx.mode).toBe('unknown')
  })

  it('handles type param as alternative to rectype', () => {
    const url = new URL('https://1234567.app.netsuite.com/app/common/entity/custjob.nl?id=5&type=customer')
    const ctx = extractFromUrl(url)
    expect(ctx.recordType).toBe('customer')
    expect(ctx.internalId).toBe('5')
  })
})

describe('buildCacheKey', () => {
  it('builds composite key with all components', () => {
    const key = buildCacheKey({
      accountId: '123',
      userId: '45',
      roleId: '3',
      recordType: 'salesord',
      internalId: '999',
    })
    expect(key).toBe('123:45:3:salesord:999')
  })
})

describe('buildPartialKey', () => {
  it('builds partial key without userId/roleId', () => {
    const key = buildPartialKey('123', 'salesord', '999')
    expect(key).toBe('123:salesord:999')
  })
})
