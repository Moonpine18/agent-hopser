export type Buddy = {
  id: string
  label: string
  type: string
  /** Modell-ID oder Alias; null, solange keins bekannt ist. */
  model: string | null
  /** Bestimmt Farbe, Accessoire und Hüpf-Rhythmus. */
  variant: number
  /** Fester Platz auf der Wiese: der niedrigste, der beim Kommen frei war. */
  slot: number
  status: 'running' | 'done' | 'failed'
  /** Wann das Männchen dazukam; hält die Animation beim Neuzeichnen im Takt. */
  joinedAt: number
  /** Wann der Agent fertig wurde; null solange er läuft. */
  endedAt: number | null
  /** Schon einmal in `$.agent.list()` gesehen. */
  isListed: boolean
  /** Nur für Demo-Männchen: wann sie fertig werden. */
  demoUntil: number | null
}

export type Crew = {
  buddies: Buddy[]
  nextVariant: number
  /**
   * Plätze, die seit der letzten leeren Wiese gebraucht wurden. Schrumpft erst,
   * wenn alle weg sind, damit beim Gehen niemand verrutscht.
   */
  spread: number
}

/** Spielwiese oder die kleine Reihe. */
export type View = 'wiese' | 'klein'

declare module 'claude-code' {
  interface PluginState {
    'agent-hopser': { crew: Crew; frame: number; isHidden: boolean; view: View }
  }
}
