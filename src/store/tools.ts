import { useSyncExternalStore } from 'react'
import { gpsEngine } from '../core/gps/engine'
import { AltitudeTracker, type AltitudeStats } from '../core/gps/altitude'
import { LiveRoute, type LatLng } from '../core/gps/liveRoute'
import { FixStats, POOR_ACCURACY_M, type FixStatsView } from '../core/gps/fixstats'
import type { GpsFix } from '../core/gps/types'

export interface ToolsView {
  altitude: AltitudeStats
  route: LatLng[]
  routeLengthM: number
  fixes: FixStatsView
}

const ALTITUDE_MAX_ACCURACY_M = 30

class ToolsStore {
  private altitude = new AltitudeTracker()
  private route = new LiveRoute()
  private fixStats = new FixStats()
  private listeners = new Set<() => void>()
  private view: ToolsView = this.build()

  constructor() {
    gpsEngine.subscribeFix((fix) => this.onFix(fix))
  }

  subscribe = (l: () => void): (() => void) => {
    this.listeners.add(l)
    return () => this.listeners.delete(l)
  }

  getView = (): ToolsView => this.view

  private build(): ToolsView {
    return { altitude: this.altitude.stats(), route: this.route.points().slice(), routeLengthM: this.route.lengthM(), fixes: this.fixStats.view() }
  }

  private emit(): void {
    this.view = this.build()
    this.listeners.forEach((l) => l())
  }

  private onFix(fix: GpsFix): void {
    this.fixStats.record(fix.timestamp, fix.accuracy, Date.now())
    const goodPlace = Number.isFinite(fix.lat) && Number.isFinite(fix.lng) && !(fix.lat === 0 && fix.lng === 0) && fix.accuracy <= POOR_ACCURACY_M
    if (goodPlace) this.route.add(fix.lat, fix.lng)
    if (fix.altitude != null && fix.accuracy <= ALTITUDE_MAX_ACCURACY_M) this.altitude.feed(fix.altitude)
    this.emit()
  }

  resetAltitude(): void { this.altitude.reset(); this.emit() }
  clearRoute(): void { this.route.clear(); this.emit() }
  resetDiagnostics(): void { this.fixStats.reset(); this.emit() }
}

export const toolsStore = new ToolsStore()

export function useToolsView(): ToolsView {
  return useSyncExternalStore(toolsStore.subscribe, toolsStore.getView)
}
