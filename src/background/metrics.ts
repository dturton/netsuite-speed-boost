import { getDB } from '@/shared/db'
import type { Metrics } from '@/shared/types'

const METRICS_KEY = 'global'

const DEFAULT_METRICS: Metrics = {
  totalHits: 0,
  totalMisses: 0,
  totalVersionChecks: 0,
  estimatedMsSaved: 0,
  rollingAvgUncachedLoadMs: 3000, // reasonable starting estimate
  rollingAvgVersionCheckMs: 150,
}

export async function getMetrics(): Promise<Metrics> {
  const db = await getDB()
  const stored = await db.get('metrics', METRICS_KEY)
  return stored || { ...DEFAULT_METRICS }
}

export async function recordHit(msSaved: number): Promise<void> {
  const metrics = await getMetrics()
  metrics.totalHits++
  metrics.estimatedMsSaved += msSaved
  await saveMetrics(metrics)
}

export async function recordMiss(loadMs: number): Promise<void> {
  const metrics = await getMetrics()
  metrics.totalMisses++
  // Rolling average: weight new sample at 10%
  metrics.rollingAvgUncachedLoadMs = Math.round(
    metrics.rollingAvgUncachedLoadMs * 0.9 + loadMs * 0.1,
  )
  await saveMetrics(metrics)
}

export async function recordVersionCheck(durationMs: number): Promise<void> {
  const metrics = await getMetrics()
  metrics.totalVersionChecks++
  metrics.rollingAvgVersionCheckMs = Math.round(
    metrics.rollingAvgVersionCheckMs * 0.9 + durationMs * 0.1,
  )
  await saveMetrics(metrics)
}

async function saveMetrics(metrics: Metrics): Promise<void> {
  const db = await getDB()
  await db.put('metrics', metrics, METRICS_KEY)
}
