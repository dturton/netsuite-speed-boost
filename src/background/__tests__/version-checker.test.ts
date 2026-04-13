import { describe, it, expect, beforeEach } from 'vitest'
import { computeVersionKey, clearRecheckCache } from '../version-checker'
import type { VersionSignal } from '@/shared/types'

beforeEach(() => {
  clearRecheckCache()
})

describe('computeVersionKey', () => {
  it('produces a 40-char hex SHA-1 hash', async () => {
    const signal: VersionSignal = {
      mainModified: '2026-04-01T14:23:11Z',
      relatedCount: 3,
      relatedMaxModified: '2026-04-02T10:00:00Z',
    }
    const key = await computeVersionKey(signal)
    expect(key).toMatch(/^[0-9a-f]{40}$/)
  })

  it('produces deterministic output for same input', async () => {
    const signal: VersionSignal = {
      mainModified: '2026-01-01T00:00:00Z',
      relatedCount: 0,
      relatedMaxModified: null,
    }
    const key1 = await computeVersionKey(signal)
    const key2 = await computeVersionKey(signal)
    expect(key1).toBe(key2)
  })

  it('produces different output for different mainModified', async () => {
    const signal1: VersionSignal = {
      mainModified: '2026-01-01T00:00:00Z',
      relatedCount: 0,
      relatedMaxModified: null,
    }
    const signal2: VersionSignal = {
      mainModified: '2026-01-02T00:00:00Z',
      relatedCount: 0,
      relatedMaxModified: null,
    }
    const key1 = await computeVersionKey(signal1)
    const key2 = await computeVersionKey(signal2)
    expect(key1).not.toBe(key2)
  })

  it('produces different output for different relatedCount', async () => {
    const base: VersionSignal = {
      mainModified: '2026-01-01T00:00:00Z',
      relatedCount: 0,
      relatedMaxModified: null,
    }
    const modified: VersionSignal = { ...base, relatedCount: 5 }
    const key1 = await computeVersionKey(base)
    const key2 = await computeVersionKey(modified)
    expect(key1).not.toBe(key2)
  })

  it('produces different output for different relatedMaxModified', async () => {
    const base: VersionSignal = {
      mainModified: '2026-01-01T00:00:00Z',
      relatedCount: 1,
      relatedMaxModified: null,
    }
    const modified: VersionSignal = { ...base, relatedMaxModified: '2026-02-01T00:00:00Z' }
    const key1 = await computeVersionKey(base)
    const key2 = await computeVersionKey(modified)
    expect(key1).not.toBe(key2)
  })

  it('handles null relatedMaxModified consistently', async () => {
    const signal: VersionSignal = {
      mainModified: '2026-01-01T00:00:00Z',
      relatedCount: 0,
      relatedMaxModified: null,
    }
    const key = await computeVersionKey(signal)
    expect(key).toMatch(/^[0-9a-f]{40}$/)
  })
})
