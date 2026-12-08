import type { TripSummary } from '../analytics/stats'
import { totals, tripDurationMs } from '../analytics/stats'
import { distanceUnitLabel, metresToDistance, msToSpeed, speedUnitLabel, type DistanceUnit, type SpeedUnit } from '../units/units'
import { fmtDate, fmtDateTime } from './fmt'
import { formatDuration } from '../gps/format'

export interface ReportOptions {
  title: string
  rangeLabel: string
  distanceUnit: DistanceUnit
  speedUnit: SpeedUnit
}

/** Builds a PDF report fully on the device. jsPDF is loaded only when a report is requested. */
export async function buildReportPdf(trips: readonly TripSummary[], o: ReportOptions): Promise<ArrayBuffer> {
  const { jsPDF } = await import('jspdf')
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const du = distanceUnitLabel(o.distanceUnit)
  const su = speedUnitLabel(o.speedUnit)
  const dist = (m: number) => metresToDistance(m, o.distanceUnit).toFixed(2)
  const spd = (ms: number | null) => (ms == null ? '--' : String(Math.round(msToSpeed(ms, o.speedUnit))))
  const sorted = [...trips].sort((a, b) => a.startedAt - b.startedAt)
  const t = totals(sorted)

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(20)
  doc.text(o.title, 14, 20)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  doc.text(`${o.rangeLabel}   |   Generated ${fmtDateTime(Date.now())}`, 14, 27)

  doc.setFontSize(12)
  const summary = [
    `Trips: ${t.trips}`,
    `Distance: ${dist(t.distanceM)} ${du}`,
    `Moving time: ${formatDuration(t.movingMs)}`,
    `Max speed: ${spd(t.maxSpeedMs)} ${su}`,
    `Average speed: ${spd(t.avgSpeedMs)} ${su}`,
  ]
  summary.forEach((line, i) => doc.text(line, 14, 38 + i * 6))

  const cols = [14, 50, 70, 100, 130, 158]
  let y = 76
  const header = () => {
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(10)
    ;['Date', 'Vehicle', `Distance (${du})`, 'Time', `Avg (${su})`, `Max (${su})`].forEach((h, i) => doc.text(h, cols[i], y))
    doc.setLineWidth(0.3)
    doc.line(14, y + 2, 196, y + 2)
    doc.setFont('helvetica', 'normal')
    y += 8
  }
  header()
  if (sorted.length === 0) doc.text('No trips in this period.', 14, y)
  for (const trip of sorted) {
    if (y > 280) {
      doc.addPage()
      y = 20
      header()
    }
    const cells = [fmtDate(trip.startedAt), trip.profile === 'bike' ? 'Bike' : 'Car', dist(trip.distanceM), formatDuration(tripDurationMs(trip)), spd(trip.avgSpeedMs), spd(trip.maxSpeedMs)]
    cells.forEach((c, i) => doc.text(c, cols[i], y))
    y += 7
  }
  doc.setFontSize(8)
  doc.text('Created by SpeedX Pro. All data stays on your device.', 14, 291)
  return doc.output('arraybuffer')
}
