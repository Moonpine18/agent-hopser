export type Buddy = {
  id: string
  label: string
  type: string
  /** Modell-ID oder Alias; null, solange keins bekannt ist. */
  model: string | null
  /** Bestimmt Farbe, Accessoire und Hüpf-Rhythmus. */
  variant: number
  status: 'running' | 'done' | 'failed'
  /** Wann der Agent fertig wurde; null solange er läuft. */
  endedAt: number | null
  /** Schon einmal in `$.agent.list()` gesehen. */
  isListed: boolean
  /** Nur für Demo-Männchen: wann sie fertig werden. */
  demoUntil: number | null
}

export type Crew = { buddies: Buddy[]; nextVariant: number }

declare module 'claude-code' {
  interface PluginState {
    'agent-hopser': { crew: Crew; frame: number; isHidden: boolean }
  }
}
