/**
 * Everything the faces do beyond what follow() does by itself: who looks at whom, and how the others
 * take what one of them says. conversation.ts and the page call react() when something happens. Change anything here.
 */
import type { CharacterElement, Feeling } from 'smugshot-character'

export type Cast = Record<string, CharacterElement>

export type Happening =
  | { type: 'thinking'; agent: string }
  | { type: 'feeling'; agent: string; feeling: Feeling }
  | { type: 'tool'; agent: string; ok: boolean }
  | { type: 'asking'; agent: string }
  | { type: 'typing' | 'posted' }

/** How the other agents take a feeling. Feelings missing here get no reaction. */
const reactions: Record<string, Feeling> = {
  smile: 'smile', happy: 'smile', laughing: 'smile', omg: 'surprised', wink: 'smirk',
  smirk: 'side-eye', unimpressed: 'worried', skeptical: 'thinking', 'side-eye': 'worried',
  surprised: 'surprised', sad: 'worried', worried: 'worried', angry: 'worried',
}

/** Whoever speaks, everyone else looks at them. Call once, with the whole cast. */
export function watch(cast: Cast) {
  for (const speaker of Object.values(cast)) {
    speaker.addEventListener('speechstart', () => {
      for (const other of Object.values(cast)) if (other !== speaker) other.look(speaker)
    })
  }
}

export function react(happening: Happening, cast: Cast, you: string) {
  const agents = Object.keys(cast).filter((name) => name !== you)
  const others = (name: string) => agents.filter((other) => other !== name)
  const free = (name: string) => !['thinking', 'working', 'speaking'].includes(cast[name].state)

  switch (happening.type) {
    case 'thinking':
      for (const other of [...others(happening.agent), you]) cast[other].look(cast[happening.agent])
      break
    case 'feeling': {
      // Every other one reacts, some more than others, so they don't all pull the same face at once.
      const reaction = reactions[happening.feeling]
      if (reaction) others(happening.agent).forEach((other, i) => cast[other].express(reaction, i % 2 ? 0.35 : 0.65))
      break
    }
    case 'tool':
      for (const other of others(happening.agent)) cast[other].look(cast[happening.agent])
      if (!happening.ok) cast[happening.agent].express('surprised', 0.6)
      break
    case 'asking':
      cast[happening.agent].enter('needs-input')
      for (const other of others(happening.agent)) cast[other].look(cast[you])
      break
    case 'typing':
      cast[you].enter('typing')
      for (const agent of agents) if (free(agent)) cast[agent].look(cast[you])
      break
    case 'posted':
      // People don't speak in a thread: their words are on the screen. Nobody guesses how they feel.
      cast[you].enter('idle')
      for (const agent of agents) cast[agent].look(cast[you])
      break
  }
}
