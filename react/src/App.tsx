/**
 * The page, in React: a seat for each of the cast, the thread, and the box you write in. What happens in
 * the conversation is in conversation.ts, and what the faces do about it is in faces.ts.
 */
import 'smugshot-character'
import type { CharacterElement, CharacterEvents } from 'smugshot-character'
import { useEffect, useRef, useState } from 'react'
import { label, script } from './answers'
import { agents, you, type Member } from './cast'
import { converse, type Kind } from './conversation'
import { react, watch, type Cast } from './faces'

const doing: Record<string, string> = {
  typing: 'typing…', thinking: 'thinking…', working: 'working…', speaking: 'answering',
  'needs-input': 'waiting for you', error: 'something went wrong', refused: 'declined', dozing: 'dozing',
}

/** Whoever has the floor gets a ring. Everyone stays in full view, so that their reactions show. */
const busy = ['thinking', 'working', 'speaking', 'needs-input']

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

function Seat({ member, onFace }: { member: Member; onFace: (face: CharacterElement) => void }) {
  const seat = useRef<HTMLElement>(null)
  const face = useRef<CharacterElement>(null)
  const [state, setState] = useState('')

  useEffect(() => {
    const character = face.current!
    onFace(character)
    // A softer shade of the character's own background. Set from script, because a style attribute
    // would break a strict Content Security Policy.
    seat.current!.style.setProperty('--tint', `${character.avatar?.colors.background ?? '#e6e6e6'}33`)
    const changed = (event: CharacterEvents['statechange']) => setState(event.detail.state)
    character.addEventListener('statechange', changed)
    return () => character.removeEventListener('statechange', changed)
  }, [])

  // A short code wins over a seed. Your own face never dozes off.
  const who = member.code ? { character: member.code } : { seed: member.seed }
  return (
    <figure ref={seat} className={busy.includes(state) ? 'seat on' : 'seat'}>
      <smugshot-character ref={face} size={96} aria-label={member.name} {...who} {...(member === you && { doze: 0 })} />
      <figcaption>
        <span className="name">{member.name}</span>
        <span className="role">{member.role}</span>
        <span className="status">{doing[state] ?? ''}</span>
      </figcaption>
    </figure>
  )
}

interface Line {
  id: number
  kind: Kind
  who: string
  text: string
}

export function App() {
  const cast = useRef<Cast>({}).current
  const [lines, setLines] = useState<Line[]>([])
  /** What's expected of you, or nothing while the team works. */
  const [prompt, setPrompt] = useState('')
  const [draft, setDraft] = useState('')
  const waiting = useRef<(text: string) => void>(undefined)
  const started = useRef(false)
  const thread = useRef<HTMLOListElement>(null)
  const box = useRef<HTMLTextAreaElement>(null)

  // The seats' effects have run by now, so every face is in the cast.
  useEffect(() => {
    // Once, although React runs effects twice in development.
    if (started.current) return
    started.current = true
    watch(cast)
    // Try them from the console: cast.Ada.express('happy')
    Object.assign(window, { cast })
    let count = 0
    converse({
      cast,
      line(kind, who, text) {
        const id = ++count
        setLines((lines) => [...lines, { id, kind, who, text }])
        return (text) => setLines((lines) => lines.map((line) => (line.id === id ? { ...line, text } : line)))
      },
      hear(prompt) {
        setPrompt(prompt)
        return new Promise((resolve) => (waiting.current = resolve))
      },
    })
  }, [])

  useEffect(() => {
    thread.current?.lastElementChild?.scrollIntoView({ block: 'end', behavior: 'smooth' })
  }, [lines])

  function write(text: string) {
    setDraft(text)
    if (text.trim()) react({ type: 'typing' }, cast, you.name)
    else cast[you.name].enter('idle')
  }

  function send(text: string) {
    const resolve = waiting.current
    if (!text.trim() || !resolve) return
    waiting.current = undefined
    setDraft('')
    setPrompt('')
    resolve(text.trim())
  }

  // In a recording, what you said is typed in for you. Otherwise the box is yours.
  useEffect(() => {
    const text = script[0]
    if (!prompt) return
    if (!text) {
      box.current?.focus()
      return
    }
    let stopped = false
    ;(async () => {
      await sleep(1200)
      for (let typed = 1; typed <= text.length && !stopped; typed++) {
        write(text.slice(0, typed))
        await sleep(45)
      }
      await sleep(500)
      if (stopped) return
      script.shift()
      send(text)
    })()
    return () => {
      stopped = true
    }
  }, [prompt])

  return (
    <>
      <header>
        <h1>
          The team <span id="source">{label}</span>
        </h1>
        <button type="button" onClick={() => location.reload()}>
          Start over
        </button>
      </header>
      <section id="seats" aria-label="Who's here">
        {[...agents, you].map((member) => (
          <Seat key={member.name} member={member} onFace={(face) => (cast[member.name] = face)} />
        ))}
      </section>
      <ol id="thread" ref={thread} aria-live="polite" aria-label="Thread">
        {lines.map((line) => (
          <li key={line.id} className={line.kind}>
            {line.kind !== 'note' && <span className="who">{line.who}</span>}
            <p>{line.text}</p>
          </li>
        ))}
      </ol>
      <form
        id="composer"
        onSubmit={(event) => {
          event.preventDefault()
          send(draft)
        }}
      >
        <textarea
          id="message"
          ref={box}
          rows={1}
          aria-label="Message"
          value={draft}
          disabled={!prompt}
          placeholder={prompt || 'The team is on it…'}
          onChange={(event) => write(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey) {
              event.preventDefault()
              send(draft)
            }
          }}
        />
        <button id="send" disabled={!prompt}>
          Send
        </button>
      </form>
    </>
  )
}
