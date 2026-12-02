import type { AgentInfo } from 'claude-code'

import type { Buddy, Crew } from '../types'

/** So lange feiert (oder trauert) ein fertiges Männchen, bevor es geht. */
export const LINGER_MS = 3000

export const EMPTY: Crew = { buddies: [], nextVariant: 0 }

const ACTIVE = ['pending', 'running', 'waiting']

type Newcomer = { id: string; label: string; type: string }

/** Fügt ein Männchen hinzu, oder lässt ein bekanntes wieder loshüpfen. */
export function join(
  crew: Crew,
  who: Newcomer,
  extra: Partial<Buddy> = {},
): Crew {
  const known = crew.buddies.find(b => b.id === who.id)

  if (known) {
    if (known.status === 'running') {
      return crew
    }

    return patch(crew, who.id, { status: 'running', endedAt: null })
  }

  const buddy: Buddy = {
    ...who,
    variant: crew.nextVariant,
    status: 'running',
    endedAt: null,
    isListed: false,
    demoUntil: null,
    ...extra,
  }

  return {
    buddies: [...crew.buddies, buddy],
    nextVariant: crew.nextVariant + 1,
  }
}

export function finish(
  crew: Crew,
  id: string,
  status: 'done' | 'failed',
  now: number,
): Crew {
  const known = crew.buddies.find(b => b.id === id)

  if (!known || known.status !== 'running') {
    return crew
  }

  return patch(crew, id, { status, endedAt: now })
}

/**
 * Gleicht die Truppe mit der Agentenliste der Engine ab und räumt fertige
 * Männchen weg. Gibt dasselbe Objekt zurück, wenn sich nichts geändert hat.
 */
export function settle(
  crew: Crew,
  agents: readonly AgentInfo[],
  now: number,
): Crew {
  let next = crew

  for (const agent of agents) {
    const isActive = ACTIVE.includes(agent.status)

    if (isActive) {
      next = join(next, {
        id: agent.id,
        label: agent.description || agent.type,
        type: agent.type,
      })
    } else {
      const bad = agent.status === 'failed' || agent.status === 'killed'
      next = finish(next, agent.id, bad ? 'failed' : 'done', now)
    }

    const buddy = next.buddies.find(b => b.id === agent.id)

    if (buddy && !buddy.isListed) {
      next = patch(next, agent.id, { isListed: true })
    }
  }

  for (const buddy of next.buddies) {
    const isGone = buddy.isListed && !agents.some(a => a.id === buddy.id)
    const isDemoOver = buddy.demoUntil !== null && now >= buddy.demoUntil

    if (isGone || isDemoOver) {
      const bad = isDemoOver && buddy.type === 'demo-fail'
      next = finish(next, buddy.id, bad ? 'failed' : 'done', now)
    }
  }

  const staying = next.buddies.filter(
    b => b.endedAt === null || now - b.endedAt < LINGER_MS,
  )

  if (staying.length !== next.buddies.length) {
    next = { ...next, buddies: staying }
  }

  return next
}

function patch(crew: Crew, id: string, change: Partial<Buddy>): Crew {
  return {
    ...crew,
    buddies: crew.buddies.map(b => (b.id === id ? { ...b, ...change } : b)),
  }
}
