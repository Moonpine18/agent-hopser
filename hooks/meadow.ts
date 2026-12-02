/**
 * Die Spielwiese: ein einziges breites SVG in Pixeloptik.
 *
 * Alle Animationen bekommen als negative Verzögerung die Zeit, die schon
 * vergangen ist. So läuft jede an derselben Stelle weiter, wenn das Bild neu
 * gezeichnet wird.
 */
import type { Buddy, Crew } from '../types'
import {
  badgeOf,
  escape,
  hopSeconds,
  modelBadge,
  partsOf,
  rect,
  shorten,
  tiltOf,
} from './sprites'

export const MEADOW_HEIGHT = 146
/** Hier stehen die Füße. */
const GROUND = 108
const LANE_MIN = 96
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
    out += rect(snap(cx) - w, GROUND - 8 - y, w * 2, 4, fill)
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
    rect(0, 0, width, 30, a) +
    rect(0, 30, width, 24, b) +
    rect(0, 54, width, 22, c) +
    rect(0, 76, width, GROUND - 76, d)
  let style = ''

  if (daytime === 'nacht') {
    for (let i = 0; i < 34; i += 1) {
      const x = Math.floor((i * 137.5 + 11) % width)
      const y = 3 + ((i * 29) % 62)
      const twinkle =
        i % 3 === 0
          ? ` class="twinkle" style="animation-delay:${n(-((seconds + i * 0.37) % 2.4))}s"`
          : ''
      out += `<rect x="${x}" y="${y}" width="2" height="2" fill="#fdf6c8"${twinkle}/>`
    }

    out +=
      disk(width - 44, 24, 14, '#f3efce') +
      rect(width - 50, 18, 6, 6, '#d8d3ae') +
      rect(width - 40, 28, 4, 4, '#d8d3ae')
    style += `.twinkle{animation:twinkle 2.4s infinite}@keyframes twinkle{0%,100%{opacity:1}50%{opacity:.15}}`
  } else if (daytime === 'daemmerung') {
    out += disk(width - 70, 70, 18, '#ffd979')
  } else {
    out += disk(width - 44, 24, 18, '#ffe9a0') + disk(width - 44, 24, 13, '#ffd44d')
  }

  const clouds = [
    { y: 6, seconds: 64, from: 0.1 },
    { y: 26, seconds: 92, from: 0.55 },
    { y: 14, seconds: 118, from: 0.8 },
  ]
  clouds.forEach((cloud, i) => {
    const delay = n(-((seconds + cloud.from * cloud.seconds) % cloud.seconds))
    out +=
      `<g style="animation:drift ${cloud.seconds}s ${delay}s linear infinite" opacity="${daytime === 'nacht' ? 0.7 : 0.92}">` +
      cloudShape(cloud.y, p.cloud) +
      `</g>`
  })
  style += `@keyframes drift{from{transform:translateX(-56px)}to{transform:translateX(${width + 4}px)}}`

  out +=
    hill(width * 0.14, width * 0.17, 30, p.hill) +
    hill(width * 0.5, width * 0.22, 22, p.hill) +
    hill(width * 0.84, width * 0.19, 36, p.hill)
  out +=
    pine(snap(width * 0.035), p) +
    roundTree(snap(width * 0.335), p) +
    pine(snap(width * 0.665), p) +
    pine(snap(width * 0.695) + 6, p) +
    roundTree(snap(width * 0.965), p)

  out +=
    rect(0, GROUND - 4, width, MEADOW_HEIGHT - GROUND + 4, p.grass) +
    rect(0, GROUND - 4, width, 4, p.grassTop) +
    rect(0, MEADOW_HEIGHT - 6, width, 6, p.dirt)

  for (let x = 6, i = 0; x < width; x += 17, i += 1) {
    const y = GROUND + 4 + ((i * 13) % 28)
    out += rect(x, y, 4, 2, p.speck) + rect(x + 2, y - 2, 2, 2, p.speck)

    if (i % 4 === 1) {
      out += rect(x + 7, GROUND - 7, 2, 3, p.grassTop) + rect(x + 11, GROUND - 6, 2, 2, p.grassTop)
    }
  }

  const red = daytime === 'nacht' ? '#8e3a44' : '#d8483f'
  out +=
    mushroom(Math.round(width * 0.09), red) +
    mushroom(Math.round(width * 0.435), red) +
    mushroom(Math.round(width * 0.455) + 6, '#c98a3a') +
    mushroom(Math.round(width * 0.885), red)

  const petals = ['#ff8fb4', '#ffffff', '#c9a2ff', '#ffb04a']
  const spots = [0.06, 0.21, 0.28, 0.41, 0.59, 0.76, 0.81, 0.93]
  spots.forEach((spot, i) => {
    out += flower(Math.round(width * spot), GROUND - 3 + (i % 3) * 2, petals[i % 4]!)
  })

  return { out, style }
}

/** Glühwürmchen bei Nacht, ein Schmetterling am Tag. */
function critters(width: number, daytime: Daytime, seconds: number) {
  if (daytime === 'nacht') {
    let out = ''

    for (let i = 0; i < 7; i += 1) {
      const x = Math.floor(((i + 0.4) * width) / 7)
      const y = 60 + ((i * 23) % 40)
      out += `<rect class="fly" x="${x}" y="${y}" width="3" height="3" fill="#e9ff7a" style="animation-delay:${n(-((seconds + i * 0.9) % 5))}s"/>`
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
      `@keyframes flutter{0%{transform:translate(-10px,0)}25%{transform:translate(${n(width * 0.3)}px,22px)}50%{transform:translate(${n(width * 0.55)}px,-8px)}75%{transform:translate(${n(width * 0.8)}px,26px)}100%{transform:translate(${width + 12}px,4px)}}`,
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

/** Breite eines Beschriftungsschilds und die gekürzten Texte darauf. */
function plateOf(buddy: Buddy, lane: number) {
  const room = Math.max(6, Math.min(18, Math.floor((lane - 16) / 6)))
  const label = shorten(buddy.label, room)
  const family = modelBadge(buddy.model)
  const longest = Math.max(
    Array.from(label).length * 6,
    Array.from(family?.name ?? '').length * 6.6,
    36,
  )

  return { label, family, width: Math.min(lane - 6, Math.round(longest) + 12) }
}

/**
 * Wo ein Männchen auf seiner Bahn ist: `at` Sekunden nach dem Kommen, bei
 * `reach` Pixeln Auslauf nach jeder Seite.
 */
export function strollOf(variant: number, at: number, reach: number) {
  const period = Math.max(3, (4 * reach) / SPEED)
  const offset = ((variant * 0.37 + 0.25) % 1) * period
  const u = ((at + offset) / period) % 1
  const x = u < 0.5 ? -reach + 4 * reach * u : 3 * reach - 4 * reach * u

  return { period, x, delay: -(u * period) }
}

function buddyOf(
  buddy: Buddy,
  index: number,
  center: number,
  lane: number,
  now: number,
) {
  const { variant, status } = buddy
  const isRunning = status === 'running'
  const age = Math.max(0, (now - buddy.joinedAt) / 1000)
  const since = buddy.endedAt === null ? 0 : Math.max(0, (now - buddy.endedAt) / 1000)
  const hasTrampoline = variant % 4 === 2
  const plate = plateOf(buddy, lane)
  const reach = hasTrampoline
    ? 0
    : Math.max(0, Math.min(72, (lane - Math.max(plate.width, 52)) / 2 - 2))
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

  const left = 42 - plate.width / 2
  const sign =
    `<g opacity=".74" fill="#1b1714">` +
    `<rect x="${n(left + 2)}" y="70" width="${plate.width - 4}" height="28"/>` +
    `<rect x="${n(left)}" y="72" width="2" height="24"/>` +
    `<rect x="${n(left + plate.width - 2)}" y="72" width="2" height="24"/></g>` +
    `<text x="42" y="${plate.family ? 81 : 87}" text-anchor="middle" font-size="10" fill="#fff">${escape(plate.label)}</text>` +
    (plate.family
      ? `<text x="42" y="93" text-anchor="middle" font-size="10" font-weight="700" fill="${plate.family.color}">${escape(plate.family.name)}</text>`
      : '')

  const body =
    ground +
    `<g style="animation:drop .8s ${n(-age)}s both">` +
    shadow +
    figure +
    sign +
    badgeOf(status) +
    (status === 'done' ? confetti(since) : '') +
    (status === 'failed' ? rainCloud(since) : '') +
    `</g>`

  let walker = `<g transform="translate(${n(stroll.x)} 0)">${body}</g>`

  if (isWalking) {
    style = `@keyframes w${index}{0%,100%{transform:translateX(${n(-reach)}px)}50%{transform:translateX(${n(reach)}px)}}`
    walker = `<g style="animation:w${index} ${n(stroll.period)}s ${n(stroll.delay)}s linear infinite">${body}</g>`
  }

  return {
    out: `<g transform="translate(${n(center - 42)} ${GROUND - 65})">${walker}</g>`,
    style,
  }
}

export type Meadow = {
  source: string
  alt: string
  width: number
  height: number
}

/** Die ganze Wiese samt Männchen, passend zur Breite in Zeichenzellen. */
export function meadowOf(
  crew: Pick<Crew, 'buddies' | 'spread'>,
  { columns, now, hour }: { columns: number; now: number; hour: number },
): Meadow {
  const width = Math.max(288, Math.min(900, Math.round(columns * 7)))
  const most = Math.floor(width / LANE_MIN)
  const lanes = Math.min(most, Math.max(3, crew.spread))
  const lane = width / lanes
  const shown = crew.buddies.filter(b => b.slot < lanes)
  const rest = crew.buddies.length - shown.length
  const seconds = now / 1000
  const daytime = daytimeOf(hour)

  const back = scenery(width, daytime, seconds)
  const life = critters(width, daytime, seconds)
  const actors = shown.map(b =>
    buddyOf(b, b.slot, (b.slot + 0.5) * lane, lane, now),
  )

  const overflow =
    rest > 0
      ? `<rect x="6" y="6" width="30" height="16" fill="#1b1714" opacity=".74"/><text x="21" y="18" text-anchor="middle" font-size="11" font-weight="700" fill="#fff">+${rest}</text>`
      : ''

  const source =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${MEADOW_HEIGHT}" viewBox="0 0 ${width} ${MEADOW_HEIGHT}" font-family="system-ui,sans-serif">` +
    `<style>${SHARED_STYLE}${back.style}${life.style}${actors.map(a => a.style).join('')}</style>` +
    `<clipPath id="frame"><rect width="${width}" height="${MEADOW_HEIGHT}" rx="8"/></clipPath>` +
    `<g clip-path="url(#frame)">` +
    `<g shape-rendering="crispEdges">${back.out}</g>` +
    actors.map(a => a.out).join('') +
    life.out +
    overflow +
    `</g></svg>`

  const alt =
    `Spielwiese mit ${crew.buddies.length} Subagenten: ` +
    crew.buddies
      .map(b => `${b.label} (${modelBadge(b.model)?.name ?? 'Modell unbekannt'}): ${b.status}`)
      .join('; ')

  return { source, alt, width, height: MEADOW_HEIGHT }
}
