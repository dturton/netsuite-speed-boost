import { useEffect, useState } from 'react'
import type { Metrics } from '@/shared/types'

function formatTimeSaved(ms: number): string {
  if (ms < 1000) return `${ms}ms`
  const seconds = Math.round(ms / 1000)
  if (seconds < 60) return `${seconds}s`
  const minutes = Math.round(seconds / 60)
  if (minutes < 60) return `${minutes}m`
  const hours = Math.floor(minutes / 60)
  const remainingMinutes = minutes % 60
  return `${hours}h ${remainingMinutes}m`
}

export default function MetricsPanel() {
  const [metrics, setMetrics] = useState<Metrics | null>(null)
  const [cacheSize, setCacheSize] = useState<string>('...')

  useEffect(() => {
    chrome.runtime.sendMessage({ type: 'GET_METRICS' }, (response) => {
      if (response?.type === 'METRICS_RESULT') {
        setMetrics(response.metrics)
      }
    })

    // Estimate storage usage
    if (navigator.storage?.estimate) {
      navigator.storage.estimate().then((est) => {
        const usedMB = ((est.usage || 0) / (1024 * 1024)).toFixed(1)
        setCacheSize(`${usedMB} MB`)
      })
    }
  }, [])

  if (!metrics) {
    return <div className="text-sm text-gray-400 p-2">Loading metrics...</div>
  }

  const totalRequests = metrics.totalHits + metrics.totalMisses
  const hitRate = totalRequests > 0 ? Math.round((metrics.totalHits / totalRequests) * 100) : 0

  return (
    <div className="space-y-3">
      <div className="bg-blue-50 rounded-lg p-3 text-center">
        <div className="text-2xl font-bold text-blue-700">
          {formatTimeSaved(metrics.estimatedMsSaved)}
        </div>
        <div className="text-xs text-blue-500 mt-1">estimated time saved</div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <Stat label="Cache hits" value={metrics.totalHits.toLocaleString()} />
        <Stat label="Hit rate" value={`${hitRate}%`} />
        <Stat label="Version checks" value={metrics.totalVersionChecks.toLocaleString()} />
        <Stat label="Avg check" value={`${metrics.rollingAvgVersionCheckMs}ms`} />
        <Stat label="Avg uncached load" value={`${(metrics.rollingAvgUncachedLoadMs / 1000).toFixed(1)}s`} />
        <Stat label="Cache size" value={cacheSize} />
      </div>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-gray-50 rounded p-2">
      <div className="text-sm font-semibold text-gray-800">{value}</div>
      <div className="text-xs text-gray-500">{label}</div>
    </div>
  )
}
