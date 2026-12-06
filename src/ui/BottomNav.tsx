import type { ReactNode } from 'react'
import { HomeIcon, TripsIcon, AnalyticsIcon, ToolsIcon, SettingsIcon } from './Icons'

export type TabId = 'home' | 'trips' | 'analytics' | 'tools' | 'settings'

const TABS: { id: TabId; label: string; icon: ReactNode }[] = [
  { id: 'home', label: 'Home', icon: <HomeIcon /> },
  { id: 'trips', label: 'Trips', icon: <TripsIcon /> },
  { id: 'analytics', label: 'Analytics', icon: <AnalyticsIcon /> },
  { id: 'tools', label: 'Tools', icon: <ToolsIcon /> },
  { id: 'settings', label: 'Settings', icon: <SettingsIcon /> },
]

export function BottomNav({ active, onChange }: { active: TabId; onChange: (t: TabId) => void }) {
  return (
    <nav className="bottom-nav" aria-label="Main navigation">
      {TABS.map((t) => (
        <button key={t.id} className={t.id === active ? 'nav-item active' : 'nav-item'}
          aria-current={t.id === active ? 'page' : undefined} onClick={() => onChange(t.id)}>
          {t.icon}
          <span>{t.label}</span>
        </button>
      ))}
    </nav>
  )
}
