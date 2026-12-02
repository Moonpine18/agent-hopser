import { expect, mock, test } from 'claude-code/testing'

import { EMPTY, LINGER_MS, finish, join, setModel, settle } from './hooks/crew'
import { daytimeOf, meadowOf, strollOf } from './hooks/meadow'
import { modelBadge, svgOf, terminalRows, wrap } from './hooks/sprites'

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
  const started = join(EMPTY, ONE, 0)
  expect(started.buddies.length).toBe(1)
  expect(settle(started, [], 0)).toBe(started)

  const done = finish(started, 'a1', 'done', 1000)
  expect(done.buddies[0]?.status).toBe('done')
  expect(settle(done, [], 1000 + LINGER_MS).buddies.length).toBe(0)
})

test('jeder Agent bekommt eine eigene Variation', () => {
  const two = join(join(EMPTY, ONE, 0), { ...ONE, id: 'a2' }, 0)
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

  const unnamed = join(EMPTY, ONE, 0)
  const named = join(unnamed, { ...ONE, model: 'claude-opus-5-5' }, 0)
  expect(svgOf(named.buddies[0]!).includes('>Opus<')).toBe(true)
  expect(setModel(named, 'a1', 'claude-opus-5-5')).toBe(named)
})

test('Plätze bleiben beim Gehen stehen und werden neu vergeben', () => {
  const three = ['a', 'b', 'c'].reduce(
    (all, id) => join(all, { ...ONE, id }, 0),
    EMPTY,
  )
  expect(three.buddies.map(b => b.slot).join()).toBe('0,1,2')

  const gone = settle(finish(three, 'b', 'done', 0), [], LINGER_MS)
  expect(gone.buddies.map(b => b.slot).join()).toBe('0,2')
  expect(gone.spread).toBe(3)
  expect(join(gone, { ...ONE, id: 'd' }, 0).buddies.at(-1)?.slot).toBe(1)

  const empty = settle(
    finish(finish(gone, 'a', 'done', 0), 'c', 'failed', 0),
    [],
    LINGER_MS,
  )
  expect(empty.spread).toBe(0)
})

test('die Wiese läuft beim Neuzeichnen im Takt weiter', () => {
  const one = join(EMPTY, ONE, 1000)
  const day = meadowOf(one, { columns: 100, now: 5000, hour: 12 })
  const night = meadowOf(one, { columns: 100, now: 5000, hour: 23 })

  // Die Breite folgt dem Platz; ohne viewBox wird beim Kürzen nichts gestaucht.
  expect(day.width).toBe(840)
  expect(meadowOf(one, { columns: 140, now: 5000, hour: 12 }).width).toBe(1176)
  expect(day.source.includes('width="100%" height="158"')).toBe(true)
  expect(day.source.includes('viewBox')).toBe(false)
  expect(day.source.includes('<suchen>')).toBe(false)
  // Vier Sekunden nach dem Kommen: so weit ist auch das Hereinfallen.
  expect(day.source.includes('drop .8s -4s')).toBe(true)
  expect(night.source.includes('class="twinkle"')).toBe(true)
  expect(day.source.includes('class="twinkle"')).toBe(false)
  expect(daytimeOf(18)).toBe('daemmerung')
  expect(strollOf(0, 0, 40).x).toBe(strollOf(0, strollOf(0, 0, 40).period, 40).x)

  const done = meadowOf(finish(one, 'a1', 'done', 4000), {
    columns: 100,
    now: 5000,
    hour: 12,
  })
  expect(done.source.includes('animation:c0 1.8s -1s')).toBe(true)
})

test('lange Texte brechen an Wortgrenzen um', () => {
  expect(wrap('Tests laufen', 28, 2).join('|')).toBe('Tests laufen')
  expect(wrap('Sicherheit der Remote-Events prüfen', 20, 2).join('|')).toBe(
    'Sicherheit der|Remote-Events prüfen',
  )
  expect(wrap('eins zwei drei vier fünf sechs', 10, 2).join('|')).toBe(
    'eins zwei|drei vier…',
  )
  expect(wrap('Donaudampfschifffahrt', 8, 2).join('|')).toBe('Donaudam|pfschif…')
})

test('Schilder stehen fest, die Karte beim Drüberfahren zeigt alles', () => {
  const label =
    'Sicherheit aller Remote-Events im Spiel prüfen und jede Lücke mit einem Vorschlag auflisten'
  const long = join(EMPTY, { ...ONE, label, model: 'claude-sonnet-5-5' }, 0)
  const { source } = meadowOf(long, { columns: 60, now: 5000, hour: 12 })
  const sign = source.slice(source.indexOf('class="sign"'), source.indexOf('class="tip"'))
  const card = source.slice(source.indexOf('class="card"'))

  // Das Schild hat zwei Zeilen und kürzt, was nicht passt.
  expect(sign.includes('>Sicherheit aller<')).toBe(false)
  expect(sign.includes('…<')).toBe(true)
  // Die Karte enthält jedes Wort.
  for (const word of label.split(' ')) {
    expect(card.includes(word)).toBe(true)
  }
  expect(card.includes('…')).toBe(false)
  expect(card.includes('arbeitet')).toBe(true)
  expect(source.includes('.tip:hover .card{visibility:visible;')).toBe(true)
  // Das Schild läuft nicht mit: es steht außerhalb der Lauf-Animation.
  expect(source.indexOf('class="sign"') < source.indexOf('animation:w0 ')).toBe(true)
})

const crowd = (count: number) =>
  Array.from({ length: count }, (_, i) => `n${i}`).reduce(
    (all, id) => join(all, { ...ONE, id }, 0),
    EMPTY,
  )

const signsOf = (source: string) => source.split('class="sign"').length - 1

test('wer rechts außerhalb sitzt, rückt auf eine freie Bahn nach', () => {
  // [Spalten, Agenten, die ersten so vielen sind fertig und weg]
  for (const [columns, count, gone] of [
    [34, 5, 3],
    [112, 12, 9],
  ] as const) {
    let all = crowd(count)

    for (let i = 0; i < gone; i += 1) {
      all = finish(all, `n${i}`, 'done', 0)
    }

    const left = settle(all, [], LINGER_MS)
    const { source } = meadowOf(left, { columns, now: LINGER_MS, hour: 12 })

    expect(signsOf(source)).toBe(count - gone)
    expect(source.includes('>+')).toBe(false)
    // Jeder hat eine eigene Bahn, also auch eine eigene Maus-Fläche.
    const lanes = [...source.matchAll(/class="tip"><rect x="([\d.]+)%"/g)]
    expect(new Set(lanes.map(m => m[1])).size).toBe(count - gone)
  }

  // Sind wirklich alle Bahnen belegt, zählt „+n“ den Rest.
  const { source } = meadowOf(crowd(5), { columns: 34, now: 0, hour: 12 })
  expect(signsOf(source)).toBe(3)
  expect(source.includes('>+2<')).toBe(true)
})

test('die Kopfzeile der Karte passt auch auf eine schmale Wiese', () => {
  const type = 'claude-security:scan-component-researcher'
  const one = join(EMPTY, { ...ONE, type, model: 'claude-sonnet-5-5' }, 0)
  const headOf = (columns: number) =>
    meadowOf(one, { columns, now: 0, hour: 12 }).source.match(
      /<text x="50%" y="22"[^>]*>([^<]*)</,
    )![1]!

  // 288 Pixel fassen höchstens 40 Zeichen; gekürzt wird hinten, an der Art.
  const narrow = headOf(34).replace(/&#\d+;/g, '_')
  expect(narrow.length <= 40).toBe(true)
  expect(narrow.startsWith('Sonnet · arbeitet · claude-')).toBe(true)
  expect(headOf(112).endsWith(type)).toBe(true)
})

test('das Modell aus der Agentenliste wird übernommen', () => {
  const listed = {
    id: 'l1',
    type: 'Explore',
    description: 'Code suchen',
    status: 'running',
    model: 'claude-haiku-5-5',
  } as never

  expect(settle(EMPTY, [listed], 0).buddies[0]?.model).toBe('claude-haiku-5-5')
  // Auch wenn das Männchen schon da ist, aber noch kein Modell hat.
  const early = join(EMPTY, { ...ONE, id: 'l1' }, 0)
  expect(settle(early, [listed], 0).buddies[0]?.model).toBe('claude-haiku-5-5')
})

test('Steuerzeichen kommen nicht ins SVG', () => {
  const dirty = join(EMPTY, { ...ONE, label: 'a\u001bb\u0007c\uD800d' }, 0)

  for (const source of [
    meadowOf(dirty, { columns: 100, now: 0, hour: 12 }).source,
    svgOf(dirty.buddies[0]!),
  ]) {
    expect(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]|\p{Surrogate}/u.test(source)).toBe(false)
    expect(source.includes('>abcd<')).toBe(true)
  }
})

test('auch eine volle Wiese passt in ein Bild', () => {
  let full = EMPTY

  for (let i = 0; i < 30; i += 1) {
    full = join(full, { ...ONE, id: `n${i}`, model: 'claude-sonnet-5-5' }, 0)
  }

  // Alle fertig: mit Konfetti ist das Bild am größten.
  for (const b of full.buddies) {
    full = finish(full, b.id, 'done', 50)
  }

  const meadow = meadowOf(full, { columns: 400, now: 100, hour: 23 })
  expect(meadow.source.length < 131072).toBe(true)
  expect(meadow.source.includes('>+18<')).toBe(true)
})

test('beim Spawn erscheint ein Männchen auf jeder Oberfläche', async ($, on) => {
  mock.clock(on, { now: 1000 })
  on('agent.spawn', () => ({ model: 'claude-haiku-5-5', agentId: 'a1' }))

  await $.agent.spawn({ prompt: 'p', description: 'Code suchen' })

  for (const surface of ['desktop', 'vscode', 'mobile'] as const) {
    const ui = await $.ui.mount({ ...BAND, surface })
    const svg = await ui.find({ type: 'Svg' })
    expect(String(svg?.props.alt).startsWith('Spielwiese')).toBe(true)
    // Nur so reagiert das Bild auf die Maus.
    expect(svg?.props.isInteractive).toBe(true)
    await ui.unmount()
  }

  await $.command.run({ command: 'maennchen', args: 'klein' })
  const small = await $.ui.mount({ ...BAND, surface: 'desktop' })
  const one = await small.find({ type: 'Svg' })
  expect(String(one?.props.alt).startsWith('Subagent')).toBe(true)
  await small.unmount()

  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
  const label = await ui.find({ type: 'Text', text: /Code such/ })
  expect(label === undefined).toBe(false)
  const model = await ui.find({ type: 'Text', text: /Haiku/ })
  expect(model === undefined).toBe(false)
  await ui.unmount()
})
