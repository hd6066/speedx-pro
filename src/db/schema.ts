import Dexie, { type EntityTable } from 'dexie'
import type { Trip } from '../core/trip/types'

export interface SettingRow {
  key: string
  value: unknown
}

class SpeedXDb extends Dexie {
  trips!: EntityTable<Trip, 'id'>
  settings!: EntityTable<SettingRow, 'key'>

  constructor() {
    super('speedx-pro')
    this.version(1).stores({
      trips: '++id, startedAt, profile',
      settings: 'key',
    })
  }
}

export const db = new SpeedXDb()
