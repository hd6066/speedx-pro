import { PageShell, EmptyState } from '../../ui/PageShell'

export default function AnalyticsPage() {
  return (
    <PageShell title="Analytics" subtitle="Daily, weekly, monthly stats">
      <EmptyState title="Abhi data nahi" text="Trips record hone ke baad charts aur reports Phase 7 mein yahan dikhenge." />
    </PageShell>
  )
}
