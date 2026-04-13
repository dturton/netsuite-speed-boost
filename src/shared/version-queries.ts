import type { RecordType } from './constants'

const TRANSACTION_VERSION_QUERY = `
  SELECT
    t.lastmodifieddate AS mainModified,
    COUNT(rel.id) AS relatedCount,
    MAX(rel.lastmodifieddate) AS relatedMaxModified
  FROM transaction t
  LEFT JOIN transaction rel ON rel.createdfrom = t.id
  WHERE t.id = ?
  GROUP BY t.lastmodifieddate
`

const ENTITY_VERSION_QUERY = (table: string) => `
  SELECT
    lastmodifieddate AS mainModified,
    0 AS relatedCount,
    NULL AS relatedMaxModified
  FROM ${table}
  WHERE id = ?
`

export const VERSION_QUERIES: Record<RecordType, string> = {
  salesord: TRANSACTION_VERSION_QUERY,
  purchord: TRANSACTION_VERSION_QUERY,
  invoice: TRANSACTION_VERSION_QUERY,
  vendorbill: TRANSACTION_VERSION_QUERY,
  itemfulfillment: TRANSACTION_VERSION_QUERY,
  customer: ENTITY_VERSION_QUERY('customer'),
  vendor: ENTITY_VERSION_QUERY('vendor'),
  item: ENTITY_VERSION_QUERY('item'),
}

export const BATCH_VERSION_QUERY = (ids: string[]) => `
  SELECT
    id,
    lastmodifieddate AS mainModified
  FROM transaction
  WHERE id IN (${ids.map(() => '?').join(', ')})
`

export function buildVersionQuery(recordType: RecordType, internalId: string): { query: string; params: string[] } {
  return {
    query: VERSION_QUERIES[recordType],
    params: [internalId],
  }
}
