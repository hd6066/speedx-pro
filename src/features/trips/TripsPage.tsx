import { PageShell, EmptyState } from '../../ui/PageShell'

export default function TripsPage() {
  return (
    <PageShell title="Trips" subtitle="Recorded drives">
      <EmptyState title="Koi trip nahi" text="Trip recording Phase 6 mein aayegi. Saved trips yahan list honge." />
    </PageShell>
  )
}
