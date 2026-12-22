import { useState } from 'react'
import { SettingsProvider } from './store/settings'
import { BottomNav, type TabId } from './ui/BottomNav'
import HomePage from './features/home/HomePage'
import TripsPage from './features/trips/TripsPage'
import AnalyticsPage from './features/analytics/AnalyticsPage'
import ToolsPage from './features/tools/ToolsPage'
import SettingsPage from './features/settings/SettingsPage'
import { Hud } from './features/hud/Hud'
import { useHudOpen } from './store/ui'

const PAGES: Record<TabId, () => React.JSX.Element> = {
  home: HomePage,
  trips: TripsPage,
  analytics: AnalyticsPage,
  tools: ToolsPage,
  settings: SettingsPage,
}

function Shell() {
  const [tab, setTab] = useState<TabId>('home')
  const hudOpen = useHudOpen()
  const Page = PAGES[tab]
  return (
    <>
      <div className="app">
        <main className="app-main"><Page /></main>
        <BottomNav active={tab} onChange={setTab} />
      </div>
      {hudOpen && <Hud />}
    </>
  )
}

export default function App() {
  return (
    <SettingsProvider>
      <Shell />
    </SettingsProvider>
  )
}
