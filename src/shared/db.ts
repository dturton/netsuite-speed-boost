import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import { DB_NAME, DB_VERSION } from './constants'
import type { CacheEntry, Metrics } from './types'

interface SuiteBoostDB extends DBSchema {
  pages: {
    key: string
    value: CacheEntry
    indexes: {
      'by-lastAccessed': number
      'by-capturedAt': number
      'by-partialKey': string
    }
  }
  metrics: {
    key: string
    value: Metrics
  }
}

let dbPromise: Promise<IDBPDatabase<SuiteBoostDB>> | null = null

export function getDB(): Promise<IDBPDatabase<SuiteBoostDB>> {
  if (!dbPromise) {
    dbPromise = openDB<SuiteBoostDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        const pageStore = db.createObjectStore('pages', { keyPath: 'key' })
        pageStore.createIndex('by-lastAccessed', 'lastAccessedAt')
        pageStore.createIndex('by-capturedAt', 'capturedAt')
        pageStore.createIndex('by-partialKey', 'partialKey')

        db.createObjectStore('metrics')
      },
    })
  }
  return dbPromise
}

export type { SuiteBoostDB }
