/**
 * The one thing that needs a server: asking Claude with your key, which must never reach a browser.
 * It takes an agent's name and what that agent has seen, and streams back Claude's events as they come.
 *
 * It uses only web standards (Request and Response), so it runs as it is in a Next.js route handler,
 * on Cloudflare, Deno or Bun. vite.config.ts mounts it at /api/chat for `npm run dev`.
 * Before you put it online, check who is asking: anyone who can reach it spends your credits.
 */
import Anthropic from '@anthropic-ai/sdk'
import { feelingPrompt } from 'smugshot-character/feeling'
import { agents, lead, project } from '../src/cast.ts'
import { tools } from '../src/tools.ts'

function instructions(name: string) {
  const agent = agents.find((agent) => agent.name === name)!
  const others = new Intl.ListFormat('en').format(agents.filter((other) => other !== agent).map((other) => `${other.name} (${other.role})`))
  return [
    `You are ${agent.name}. ${agent.about}`,
    `${project} You are in a group chat with them and with ${others}, who are AI agents too.`,
    'Messages from the others start with their name. Write only your own message, without your name: one or two short sentences, under 30 words, in plain text.',
    `To hand over to a teammate, end your message with @ and their name. Otherwise the person answers next.`,
    agent === lead
      ? 'Once the team knows enough, answer the person or ask them to decide. Never hand over just to wait for work to be done.'
      : `When you have done your part, hand back to ${lead.name}.`,
    feelingPrompt(),
  ].join('\n\n')
}

export async function chat(request: Request): Promise<Response> {
  const { agent: name, messages } = (await request.json()) as { agent: string; messages: Anthropic.Beta.BetaMessageParam[] }
  const agent = agents.find((agent) => agent.name === name)
  if (!agent || !Array.isArray(messages)) return Response.json({ error: 'Ask an agent from cast.ts.' }, { status: 400 })
  try {
    const stream = new Anthropic().beta.messages.stream(
      {
        model: 'claude-opus-5-5',
        max_tokens: 16000,
        output_config: { effort: 'low' },
        // If the model declines, another one answers instead of the turn ending there.
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        system: instructions(agent.name),
        tools: agent.tools.map((tool) => tools[tool]),
        messages,
      },
      { signal: request.signal },
    )
    // Wait for Claude to answer, so that a wrong key or a bad request comes back as an error, not a broken stream.
    await stream.withResponse()
    return new Response(stream.toReadableStream(), { headers: { 'content-type': 'application/x-ndjson' } })
  } catch (error) {
    let message = error instanceof Error ? error.message : String(error)
    if (!(error instanceof Anthropic.APIError) && !process.env.ANTHROPIC_API_KEY) {
      message = `There's no key. Put ANTHROPIC_API_KEY in .env, or sign in with ant auth login. (${message})`
    }
    return Response.json({ error: message }, { status: error instanceof Anthropic.APIError ? (error.status ?? 500) : 500 })
  }
}
