import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

import { EMPTY, finish, join, setModel, settle } from './crew'
import { meadowOf } from './meadow'
import {
  SVG_HEIGHT,
  SVG_WIDTH,
  TERMINAL_WIDTH,
  colorOf,
  modelBadge,
  svgOf,
  terminalLabel,
  terminalModel,
  terminalRows,
} from './sprites'

const crew = atom({ plugin: 'agent-hopser', key: 'crew' } as const, EMPTY, {
  shape: 'crew-3',
})
const frame = atom({ plugin: 'agent-hopser', key: 'frame' } as const, 0)
const isHidden = atom({ plugin: 'agent-hopser', key: 'isHidden' } as const, false)
const view = atom(
  { plugin: 'agent-hopser', key: 'view' } as const,
  'wiese' as 'wiese' | 'klein',
)

const TICK_MS = 300
/** Jeden wievielten Tick die Agentenliste der Engine abgefragt wird. */
const TICKS_PER_CHECK = 3
/** Breite eines Männchens in Zeichenzellen auf Desktop und Co. */
const CELLS_PER_SVG = 11

const DEMO = [
  { label: 'Code suchen', type: 'demo', model: 'haiku', ms: 35000 },
  {
    label: 'Tests für den Datenspeicher schreiben und ausführen',
    type: 'demo',
    model: 'sonnet',
    ms: 55000,
  },
  {
    label: 'Plan für den Umbau der Speicherlogik ausarbeiten',
    type: 'demo',
    model: 'opus',
    ms: 45000,
  },
  { label: 'Doku lesen', type: 'demo', model: 'haiku', ms: 60000 },
  {
    label:
      'Sicherheit aller Remote-Events im Spiel prüfen, Lücken auflisten und für jede Stelle eine Behebung vorschlagen',
    type: 'demo-fail',
    model: 'fable',
    ms: 50000,
  },
]

export const register: Register = on => {
  let ticks = 0
  let isBusy = false

  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'maennchen',
      description: 'Subagent-Männchen: Demo, "wiese", "klein", "aus" oder "an"',
    })

    const tick = async () => {
      ticks += 1
      const now = await $.clock.now()
      const before = await read($, crew)

      // Nur das Terminal liest `frame`; Desktop animiert im SVG selbst.
      if (before.buddies.some(b => b.status === 'running')) {
        await update($, frame, n => n + 1)
      }

      if (ticks % TICKS_PER_CHECK !== 0) {
        return
      }

      const agents = await $.agent.list()

      if (settle(before, agents, now) !== before) {
        await update($, crew, c => settle(c, agents, now))
      }
    }

    $.clock.every(TICK_MS, () => {
      if (isBusy) {
        return
      }

      isBusy = true
      void tick()
        .catch(() => {})
        .finally(() => {
          isBusy = false
        })
    })

    return next(e)
  })

  on('command.run', { command: 'maennchen' }, async ($, e) => {
    const word = e.args.trim().toLowerCase()

    if (word === 'aus') {
      await update($, isHidden, () => true)

      return { text: 'Männchen ausgeblendet. "/maennchen an" holt sie zurück.' }
    }

    await update($, isHidden, () => false)

    if (word === 'an') {
      return { text: 'Männchen sind wieder da, sobald Subagenten arbeiten.' }
    }

    if (word === 'wiese' || word === 'klein') {
      await update($, view, () => word)

      return {
        text:
          word === 'wiese'
            ? 'Spielwiese an. "/maennchen" zeigt eine Demo.'
            : 'Kleine Ansicht an. "/maennchen wiese" holt die Spielwiese zurück.',
      }
    }

    const now = await $.clock.now()
    await update($, crew, c =>
      DEMO.reduce(
        (all, one, i) =>
          join(
            all,
            {
              id: `demo-${now}-${i}`,
              label: one.label,
              type: one.type,
              model: one.model,
            },
            now,
            { demoUntil: now + one.ms },
          ),
        c,
      ),
    )

    return { text: 'Demo gestartet: fünf Männchen toben über der Eingabezeile.' }
  })

  on('agent.spawn', async ($, e, next) => {
    const started = await next(e)
    const id = started.agentId

    if (id !== undefined) {
      const now = await $.clock.now()
      await update($, crew, c =>
        join(
          c,
          {
            id,
            label: e.description || e.subagentType,
            type: e.subagentType,
            model: started.model,
          },
          now,
        ),
      )
    }

    return started
  })

  // Jede Modellanfrage eines Subagenten nennt sein aktuelles Modell: das gilt
  // auch für Agenten, deren Start die Mod verpasst hat, und nach einem Fallback.
  on('turn.step', async function* ($, e, next) {
    const id = e.agentId

    if (id !== undefined) {
      const before = await read($, crew)

      if (setModel(before, id, e.model) !== before) {
        await update($, crew, c => setModel(c, id, e.model))
      }
    }

    return yield* next(e)
  })

  on('turn.complete', async ($, e, next) => {
    const id = e.agentId

    if (id !== undefined) {
      const now = await $.clock.now()
      const status = e.reason === 'answer' ? 'done' : 'failed'
      await update($, crew, c => finish(c, id, status, now))
    }

    return next(e)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const all = await read($, crew)
    const { buddies } = all

    if (e.props.hasSurvey || buddies.length === 0 || (await read($, isHidden))) {
      return next(e)
    }

    const columns = e.props.bodyColumns

    if (e.surface === 'terminal') {
      const { Box, Text } = $.ui.resolve(e)
      const step = await read($, frame)
      const room = Math.max(1, Math.floor((columns - 5) / TERMINAL_WIDTH))
      const shown = buddies.slice(0, room)
      const rest = buddies.length - shown.length

      // Zu wenig Platz für ganze Figuren: eine Zeile mit Mini-Köpfen.
      if (e.props.maxRows < 7) {
        return (
          <Box flexDirection="row">
            {shown.map(b => (
              <Text color={colorOf(b.variant)}>
                {(step + b.variant) % 2 === 0 ? '▛▜ ' : '▙▟ '}
              </Text>
            ))}
            <Text dimColor>{buddies.length} Agenten</Text>
          </Box>
        )
      }

      return (
        <Box flexDirection="row">
          {shown.map(b => (
            <Box flexDirection="column" width={TERMINAL_WIDTH}>
              {terminalRows(b, step).map(row => (
                <Text color={b.status === 'failed' ? '#8d8d8d' : colorOf(b.variant)}>
                  {row}
                </Text>
              ))}
              <Text dimColor>{terminalLabel(b)}</Text>
              <Text color={modelBadge(b.model)?.color}>
                {terminalModel(modelBadge(b.model)?.name ?? '')}
              </Text>
            </Box>
          ))}
          {rest > 0 && <Text dimColor>+{rest}</Text>}
        </Box>
      )
    }

    const { Box, Svg, Text } = $.ui.resolve(e)

    if ((await read($, view)) === 'wiese') {
      const now = await $.clock.now()
      const meadow = meadowOf(all, { columns, now, hour: new Date(now).getHours() })

      return (
        <Box key="wiese">
          <Svg
            source={meadow.source}
            alt={meadow.alt}
            width={meadow.width}
            height={meadow.height}
            isInteractive
          />
        </Box>
      )
    }

    const room = Math.max(1, Math.floor(columns / CELLS_PER_SVG)) * 2
    const shown = buddies.slice(0, room)
    const rest = buddies.length - shown.length

    return (
      <Box flexDirection="row" flexWrap="wrap" alignItems="flex-end">
        {shown.map(b => (
          <Box key={b.id}>
            <Svg
              source={svgOf(b)}
              alt={`Subagent ${b.label} (${modelBadge(b.model)?.name ?? 'Modell unbekannt'}): ${b.status}`}
              width={SVG_WIDTH}
              height={SVG_HEIGHT}
            />
          </Box>
        ))}
        {rest > 0 && <Text dimColor>+{rest}</Text>}
      </Box>
    )
  })
}
