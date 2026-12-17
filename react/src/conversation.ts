/**
 * The conversation, with no page in it: you say something, and the agents take turns. Each turn asks
 * Claude, hands the answer to the agent's face to follow, runs its tools, and says who speaks next.
 * The page gives it the faces, a way to show lines, and a way to hear from you.
 */
import { BetaMessageStream } from '@anthropic-ai/sdk/lib/BetaMessageStream'
import type Anthropic from '@anthropic-ai/sdk'
import { readFeeling } from 'smugshot-character'
import { ask } from './answers'
import { agents, lead, you, type Agent } from './cast'
import { react, type Cast } from './faces'
import { run } from './tools'

type Message = Anthropic.Beta.BetaMessageParam

/** An agent's answer, an agent's question for you, what you said, or a note about a tool or an error. */
export type Kind = 'answer' | 'question' | 'you' | 'note'

export interface View {
  /** Everyone's faces, by name. */
  cast: Cast
  /** Adds a line to the thread, and gives a way to change its text as more arrives. */
  line(kind: Kind, who: string, text: string): (text: string) => void
  /** Lets you write, and gives what you send. The prompt says what's expected. */
  hear(prompt: string): Promise<string>
}

/** Everything that happened, to make a new recording.json: run copy(recording) in the browser console. */
export const recording = { you: [] as string[], answers: [] as { agent: string; events: [number, unknown][] }[] }
Object.assign(globalThis, { recording })

export async function converse(view: View) {
  const { cast } = view

  /** Each agent's own conversation with Claude, which only ever grows, so that its thinking stays valid. */
  const histories = new Map<string, Message[]>(agents.map((agent) => [agent.name, []]))
  /** What was said since each agent last spoke, by whom. */
  const unread = new Map<string, string[]>(agents.map((agent) => [agent.name, []]))

  /** Tells the agents who didn't say it, or hear it some other way. Markers stay in, so that they keep writing their own. */
  function post(from: string, text: string, skip = '') {
    for (const [name, lines] of unread) if (name !== from && name !== skip) lines.push(`${from}: ${text}`)
  }

  /** Who an agent handed over to: the last agent named with an @. */
  function handedTo(text: string, from: string) {
    const named = [...text.matchAll(/@(\w+)/g)].map(([, name]) => agents.find((agent) => agent.name.toLowerCase() === name.toLowerCase()))
    return named.filter((agent) => agent && agent.name !== from).at(-1)
  }

  /** Waits for you, and shows what you sent. People's words are on the screen, so their face doesn't speak them. */
  async function listen(prompt: string) {
    const text = await view.hear(prompt)
    view.line('you', you.name, text)
    react({ type: 'posted' }, cast, you.name)
    recording.you.push(text)
    return text
  }

  /** One agent's turn: ask, follow the answer, run its tools, until it has said its piece. Gives who speaks next. */
  async function turn(agent: Agent): Promise<Agent | undefined> {
    const face = cast[agent.name]
    const history = histories.get(agent.name)!
    const heard = unread.get(agent.name)!.splice(0)
    if (heard.length) history.push({ role: 'user', content: heard.join('\n\n') })
    react({ type: 'thinking', agent: agent.name }, cast, you.name)
    /** The texts of this turn's answers, markers and all. */
    const said: string[] = []

    for (;;) {
      face.enter('thinking')
      const events: [number, unknown][] = []
      recording.answers.push({ agent: agent.name, events })
      const started = performance.now()
      let stream: BetaMessageStream
      try {
        stream = BetaMessageStream.fromReadableStream(await ask(agent.name, history))
      } catch (error) {
        // A request that fails before there's a stream is the app's to show.
        face.enter('error')
        view.line('note', agent.name, `${agent.name} couldn't answer: ${(error as Error).message}`)
        return
      }

      // One text per content block, because each can start with its own feeling.
      const texts = new Map<number, string>()
      // A line in the thread for this answer, once it has words. Words after a tool get a line of their own.
      let show: ((text: string) => void) | undefined
      let felt = false
      try {
        for await (const event of face.follow(stream)) {
          // A copy, because the SDK keeps filling in the first event's message as the answer arrives.
          events.push([Math.round(performance.now() - started), structuredClone(event)])
          if (event.type !== 'content_block_delta' || event.delta.type !== 'text_delta') continue
          texts.set(event.index, (texts.get(event.index) ?? '') + event.delta.text)
          const read = [...texts.values()].map((text) => readFeeling(text))
          const text = read.map((part) => part.text).join('\n\n')
          if (show) show(text)
          else if (text) show = view.line('answer', agent.name, text)
          const feeling = read.findLast((part) => part.feeling)?.feeling
          if (feeling && !felt) react({ type: 'feeling', agent: agent.name, feeling }, cast, you.name)
          felt ||= Boolean(feeling)
        }
      } catch (error) {
        // follow() has already shown the error on the face.
        view.line('note', agent.name, `${agent.name}'s answer broke off: ${(error as Error).message}`)
        return
      }

      const message = await stream.finalMessage()
      history.push({ role: 'assistant', content: message.content })
      said.push(...texts.values())
      if (message.stop_reason === 'refusal') view.line('note', agent.name, `${agent.name} declined to answer.`)
      if (message.stop_reason !== 'tool_use') break

      const results: Anthropic.Beta.BetaToolResultBlockParam[] = []
      for (const call of message.content) {
        if (call.type !== 'tool_use') continue
        if (call.name === 'ask_user') {
          const { question } = call.input as { question: string }
          view.line('question', agent.name, question)
          react({ type: 'asking', agent: agent.name }, cast, you.name)
          face.speak(question)
          post(agent.name, question)
          const reply = await listen(`Answer ${agent.name}`)
          post(you.name, reply, agent.name)
          results.push({ type: 'tool_result', tool_use_id: call.id, content: reply })
        } else {
          const show = view.line('note', agent.name, `${agent.name} is using ${call.name}…`)
          const { result, ok } = await run(call.name)
          show(`${agent.name} used ${call.name}: ${result}`)
          react({ type: 'tool', agent: agent.name, ok }, cast, you.name)
          results.push({ type: 'tool_result', tool_use_id: call.id, content: result })
        }
      }
      history.push({ role: 'user', content: results })
    }

    // follow() ends with the stream, and the mouth finishes up to a couple of seconds later. Let it, before the next one speaks.
    if (face.state === 'speaking') await new Promise((resolve) => face.addEventListener('statechange', resolve, { once: true }))
    if (said.length) post(agent.name, said.join('\n\n'))
    return handedTo(said.map((part) => readFeeling(part).text).join(' '), agent.name)
  }

  // You say something, and the agents take turns until one of them hands back to you.
  for (;;) {
    const text = await listen('Message the team')
    post(you.name, text)
    let next: Agent | undefined = handedTo(text, you.name) ?? lead
    for (let turns = 0; next && turns < 8; turns++) next = await turn(next)
  }
}
