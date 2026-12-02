import { expect, test } from 'claude-code/testing'

import { EMPTY, LINGER_MS, finish, join, setModel, settle } from './hooks/crew'
import { modelBadge, svgOf, terminalRows } from './hooks/sprites'

const BAND = {
  plugin: 'agent-hopser',
  component: 'AbovePrompt',
  props: {
    hasSurvey: false,
    isCollapsed: false,
    isWorking: true,
    maxRows: 20,
    bodyColumns: 100,
    scroll: { offset: 0, bodyRows: 19 },
    view: {},
  },
} as const

const ONE = { id: 'a1', label: 'Code <suchen>', type: 'Explore' }

test('ein Männchen kommt, jubelt und geht', () => {
  const started = join(EMPTY, ONE)
  expect(started.buddies.length).toBe(1)
  expect(settle(started, [], 0)).toBe(started)

  const done = finish(started, 'a1', 'done', 1000)
  expect(done.buddies[0]?.status).toBe('done')
  expect(settle(done, [], 1000 + LINGER_MS).buddies.length).toBe(0)
})

test('jeder Agent bekommt eine eigene Variation', () => {
  const two = join(join(EMPTY, ONE), { ...ONE, id: 'a2' })
  const [a, b] = two.buddies
  expect(svgOf(a!) === svgOf(b!)).toBe(false)
  expect(svgOf(a!).includes('<suchen>')).toBe(false)
  expect(terminalRows(a!, 0).join('\n') === terminalRows(a!, 1).join('\n')).toBe(
    false,
  )
})

test('das Modell erscheint als Familienname', () => {
  expect(modelBadge('claude-haiku-5-5')?.name).toBe('Haiku')
  expect(modelBadge('sonnet')?.name).toBe('Sonnet')
  expect(modelBadge(null)).toBe(null)

  const unnamed = join(EMPTY, ONE)
  const named = join(unnamed, { ...ONE, model: 'claude-opus-5-5' })
  expect(svgOf(named.buddies[0]!).includes('>Opus<')).toBe(true)
  expect(setModel(named, 'a1', 'claude-opus-5-5')).toBe(named)
})

test('beim Spawn erscheint ein Männchen auf jeder Oberfläche', async ($, on) => {
  on('agent.spawn', () => ({ model: 'claude-haiku-5-5', agentId: 'a1' }))

  await $.agent.spawn({ prompt: 'p', description: 'Code suchen' })

  for (const surface of ['desktop', 'vscode', 'mobile'] as const) {
    const ui = await $.ui.mount({ ...BAND, surface })
    expect((await ui.find({ type: 'Svg' })) === undefined).toBe(false)
    await ui.unmount()
  }

  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
  const label = await ui.find({ type: 'Text', text: /Code such/ })
  expect(label === undefined).toBe(false)
  const model = await ui.find({ type: 'Text', text: /Haiku/ })
  expect(model === undefined).toBe(false)
  await ui.unmount()
})
