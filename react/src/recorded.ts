/**
 * Recorded answers, so it runs without a key. They come back exactly as live.ts gives real ones,
 * at the pace they really came, in the order they were recorded. What you said comes from the recording too.
 */
import type Anthropic from '@anthropic-ai/sdk'
import recording from './recording.json'

export interface Recording {
  /** What the person said, in order. */
  you: string[]
  /** Each answer: whose it was, and its events with how many milliseconds after the request each came. */
  answers: { agent: string; events: [number, unknown][] }[]
}

const { you, answers } = recording as Recording
let next = 0

export async function ask(agent: string, _messages: Anthropic.Beta.BetaMessageParam[]): Promise<ReadableStream> {
  const answer = answers[next++]
  if (answer?.agent !== agent) throw new Error("that's the end of the recording. To talk to them yourself, see Talk to Claude in the README.")
  const encoder = new TextEncoder()
  return new ReadableStream({
    async start(controller) {
      let then = 0
      for (const [at, event] of answer.events) {
        await new Promise((resolve) => setTimeout(resolve, at - then))
        then = at
        controller.enqueue(encoder.encode(JSON.stringify(event) + '\n'))
      }
      controller.close()
    },
  })
}

export const label = 'Recorded'

/** What you said, typed in for you. */
export const script = [...you]
