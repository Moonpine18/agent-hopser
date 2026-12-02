import type { Buddy } from '../types'

export const SVG_WIDTH = 84
export const SVG_HEIGHT = 97

const FAMILIES = [
  { name: 'Haiku', color: '#45aaa6' },
  { name: 'Sonnet', color: '#5b8dd9' },
  { name: 'Opus', color: '#9b7bd4' },
  { name: 'Fable', color: '#d9a83f' },
]

/** Familienname und Farbe zu einer Modell-ID oder einem Alias. */
export function modelBadge(
  model: string | null,
): { name: string; color: string } | null {
  if (model === null || model === '') {
    return null
  }

  const family = FAMILIES.find(f =>
    model.toLowerCase().includes(f.name.toLowerCase()),
  )

  return family ?? { name: shorten(model, 11), color: '#8c8c8c' }
}

/** Klassisches Claude-Orange zuerst, danach die Variationen. */
const COLORS = [
  '#d97757',
  '#5b8dd9',
  '#63a96b',
  '#9b7bd4',
  '#e07a9f',
  '#d9a83f',
  '#45aaa6',
  '#c95f4f',
]

const INK = '#1f1a17'

export const rect = (x: number, y: number, w: number, h: number, fill: string) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"/>`

/** Pixel-Accessoires; der Körper beginnt bei y=30 und reicht von x=26 bis 58. */
const ACCESSORIES: readonly string[] = [
  // ohne: der Klassiker
  '',
  // Partyhut
  rect(38, 14, 8, 4, '#f4d35e') +
    rect(36, 18, 12, 4, '#ee6c8a') +
    rect(34, 22, 16, 4, '#f4d35e') +
    rect(32, 26, 20, 4, '#ee6c8a'),
  // Kopfhörer
  rect(26, 24, 32, 4, '#3d3d45') +
    rect(20, 28, 6, 14, '#3d3d45') +
    rect(58, 28, 6, 14, '#3d3d45'),
  // Krone
  rect(30, 24, 24, 6, '#f2c230') +
    rect(30, 18, 4, 6, '#f2c230') +
    rect(40, 18, 4, 6, '#f2c230') +
    rect(50, 18, 4, 6, '#f2c230'),
  // Brille
  `<path d="M29 33h11v11H29zM44 33h11v11H44zM40 37h4" fill="none" stroke="#2b2b33" stroke-width="2"/>`,
  // Antenne
  rect(41, 18, 2, 12, '#8a8a93') +
    `<circle cx="42" cy="16" r="4" fill="#ff5d5d"><animate attributeName="opacity" values="1;0.25;1" dur="0.9s" repeatCount="indefinite"/></circle>`,
  // Zylinder
  rect(32, 12, 20, 14, '#2b2b33') +
    rect(32, 21, 20, 3, '#c95f4f') +
    rect(26, 26, 32, 4, '#2b2b33'),
  // Kappe
  rect(28, 22, 26, 8, '#3567b8') + rect(50, 26, 16, 4, '#3567b8'),
  // Schleife
  rect(46, 22, 6, 8, '#ff7eb0') +
    rect(54, 22, 6, 8, '#ff7eb0') +
    rect(52, 24, 2, 4, '#c94c7d'),
]

export const colorOf = (variant: number) => COLORS[variant % COLORS.length]!

/** Zeichen, die in XML nicht vorkommen dürfen und das ganze Bild ungültig machen. */
const FORBIDDEN = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]|\p{Surrogate}/gu

export const escape = (text: string) =>
  text.replace(FORBIDDEN, '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`)

export function shorten(text: string, room: number): string {
  const chars = Array.from(text.replace(/\s+/g, ' ').trim())

  return chars.length <= room
    ? chars.join('')
    : `${chars.slice(0, room - 1).join('')}…`
}

/**
 * Bricht Text in höchstens `lines` Zeilen zu `room` Zeichen, möglichst an
 * Leerzeichen oder hinter `-`, `/` und `_`. Was nicht mehr passt, endet mit „…“.
 */
export function wrap(text: string, room: number, lines: number): string[] {
  let rest = Array.from(text.replace(/\s+/g, ' ').trim())
  const out: string[] = []

  while (out.length < lines - 1 && rest.length > room) {
    let cut = room
    let skip = 0

    for (let i = room; i > room / 3; i -= 1) {
      if (rest[i] === ' ') {
        cut = i
        skip = 1
        break
      }

      if ('-/_'.includes(rest[i - 1]!)) {
        cut = i
        break
      }
    }

    out.push(rest.slice(0, cut).join(''))
    rest = rest.slice(cut + skip)
  }

  out.push(shorten(rest.join(''), room))

  return out
}

/** Sekunden pro Hüpfer. */
export const hopSeconds = (variant: number) => 0.62 + (variant % 4) * 0.08

/** Schräglage am höchsten Punkt, in Grad. */
export const tiltOf = (variant: number) =>
  variant % 3 === 1 ? 9 : variant % 3 === 2 ? -9 : 0

/**
 * Die Figur in ihren eigenen Koordinaten: Körper von x=26 bis 58, Mitte bei
 * x=42, Füße bei y=65. Die Augen kommen einzeln, damit sie sich bewegen können.
 */
export function partsOf(variant: number, status: Buddy['status']) {
  const color = status === 'failed' ? '#8d8d8d' : colorOf(variant)

  const eyes =
    status === 'failed'
      ? `<path d="M31 35l7 7M38 35l-7 7M46 35l7 7M53 35l-7 7" stroke="${INK}" stroke-width="2"/>`
      : status === 'done'
        ? `<path d="M31 40l4-4 4 4M45 40l4-4 4 4" fill="none" stroke="${INK}" stroke-width="2.5"/>`
        : `<g class="eyes">${rect(32, 35, 5, 8, INK)}${rect(47, 35, 5, 8, INK)}</g>`

  // Beim Jubeln gehen die Arme hoch.
  const armY = status === 'done' ? 30 : 40

  const torso =
    rect(26, 30, 32, 26, color) +
    rect(19, armY, 7, 8, color) +
    rect(58, armY, 7, 8, color) +
    rect(28, 56, 4, 9, color) +
    rect(35, 56, 4, 9, color) +
    rect(45, 56, 4, 9, color) +
    rect(52, 56, 4, 9, color)

  return { torso, eyes, accessory: ACCESSORIES[variant % ACCESSORIES.length]! }
}

/** Häkchen oder Kreuz neben der Figur, sobald der Agent fertig ist. */
export const badgeOf = (status: Buddy['status']) =>
  status === 'done'
    ? `<circle cx="72" cy="20" r="8" fill="#3fa45b"/><path d="M68 20l3 3 5-6" fill="none" stroke="#fff" stroke-width="2"/>`
    : status === 'failed'
      ? `<circle cx="72" cy="20" r="8" fill="#d05050"/><path d="M69 17l6 6M75 17l-6 6" stroke="#fff" stroke-width="2"/>`
      : ''

export function svgOf(buddy: Buddy): string {
  const { variant, status } = buddy
  const isRunning = status === 'running'
  const duration = hopSeconds(variant).toFixed(2)
  const delay = (-(variant % 5) * 0.14).toFixed(2)
  const tilt = tiltOf(variant)
  const { torso, eyes, accessory } = partsOf(variant, status)
  const figure = torso + eyes + accessory
  const badge = badgeOf(status)

  const family = modelBadge(buddy.model)
  const modelLine = family
    ? `<text x="42" y="93" text-anchor="middle" font-family="system-ui,sans-serif" font-size="10" font-weight="700" fill="${family.color}">${escape(family.name)}</text>`
    : ''

  const motion = isRunning
    ? `.body{animation:hop ${duration}s ${delay}s infinite;transform-origin:42px 65px}` +
      `.shadow{animation:shade ${duration}s ${delay}s infinite;transform-origin:42px 66px}` +
      `.eyes{animation:blink 3.${variant % 10}s infinite;transform-origin:42px 39px}` +
      `@keyframes hop{0%,100%{transform:translateY(0) scale(1.12,.86)}` +
      `18%{transform:translateY(-2px) scale(.94,1.08);animation-timing-function:cubic-bezier(.2,.7,.4,1)}` +
      `55%{transform:translateY(-13px) rotate(${tilt}deg);animation-timing-function:cubic-bezier(.6,0,.8,.4)}` +
      `90%{transform:translateY(0) scale(.96,1.05)}}` +
      `@keyframes shade{0%,100%{transform:scaleX(1.1)}55%{transform:scaleX(.55)}}` +
      `@keyframes blink{0%,92%,100%{transform:scaleY(1)}96%{transform:scaleY(.1)}}`
    : ''

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${SVG_WIDTH}" height="${SVG_HEIGHT}" viewBox="0 0 ${SVG_WIDTH} ${SVG_HEIGHT}">` +
    `<style>${motion}</style>` +
    `<ellipse class="shadow" cx="42" cy="66" rx="17" ry="2.5" fill="#808080" opacity=".35"/>` +
    `<g class="body" shape-rendering="crispEdges">${figure}</g>` +
    badge +
    `<text x="42" y="80" text-anchor="middle" font-family="system-ui,sans-serif" font-size="10" fill="#8c8c8c">${escape(shorten(buddy.label, 15))}</text>` +
    modelLine +
    `</svg>`
  )
}

export const TERMINAL_WIDTH = 12

const TERMINAL_HATS = ['', '▲', '╭───╮', '▙▟▙▟', 'o-o', '●╷', '▄███▄', '▂▂▂▖', '⋈']

const center = (text: string, width: number) => {
  const room = width - Array.from(text).length
  const left = Math.max(0, Math.floor(room / 2))

  return ' '.repeat(left) + text + ' '.repeat(Math.max(0, room - left))
}

/** Fünf Zeilen Figur: das Männchen wechselt zwischen oben und unten. */
export function terminalRows(buddy: Buddy, frame: number): string[] {
  const isRunning = buddy.status === 'running'
  const isUp = isRunning && (frame + buddy.variant) % 2 === 0
  const hat = TERMINAL_HATS[buddy.variant % TERMINAL_HATS.length]!
  const mark = buddy.status === 'done' ? '✔' : buddy.status === 'failed' ? '✘' : hat
  const face = buddy.status === 'failed' ? ' ▐█×█×█▌ ' : ' ▐▛███▜▌ '

  const figure = [
    center(mark, 9),
    face,
    '▝▜█████▛▘',
    isUp ? '  ▝▘ ▝▘  ' : '  ▘▘ ▝▝  ',
  ]
  const blank = ' '.repeat(9)
  const rows = isUp ? [...figure, blank] : [blank, ...figure]

  return rows.map(row => center(row, TERMINAL_WIDTH))
}

export const terminalLabel = (buddy: Buddy) =>
  center(shorten(buddy.label, TERMINAL_WIDTH - 1), TERMINAL_WIDTH)

export const terminalModel = (name: string) =>
  center(shorten(name, TERMINAL_WIDTH - 1), TERMINAL_WIDTH)
