import { describe, it, expect } from 'vitest'
import { isCacheableFromUrl } from '../page-detector'

describe('isCacheableFromUrl', () => {
  it('returns true for a valid view-mode sales order', () => {
    expect(
      isCacheableFromUrl({
        hostname: '1234567.app.netsuite.com',
        recordType: 'salesord',
        internalId: '42',
        mode: 'view',
      }),
    ).toBe(true)
  })

  it('returns false for edit mode', () => {
    expect(
      isCacheableFromUrl({
        hostname: '1234567.app.netsuite.com',
        recordType: 'salesord',
        internalId: '42',
        mode: 'edit',
      }),
    ).toBe(false)
  })

  it('returns false for unknown mode', () => {
    expect(
      isCacheableFromUrl({
        hostname: '1234567.app.netsuite.com',
        recordType: 'salesord',
        internalId: '42',
        mode: 'unknown',
      }),
    ).toBe(false)
  })

  it('returns false for non-netsuite hostname', () => {
    expect(
      isCacheableFromUrl({
        hostname: 'example.com',
        recordType: 'salesord',
        internalId: '42',
        mode: 'view',
      }),
    ).toBe(false)
  })

  it('returns false for unsupported record type', () => {
    expect(
      isCacheableFromUrl({
        hostname: '1234567.app.netsuite.com',
        recordType: 'customrecord_unknown',
        internalId: '42',
        mode: 'view',
      }),
    ).toBe(false)
  })

  it('returns false when missing internalId', () => {
    expect(
      isCacheableFromUrl({
        hostname: '1234567.app.netsuite.com',
        recordType: 'salesord',
        internalId: '',
        mode: 'view',
      }),
    ).toBe(false)
  })

  it('returns true for all supported record types', () => {
    const types = ['salesord', 'purchord', 'invoice', 'vendorbill', 'itemfulfillment', 'customer', 'vendor', 'item']
    for (const type of types) {
      expect(
        isCacheableFromUrl({
          hostname: '1234567.app.netsuite.com',
          recordType: type,
          internalId: '1',
          mode: 'view',
        }),
      ).toBe(true)
    }
  })
})
