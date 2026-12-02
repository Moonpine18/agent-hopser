/**
 * Die Spielwiese: ein einziges breites SVG in Pixeloptik.
 *
 * Wie breit eine Zeichenzelle in Pixeln ist, verrät die Engine nicht, die
 * Bildbreite ist also geschätzt. Das SVG selbst ist 100 % breit, hat keine
 * viewBox und setzt alles Waagerechte in Prozent: Kürzt die Oberfläche das Bild
 * auf ihren Platz, rückt die Wiese zusammen, statt gestaucht zu werden.
 *
 * Alle Animationen bekommen als negative Verzögerung die Zeit, die schon
 * vergangen ist. So läuft jede an derselben Stelle weiter, wenn das Bild neu
 * gezeichnet wird.
 */
import type { Buddy, Crew } from '../types'
import {
  badgeOf,
  colorOf,
  escape,
  hopSeconds,
  modelBadge,
  partsOf,
  rect,
  shorten,
  tiltOf,
  wrap,
} from './sprites'

export const MEADOW_HEIGHT = 158
/** Hier stehen die Füße. */
const GROUND = 108
/** So viel Platz braucht eine Figur links und rechts von ihrer Mitte. */
const FIGURE_HALF = 28
/** Länger wird keine Zeile auf einem Schild, auch wenn Platz wäre. */
const SIGN_ROOM_MAX = 34
const STATUS_WORDS = { running: 'arbeitet', done: 'fertig', failed: 'gescheitert' }
/** Länger bleibt eine Karte nicht stehen. */
const CARD_SECONDS = 20
const LANE_MIN = 96
const LANES_MAX = 12
/** Geschätzte Pixel je Zeichenzelle auf dem Desktop. */
const CELL = 8.4
/** Weiter läuft keiner von seiner Bahnmitte weg. */
const REACH_MAX = 72
/** Pixel pro Sekunde beim Herumlaufen. */
const SPEED = 22

export type Daytime = 'tag' | 'daemmerung' | 'nacht'

export const daytimeOf = (hour: number): Daytime =>
  hour >= 7 && hour < 17 ? 'tag' : hour >= 6 && hour < 19 ? 'daemmerung' : 'nacht'

const PALETTES = {
  tag: {
    sky: ['#6fb7ee', '#87c6f2', '#a2d5f5', '#c2e6f8'],
    hill: '#93cf8e',
    leaf: '#35864a',
    leafLight: '#4aa65a',
    trunk: '#7a5232',
    grass: '#68b34c',
    grassTop: '#93d768',
    speck: '#539b3d',
    dirt: '#8a5f3c',
    cloud: '#ffffff',
  },
  daemmerung: {
    sky: ['#4b3f7c', '#8a568b', '#d7736c', '#f4ad68'],
    hill: '#746a72',
    leaf: '#2f5f45',
    leafLight: '#42754f',
    trunk: '#5a3b29',
    grass: '#588c45',
    grassTop: '#79a957',
    speck: '#477438',
    dirt: '#6a4733',
    cloud: '#f8c4b0',
  },
  nacht: {
    sky: ['#0d112b', '#141a3d', '#1c2550', '#273264'],
    hill: '#1d3a45',
    leaf: '#17402f',
    leafLight: '#22513c',
    trunk: '#38291f',
    grass: '#2b5743',
    grassTop: '#3d7456',
    speck: '#224636',
    dirt: '#3a2c2a',
    cloud: '#46517e',
  },
} as const

type Palette = (typeof PALETTES)[Daytime]

const CONFETTI = ['#ff5d73', '#ffd23f', '#4cd97b', '#4fb8ff', '#c58bff']

const n = (value: number) => Math.round(value * 100) / 100

const snap = (value: number) => Math.round(value / 4) * 4

/** Setzt Pixelzeug, das um x=0 gezeichnet ist, an eine Stelle in Prozent. */
const at = (percent: number, content: string) =>
  `<svg x="${n(percent)}%" overflow="visible">${content}</svg>`

const strip = (y: number, height: number, fill: string) =>
  `<rect y="${y}" width="100%" height="${height}" fill="${fill}"/>`

/** Rundes Ding aus 4er-Pixelzeilen. */
function disk(cx: number, cy: number, radius: number, fill: string): string {
  let out = ''

  for (let y = -radius; y < radius; y += 4) {
    const half = snap(Math.sqrt(Math.max(0, radius ** 2 - (y + 2) ** 2)))
    out += rect(cx - half, cy + y, half * 2, 4, fill)
  }

  return out
}

function hill(cx: number, half: number, height: number, fill: string): string {
  let out = ''

  for (let y = 0; y < height; y += 4) {
    const w = snap(half * Math.sqrt(1 - (y / height) ** 2))
    out += rect(cx - w, GROUND - 8 - y, w * 2, 4, fill)
  }

  return out
}

const roundTree = (x: number, p: Palette) =>
  rect(x - 3, GROUND - 26, 6, 24, p.trunk) +
  rect(x - 14, GROUND - 46, 28, 22, p.leaf) +
  rect(x - 18, GROUND - 40, 36, 10, p.leaf) +
  rect(x - 8, GROUND - 52, 16, 6, p.leaf) +
  rect(x - 10, GROUND - 44, 8, 6, p.leafLight) +
  rect(x - 4, GROUND - 50, 8, 4, p.leafLight)

const pine = (x: number, p: Palette) =>
  rect(x - 2, GROUND - 12, 4, 10, p.trunk) +
  rect(x - 14, GROUND - 20, 28, 8, p.leaf) +
  rect(x - 11, GROUND - 28, 22, 8, p.leaf) +
  rect(x - 8, GROUND - 36, 16, 8, p.leaf) +
  rect(x - 5, GROUND - 44, 10, 8, p.leaf) +
  rect(x - 2, GROUND - 48, 4, 4, p.leaf) +
  rect(x - 8, GROUND - 20, 6, 4, p.leafLight) +
  rect(x - 5, GROUND - 36, 4, 4, p.leafLight)

const mushroom = (x: number, cap: string) =>
  rect(x - 2, GROUND - 7, 5, 7, '#f1e6d0') +
  rect(x - 7, GROUND - 11, 15, 4, cap) +
  rect(x - 4, GROUND - 14, 9, 3, cap) +
  rect(x - 4, GROUND - 11, 2, 2, '#fff') +
  rect(x + 3, GROUND - 13, 2, 2, '#fff')

const flower = (x: number, y: number, petal: string) =>
  rect(x, y, 2, 6, '#3d7a34') +
  rect(x - 2, y - 4, 6, 2, petal) +
  rect(x, y - 6, 2, 6, petal) +
  rect(x, y - 4, 2, 2, '#ffe27a')

const cloudShape = (y: number, fill: string) =>
  rect(12, y, 20, 6, fill) + rect(4, y + 6, 40, 6, fill) + rect(0, y + 12, 52, 4, fill)

function scenery(width: number, daytime: Daytime, seconds: number) {
  const p: Palette = PALETTES[daytime]
  const [a, b, c, d] = p.sky
  let out =
    strip(0, 30, a) + strip(30, 24, b) + strip(54, 22, c) + strip(76, GROUND - 76, d)
  let style = ''

  if (daytime === 'nacht') {
    for (let i = 0; i < 44; i += 1) {
      const x = n((i * 61.8 + 3) % 100)
      const y = 3 + ((i * 29) % 62)
      const twinkle =
        i % 3 === 0
          ? ` class="twinkle" style="animation-delay:${n(-((seconds + i * 0.37) % 2.4))}s"`
          : ''
      out += `<rect x="${x}%" y="${y}" width="2" height="2" fill="#fdf6c8"${twinkle}/>`
    }

    out += at(
      100,
      disk(-44, 24, 14, '#f3efce') +
        rect(-50, 18, 6, 6, '#d8d3ae') +
        rect(-40, 28, 4, 4, '#d8d3ae'),
    )
    style += `.twinkle{animation:twinkle 2.4s infinite}@keyframes twinkle{0%,100%{opacity:1}50%{opacity:.15}}`
  } else if (daytime === 'daemmerung') {
    out += at(100, disk(-70, 70, 18, '#ffd979'))
  } else {
    out += at(100, disk(-44, 24, 18, '#ffe9a0') + disk(-44, 24, 13, '#ffd44d'))
  }

  const clouds = [
    { y: 6, seconds: 64, from: 0.1 },
    { y: 26, seconds: 92, from: 0.55 },
    { y: 14, seconds: 118, from: 0.8 },
  ]
  clouds.forEach(cloud => {
    const delay = n(-((seconds + cloud.from * cloud.seconds) % cloud.seconds))
    out +=
      `<g style="animation:drift ${cloud.seconds}s ${delay}s linear infinite" opacity="${daytime === 'nacht' ? 0.7 : 0.92}">` +
      cloudShape(cloud.y, p.cloud) +
      `</g>`
  })
  style += `@keyframes drift{from{transform:translateX(-56px)}to{transform:translateX(calc(100% + 4px))}}`

  out +=
    at(14, hill(0, width * 0.17, 30, p.hill)) +
    at(50, hill(0, width * 0.22, 22, p.hill)) +
    at(84, hill(0, width * 0.19, 36, p.hill))
  out +=
    at(3.5, pine(0, p)) +
    at(33.5, roundTree(0, p)) +
    at(66.5, pine(0, p) + pine(26, p)) +
    at(96.5, roundTree(0, p))

  // Das Gras ist ein Muster, das sich bei jeder Breite von selbst fortsetzt.
  let tile = ''

  for (let i = 0; i < 8; i += 1) {
    const x = 6 + i * 17
    const y = GROUND + 4 + ((i * 13) % 28)
    tile += rect(x, y, 4, 2, p.speck) + rect(x + 2, y - 2, 2, 2, p.speck)

    if (i % 4 === 1) {
      tile += rect(x + 7, GROUND - 7, 2, 3, p.grassTop) + rect(x + 11, GROUND - 6, 2, 2, p.grassTop)
    }
  }

  out +=
    strip(GROUND - 4, MEADOW_HEIGHT - GROUND + 4, p.grass) +
    strip(GROUND - 4, 4, p.grassTop) +
    strip(MEADOW_HEIGHT - 6, 6, p.dirt) +
    `<pattern id="tufts" patternUnits="userSpaceOnUse" width="136" height="${MEADOW_HEIGHT}">${tile}</pattern>` +
    strip(0, MEADOW_HEIGHT, 'url(#tufts)')

  const red = daytime === 'nacht' ? '#8e3a44' : '#d8483f'
  out +=
    at(9, mushroom(0, red)) +
    at(43.5, mushroom(0, red) + mushroom(20, '#c98a3a')) +
    at(88.5, mushroom(0, red))

  const petals = ['#ff8fb4', '#ffffff', '#c9a2ff', '#ffb04a']
  const spots = [6, 14, 21, 28, 38, 53, 59, 71, 76, 81, 93]
  spots.forEach((spot, i) => {
    out += at(spot, flower(0, GROUND - 3 + (i % 3) * 2, petals[i % 4]!))
  })

  return { out, style }
}

/** Glühwürmchen bei Nacht, ein Schmetterling am Tag. */
function critters(daytime: Daytime, seconds: number) {
  if (daytime === 'nacht') {
    let out = ''

    for (let i = 0; i < 9; i += 1) {
      const x = n(((i + 0.4) * 100) / 9)
      const y = 60 + ((i * 23) % 40)
      out += `<rect class="fly" x="${x}%" y="${y}" width="3" height="3" fill="#e9ff7a" style="animation-delay:${n(-((seconds + i * 0.9) % 5))}s"/>`
    }

    return {
      out,
      style: `.fly{animation:fly 5s ease-in-out infinite}@keyframes fly{0%,100%{transform:translate(0,0);opacity:.1}30%{transform:translate(12px,-9px);opacity:1}65%{transform:translate(-8px,-3px);opacity:.35}}`,
    }
  }

  const delay = n(-(seconds % 38))
  const wing = daytime === 'tag' ? '#ff9f43' : '#ffc27a'

  return {
    out:
      `<g style="animation:flutter 38s ${delay}s linear infinite">` +
      `<g class="wings">${rect(-6, 46, 5, 7, wing)}${rect(2, 46, 5, 7, wing)}</g>` +
      rect(-1, 47, 3, 7, '#3a2a22') +
      `</g>`,
    style:
      `.wings{animation:flap .28s steps(2) infinite;transform-origin:0 50px}` +
      `@keyframes flap{from{transform:scaleX(1)}to{transform:scaleX(.35)}}` +
      `@keyframes flutter{0%{transform:translate(-10px,0)}25%{transform:translate(30%,22px)}50%{transform:translate(55%,-8px)}75%{transform:translate(80%,26px)}100%{transform:translate(calc(100% + 12px),4px)}}`,
  }
}

const SHARED_STYLE =
  `@keyframes drop{0%{transform:translateY(-120px);animation-timing-function:ease-in}62%{transform:translateY(0);animation-timing-function:ease-out}80%{transform:translateY(-9px);animation-timing-function:ease-in}100%{transform:translateY(0)}}` +
  [0, 9, -9]
    .map(
      (tilt, i) =>
        `@keyframes hop${i}{0%,100%{transform:translateY(0) scale(1.12,.86)}` +
        `18%{transform:translateY(-2px) scale(.94,1.08);animation-timing-function:cubic-bezier(.2,.7,.4,1)}` +
        `55%{transform:translateY(-13px) rotate(${tilt}deg);animation-timing-function:cubic-bezier(.6,0,.8,.4)}` +
        `90%{transform:translateY(0) scale(.96,1.05)}}`,
    )
    .join('') +
  `@keyframes shade{0%,100%{transform:scaleX(1.1)}55%{transform:scaleX(.55)}}` +
  `.eyes{animation:blink 3.4s infinite;transform-origin:42px 39px}` +
  `@keyframes blink{0%,92%,100%{transform:scaleY(1)}96%{transform:scaleY(.1)}}` +
  `@keyframes look{0%,49.9%{transform:translateX(2px)}50%,99.9%{transform:translateX(-2px)}100%{transform:translateX(2px)}}` +
  `@keyframes bounce{0%,100%{transform:translateY(3px) scale(1.14,.84)}12%{transform:translateY(-5px) scale(.92,1.1);animation-timing-function:cubic-bezier(.15,.65,.45,1)}50%{transform:translateY(-34px);animation-timing-function:cubic-bezier(.55,0,.85,.35)}88%{transform:translateY(-5px) scale(.95,1.06)}}` +
  `@keyframes flip{0%,70%{transform:rotate(0)}96%,100%{transform:rotate(360deg)}}` +
  `@keyframes mat{0%,100%{transform:translateY(3px)}12%,88%{transform:translateY(0)}}` +
  `@keyframes rain{from{transform:translateY(0);opacity:1}to{transform:translateY(50px);opacity:.15}}` +
  `@keyframes gather{from{transform:translateY(-34px);opacity:0}to{transform:translateY(0);opacity:1}}` +
  Array.from({ length: 14 }, (_, i) => {
    const dx = (i - 6.5) * 7
    const peak = -(16 + ((i * 13) % 22))

    return `@keyframes c${i}{0%{transform:translate(0,0);opacity:1}38%{transform:translate(${n(dx * 0.7)}px,${peak}px);opacity:1}100%{transform:translate(${dx}px,${peak + 56}px);opacity:0}}`
  }).join('')

const confetti = (since: number) =>
  Array.from(
    { length: 14 },
    (_, i) =>
      `<rect x="40" y="32" width="4" height="4" fill="${CONFETTI[i % CONFETTI.length]}" style="animation:c${i} 1.8s ${n(-since)}s ease-out both"/>`,
  ).join('')

function rainCloud(since: number) {
  const dark = '#6d7385'
  let drops = ''

  for (let i = 0; i < 5; i += 1) {
    const delay = n(-((since + i * 0.27) % 0.8))
    drops += `<rect x="${27 + i * 7}" y="4" width="2" height="6" fill="#6fb4ff" style="animation:rain .8s ${delay}s linear infinite"/>`
  }

  return (
    `<g style="animation:gather .5s ${n(-since)}s ease-out both">` +
    drops +
    rect(32, -16, 20, 6, dark) +
    rect(22, -10, 40, 8, dark) +
    rect(26, -2, 32, 6, dark) +
    rect(34, -14, 12, 3, '#8a90a3') +
    `</g>`
  )
}

/**
 * Das Beschriftungsschild um x=42: bis zu zwei Zeilen Aufgabe über die Breite
 * der Bahn, darunter das Modell. Es steht fest, damit man es lesen kann.
 */
function signOf(buddy: Buddy, lane: number) {
  const room = Math.max(8, Math.min(SIGN_ROOM_MAX, Math.floor((lane - 18) / 6)))
  const lines = wrap(buddy.label, room, 2)
  const family = modelBadge(buddy.model)
  const longest = Math.max(
    ...lines.map(line => Array.from(line).length * 6),
    Array.from(family?.name ?? '').length * 6.6,
    36,
  )
  const width = Math.min(lane - 6, Math.round(longest) + 12)
  const left = 42 - width / 2
  const rows = lines.length + (family ? 1 : 0)
  const height = rows > 2 ? 39 : 28
  const first = rows > 1 ? 81 : 87
  const step = rows > 2 ? 11 : 12
  const text = lines
    .map(
      (line, i) =>
        `<text x="42" y="${first + i * step}" text-anchor="middle" font-size="10" fill="#fff">${escape(line)}</text>`,
    )
    .join('')

  return (
    `<g class="sign"><g opacity=".74" fill="#1b1714">` +
    `<rect x="${n(left + 2)}" y="70" width="${n(width - 4)}" height="${height}"/>` +
    `<rect x="${n(left)}" y="72" width="2" height="${height - 4}"/>` +
    `<rect x="${n(left + width - 2)}" y="72" width="2" height="${height - 4}"/></g>` +
    text +
    (family
      ? `<text x="42" y="${first + lines.length * step}" text-anchor="middle" font-size="10" font-weight="700" fill="${family.color}">${escape(family.name)}</text>`
      : '') +
    `</g>`
  )
}

/**
 * Für die Maus: eine unsichtbare Fläche über der Bahn und, solange man darauf
 * zeigt, eine Karte über die ganze Wiese mit der vollen Beschreibung.
 */
function tipOf(buddy: Buddy, lanes: number, width: number) {
  const family = modelBadge(buddy.model)
  const lines = wrap(buddy.label, Math.max(30, Math.floor((width - 32) / 7)), 4)
  // Die Art steht hinten: Sie kann lang sein und wird dann als Erstes gekürzt.
  const head = shorten(
    [
      family?.name ?? 'Modell unbekannt',
      STATUS_WORDS[buddy.status],
      // Nicht jeder Aufrufer nennt eine Agentenart.
      buddy.type?.startsWith('demo') ? 'Demo' : buddy.type,
    ]
      .filter(Boolean)
      .join(' · '),
    Math.floor((width - 24) / 6.5),
  )
  const lane = `x="${n((buddy.slot * 100) / lanes)}%" width="${n(100 / lanes)}%" height="${MEADOW_HEIGHT}"`
  const text = lines
    .map(
      (line, i) =>
        `<text x="50%" y="${39 + i * 15}" text-anchor="middle" font-size="12" fill="#fff">${escape(line)}</text>`,
    )
    .join('')

  return (
    `<g class="tip"><rect ${lane} fill="transparent"/>` +
    `<g class="card"><rect ${lane} fill="#fff" opacity=".14"/>` +
    `<rect x="1%" y="5" width="98%" height="${24 + lines.length * 15}" rx="6" fill="#1b1714" opacity=".95" stroke="${colorOf(buddy.variant)}" stroke-width="2"/>` +
    `<text x="50%" y="22" text-anchor="middle" font-size="10" font-weight="700" fill="${family?.color ?? '#b8b8b8'}">${escape(head)}</text>` +
    text +
    `</g></g>`
  )
}

/**
 * Wo ein Männchen auf seiner Bahn ist: `seconds` nach dem Kommen, bei `reach`
 * Pixeln Auslauf nach jeder Seite.
 */
export function strollOf(variant: number, seconds: number, reach: number) {
  const period = Math.max(3, (4 * reach) / SPEED)
  const offset = ((variant * 0.37 + 0.25) % 1) * period
  const u = ((seconds + offset) / period) % 1
  /** Von -1 (linkes Ende) bis 1 (rechtes Ende). */
  const side = u < 0.5 ? -1 + 4 * u : 3 - 4 * u

  return { period, side, x: side * reach, delay: -(u * period) }
}

function buddyOf(buddy: Buddy, lanes: number, lane: number, now: number) {
  const index = buddy.slot
  const { variant, status } = buddy
  const isRunning = status === 'running'
  const age = Math.max(0, (now - buddy.joinedAt) / 1000)
  const since = buddy.endedAt === null ? 0 : Math.max(0, (now - buddy.endedAt) / 1000)
  const hasTrampoline = variant % 4 === 2
  const reach = hasTrampoline
    ? 0
    : Math.max(0, Math.min(REACH_MAX, lane / 2 - FIGURE_HALF))
  // Derselbe Auslauf, wie ihn die Oberfläche aus der echten Breite ausrechnet.
  const span = hasTrampoline
    ? '0px'
    : `clamp(0px, ${n(50 / lanes)}% - ${FIGURE_HALF}px, ${REACH_MAX}px)`
  const shift = (side: number) => `translateX(calc(${span} * ${n(side)}))`
  // Wer fertig ist, bleibt dort stehen, wo er gerade war.
  const stroll = strollOf(variant, age - since, reach)
  const isWalking = isRunning && reach > 0
  const { torso, eyes, accessory } = partsOf(variant, status)
  let style = ''

  const face = isWalking
    ? `<g style="animation:look ${n(stroll.period)}s ${n(stroll.delay)}s linear infinite">${eyes}</g>`
    : eyes
  let figure = `<g shape-rendering="crispEdges">${torso}${face}${accessory}</g>`
  let ground = ''
  let shadow = ''

  if (hasTrampoline) {
    const beat = 1.15
    const matStyle = isRunning
      ? ` style="animation:mat ${beat}s ${n(-(age % beat))}s infinite"`
      : ''
    // Das Gestell steht fest, nur das Tuch federt.
    ground =
      `<g shape-rendering="crispEdges">` +
      rect(19, 59, 4, 8, '#8a8f9c') +
      rect(61, 59, 4, 8, '#8a8f9c') +
      rect(40, 61, 4, 6, '#8a8f9c') +
      `<g${matStyle}>${rect(17, 56, 50, 5, '#3558c9')}${rect(17, 56, 50, 2, '#6f93f2')}${rect(13, 55, 8, 7, '#e0524d')}${rect(63, 55, 8, 7, '#e0524d')}</g>` +
      `</g>`

    if (isRunning) {
      const spin = beat * 3
      figure =
        `<g style="animation:bounce ${beat}s ${n(-(age % beat))}s infinite;transform-origin:42px 65px">` +
        `<g style="animation:flip ${n(spin)}s ${n(-(age % spin))}s ease-in-out infinite;transform-origin:42px 46px">${figure}</g></g>`
    }

    figure = `<g transform="translate(0 -9)">${figure}</g>`
  } else {
    // Läufer hüpfen im eigenen Takt, Fertige machen schnelle Freudensprünge.
    const beat = status === 'done' ? 0.46 : hopSeconds(variant)
    const clock = status === 'done' ? since : age
    const delay = n(-(clock % beat))
    const kind = tiltOf(variant) === 0 ? 0 : tiltOf(variant) > 0 ? 1 : 2

    if (status !== 'failed') {
      figure = `<g style="animation:hop${kind} ${n(beat)}s ${delay}s infinite;transform-origin:42px 65px">${figure}</g>`
    }

    const shade =
      status === 'failed'
        ? ''
        : ` style="animation:shade ${n(beat)}s ${delay}s infinite;transform-origin:42px 66px"`
    shadow = `<ellipse cx="42" cy="65" rx="18" ry="3" fill="#000" opacity=".22"${shade}/>`
  }

  const dropIn = (content: string) =>
    `<g style="animation:drop .8s ${n(-age)}s both">${content}</g>`
  const body =
    ground +
    dropIn(
      shadow +
        figure +
        badgeOf(status) +
        (status === 'done' ? confetti(since) : '') +
        (status === 'failed' ? rainCloud(since) : ''),
    )

  let walker = `<g style="transform:${shift(stroll.side)}">${body}</g>`

  if (isWalking) {
    style = `@keyframes w${index}{0%,100%{transform:${shift(-1)}}50%{transform:${shift(1)}}}`
    walker = `<g style="animation:w${index} ${n(stroll.period)}s ${n(stroll.delay)}s linear infinite">${body}</g>`
  }

  return {
    out: at(
      ((index + 0.5) * 100) / lanes,
      `<g transform="translate(-42 ${GROUND - 65})">${dropIn(signOf(buddy, lane))}${walker}</g>`,
    ),
    style,
  }
}

/**
 * Wer auf welcher Bahn steht. Plätze behalten ihre Nummer; wer rechts außerhalb
 * der Bahnen sitzt, rückt auf eine freie nach. Sonst bliebe die Wiese leer,
 * obwohl noch jemand arbeitet.
 */
function seated(buddies: readonly Buddy[], lanes: number): Buddy[] {
  const inside = buddies.filter(b => b.slot < lanes)
  const free = Array.from({ length: lanes }, (_, lane) => lane).filter(
    lane => !inside.some(b => b.slot === lane),
  )
  const moved = buddies
    .filter(b => b.slot >= lanes)
    .sort((a, b) => a.slot - b.slot)
    .slice(0, free.length)
    .map((b, i) => ({ ...b, slot: free[i]! }))

  return [...inside, ...moved]
}

export type Meadow = {
  source: string
  alt: string
  width: number
  height: number
}

/** Die ganze Wiese samt Männchen; `columns` ist der Platz in Zeichenzellen. */
export function meadowOf(
  crew: Pick<Crew, 'buddies' | 'spread'>,
  { columns, now, hour }: { columns: number; now: number; hour: number },
): Meadow {
  const width = Math.max(288, Math.round(columns * CELL))
  const most = Math.min(LANES_MAX, Math.floor(width / LANE_MIN))
  const lanes = Math.min(most, Math.max(3, crew.spread))
  const lane = width / lanes
  const shown = seated(crew.buddies, lanes)
  const rest = crew.buddies.length - shown.length
  const seconds = now / 1000
  const daytime = daytimeOf(hour)

  const back = scenery(width, daytime, seconds)
  const life = critters(daytime, seconds)
  const actors = shown.map(b => buddyOf(b, lanes, lane, now))
  // Die Karten liegen über allem; sichtbar ist nur die unter der Maus.
  const tips = shown.map(b => tipOf(b, lanes, width)).join('')
  // Nicht jeder Rahmen merkt, dass die Maus ihn verlassen hat: Eine hängen
  // gebliebene Karte geht deshalb nach einer Weile von selbst.
  const tipStyle =
    `.card{visibility:hidden;pointer-events:none}.tip:hover .card{visibility:visible;animation:linger ${CARD_SECONDS}s forwards}` +
    `@keyframes linger{0%,97%{opacity:1}100%{opacity:0;visibility:hidden}}`

  const overflow =
    rest > 0
      ? `<rect x="6" y="6" width="30" height="16" fill="#1b1714" opacity=".74"/><text x="21" y="18" text-anchor="middle" font-size="11" font-weight="700" fill="#fff">+${rest}</text>`
      : ''

  // 100 % breit und ohne viewBox, siehe oben.
  const source =
    `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="${MEADOW_HEIGHT}" font-family="system-ui,sans-serif">` +
    `<style>${SHARED_STYLE}${back.style}${life.style}${actors.map(a => a.style).join('')}${tipStyle}</style>` +
    `<clipPath id="frame"><rect width="100%" height="${MEADOW_HEIGHT}" rx="8"/></clipPath>` +
    `<g clip-path="url(#frame)">` +
    `<g shape-rendering="crispEdges">${back.out}</g>` +
    actors.map(a => a.out).join('') +
    life.out +
    overflow +
    tips +
    `</g></svg>`

  const alt =
    `Spielwiese mit ${crew.buddies.length} Subagenten: ` +
    crew.buddies
      .map(b => `${b.label} (${modelBadge(b.model)?.name ?? 'Modell unbekannt'}): ${b.status}`)
      .join('; ')

  return { source, alt, width, height: MEADOW_HEIGHT }
}
