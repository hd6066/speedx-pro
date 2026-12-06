export type GaugeStyle = 'needle' | 'arc' | 'segment'

export interface ThemeDef {
  id: string
  name: string
  swatch: string
  gaugeStyle: GaugeStyle
}

/** Colours/typography live in index.css under [data-theme]. Gauge style is chosen here. */
export const THEMES: ThemeDef[] = [
  { id: 'neon-blue', name: 'Neon Blue', swatch: '#00e5ff', gaugeStyle: 'arc' },
  { id: 'luxury-gold', name: 'Luxury Gold', swatch: '#f5c542', gaugeStyle: 'needle' },
  { id: 'sport-red', name: 'Sport Red', swatch: '#ff2a2a', gaugeStyle: 'segment' },
  { id: 'minimal-white', name: 'Minimal White', swatch: '#f2f2f4', gaugeStyle: 'needle' },
]

export const DEFAULT_THEME_ID = 'neon-blue'

export function getTheme(id: string): ThemeDef {
  return THEMES.find((t) => t.id === id) ?? THEMES[0]
}
