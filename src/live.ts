/**
 * Real answers, from Claude through server/chat.ts, which holds your key. Each comes back as the
 * Anthropic SDK streams it to a page (`toReadableStream()` on the server), one event per line.
 */
import type Anthropic from '@anthropic-ai/sdk'

export async function ask(agent: string, messages: Anthropic.Beta.BetaMessageParam[]): Promise<ReadableStream> {
  const response = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ agent, messages }),
  })
  if (!response.ok || !response.body) {
    const { error } = await response.json().catch(() => ({ error: '' }))
    throw new Error(error || `The server answered ${response.status}.`)
  }
  return response.body
}

export const label = 'Live'

/** Nothing is typed for you. */
export const script: string[] = []
