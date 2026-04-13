import { useEffect, useState } from 'react'
import type { Settings } from '@/shared/types'
import { DEFAULT_SETTINGS, CACHEABLE_RECORD_TYPES } from '@/shared/constants'

export default function SettingsPanel() {
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS)
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    chrome.runtime.sendMessage({ type: 'GET_SETTINGS' }, (response) => {
      if (response?.type === 'SETTINGS_RESULT') {
        setSettings(response.settings)
      }
    })
  }, [])

  function updateSetting(partial: Partial<Settings>) {
    const updated = { ...settings, ...partial }
    setSettings(updated)
    chrome.runtime.sendMessage({ type: 'UPDATE_SETTINGS', settings: partial }, () => {
      setSaved(true)
      setTimeout(() => setSaved(false), 1500)
    })
  }

  function handleClearCache() {
    if (confirm('Clear all cached pages?')) {
      chrome.runtime.sendMessage({ type: 'CACHE_CLEAR' })
    }
  }

  return (
    <div className="space-y-3">
      <Field label="Proxy URL">
        <input
          type="url"
          className="w-full px-2 py-1 border rounded text-sm"
          placeholder="https://your-proxy.azurewebsites.net"
          value={settings.proxyBaseUrl}
          onChange={(e) => updateSetting({ proxyBaseUrl: e.target.value })}
        />
      </Field>

      <Field label={`TTL backstop (${Math.round(settings.ttlBackstopMs / 3600000)}h)`}>
        <input
          type="range"
          className="w-full"
          min={3600000}
          max={259200000}
          step={3600000}
          value={settings.ttlBackstopMs}
          onChange={(e) => updateSetting({ ttlBackstopMs: Number(e.target.value) })}
        />
      </Field>

      <Field label={`Max cache (${Math.round(settings.maxCacheSizeBytes / (1024 * 1024))} MB)`}>
        <input
          type="range"
          className="w-full"
          min={104857600}
          max={1073741824}
          step={104857600}
          value={settings.maxCacheSizeBytes}
          onChange={(e) => updateSetting({ maxCacheSizeBytes: Number(e.target.value) })}
        />
      </Field>

      <Field label="Enabled record types">
        <div className="grid grid-cols-2 gap-1">
          {CACHEABLE_RECORD_TYPES.map((type) => (
            <label key={type} className="flex items-center gap-1 text-xs">
              <input
                type="checkbox"
                checked={settings.enabledRecordTypes[type] ?? true}
                onChange={(e) =>
                  updateSetting({
                    enabledRecordTypes: {
                      ...settings.enabledRecordTypes,
                      [type]: e.target.checked,
                    },
                  })
                }
              />
              {type}
            </label>
          ))}
        </div>
      </Field>

      <div className="flex items-center justify-between pt-2 border-t">
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={settings.enabled}
            onChange={(e) => updateSetting({ enabled: e.target.checked })}
          />
          Extension enabled
        </label>
        <button
          onClick={handleClearCache}
          className="px-3 py-1 text-xs bg-red-50 text-red-700 rounded hover:bg-red-100"
        >
          Clear cache
        </button>
      </div>

      {saved && (
        <div className="text-xs text-green-600 text-center">Settings saved</div>
      )}
    </div>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="text-xs font-medium text-gray-600 mb-1">{label}</div>
      {children}
    </div>
  )
}
