/**
 * The agents' tools. The server sends their descriptions to the model, and the page runs them.
 * `run_tests` is pretend: put your own tools here. `ask_user` is answered by the person, in conversation.ts.
 */
import type Anthropic from '@anthropic-ai/sdk'

export const tools: Record<string, Anthropic.Beta.BetaTool> = {
  ask_user: {
    name: 'ask_user',
    description: 'Ask the person a question and wait for their answer. Use it when only they can decide or know something.',
    input_schema: {
      type: 'object',
      properties: { question: { type: 'string', description: 'One short question.' } },
      required: ['question'],
      additionalProperties: false,
    },
    strict: true,
  },
  run_tests: {
    name: 'run_tests',
    description: 'Run the sign-up form tests and get the results.',
    input_schema: { type: 'object', properties: {}, additionalProperties: false },
    strict: true,
  },
}

/** Runs a tool that needs no person. Takes a moment, as real tools do. */
export async function run(name: string): Promise<{ result: string; ok: boolean }> {
  await new Promise((resolve) => setTimeout(resolve, 1200))
  if (name === 'run_tests') {
    return { ok: false, result: '41 passed, 1 failed: "accepts names with apostrophes". The name O\'Brien was rejected as invalid.' }
  }
  return { ok: false, result: `There is no tool called ${name}.` }
}
