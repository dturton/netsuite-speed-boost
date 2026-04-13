import { useState } from 'react'
import MetricsPanel from './MetricsPanel'
import SettingsPanel from './SettingsPanel'

type Tab = 'metrics' | 'settings'

export default function App() {
  const [tab, setTab] = useState<Tab>('metrics')

  return (
    <div className="w-80 bg-white">
      <div className="px-4 pt-3 pb-2 border-b">
        <h1 className="text-base font-bold text-gray-900 flex items-center gap-1.5">
          <span>⚡</span> SuiteBoost
        </h1>
        <p className="text-xs text-gray-400 mt-0.5">Instant NetSuite page loads</p>
      </div>

      <div className="flex border-b">
        <TabButton active={tab === 'metrics'} onClick={() => setTab('metrics')}>
          Metrics
        </TabButton>
        <TabButton active={tab === 'settings'} onClick={() => setTab('settings')}>
          Settings
        </TabButton>
      </div>

      <div className="p-3">
        {tab === 'metrics' ? <MetricsPanel /> : <SettingsPanel />}
      </div>
    </div>
  )
}

function TabButton({
  active,
  onClick,
  children,
}: {
  active: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      onClick={onClick}
      className={`flex-1 py-2 text-xs font-medium transition-colors ${
        active
          ? 'text-blue-600 border-b-2 border-blue-600'
          : 'text-gray-400 hover:text-gray-600'
      }`}
    >
      {children}
    </button>
  )
}
