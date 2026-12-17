/**
 * The page: a seat for each of the cast, the thread, and the box you write in. What happens in the
 * conversation is in conversation.ts, and what the faces do about it is in faces.ts.
 */
import 'smugshot-character'
import { label, script } from './answers'
import { agents, you, type Member } from './cast'
import { converse, type Kind } from './conversation'
import { react, watch, type Cast } from './faces'
import './style.css'

const $ = <T extends HTMLElement>(selector: string) => document.querySelector(selector) as T
const make = <K extends keyof HTMLElementTagNameMap>(tag: K, className = '', text = '') =>
  Object.assign(document.createElement(tag), { className, textContent: text })

/* ---------- Seats: a character each, with what they're doing ---------- */

const doing: Record<string, string> = {
  typing: 'typing…', thinking: 'thinking…', working: 'working…', speaking: 'answering',
  'needs-input': 'waiting for you', error: 'something went wrong', refused: 'declined', dozing: 'dozing',
}

const cast: Cast = {}
for (const member of [...agents, you] as Member[]) {
  const face = document.createElement('smugshot-character')
  Object.assign(face, { size: 96, ariaLabel: member.name })
  if (member.code) face.character = member.code
  else face.seed = member.seed
  if (member === you) face.doze = 0
  const status = make('span', 'status')
  const name = make('span', 'name', member.name)
  const seat = make('figure', 'seat')
  face.addEventListener('statechange', ({ detail }) => {
    status.textContent = doing[detail.state] ?? ''
    // Whoever has the floor gets a ring. Everyone stays in full view, so that their reactions show.
    seat.classList.toggle('on', ['thinking', 'working', 'speaking', 'needs-input'].includes(detail.state))
  })
  seat.append(face, make('figcaption'))
  seat.lastElementChild!.append(name, make('span', 'role', member.role), status)
  // The seat takes a softer shade of the character's own background.
  seat.style.setProperty('--tint', `${face.avatar?.colors.background ?? '#e6e6e6'}33`)
  $('#seats').append(seat)
  cast[member.name] = face
}
watch(cast)
// Try them from the console: cast.Ada.express('happy')
Object.assign(window, { cast })

/* ---------- The thread ---------- */

const thread = $<HTMLOListElement>('#thread')

function line(kind: Kind, who: string, text: string) {
  const item = make('li', kind)
  const words = make('p', '', text)
  if (kind !== 'note') item.append(make('span', 'who', who))
  item.append(words)
  thread.append(item)
  const show = (text: string) => {
    words.textContent = text
    item.scrollIntoView({ block: 'end', behavior: 'smooth' })
  }
  show(text)
  return show
}

/* ---------- You ---------- */

const form = $<HTMLFormElement>('#composer')
const input = $<HTMLTextAreaElement>('#message')
const send = $<HTMLButtonElement>('#send')
let waiting: ((text: string) => void) | undefined

/** Lets you write, and gives what you send. In a recording, what you said is typed in for you. */
function hear(prompt: string): Promise<string> {
  input.placeholder = prompt
  input.disabled = send.disabled = false
  const promise = new Promise<string>((resolve) => (waiting = resolve))
  const next = script.shift()
  if (next) typeIn(next)
  else input.focus()
  return promise
}

async function typeIn(text: string) {
  await new Promise((resolve) => setTimeout(resolve, 1200))
  for (let typed = 1; typed <= text.length; typed++) {
    input.value = text.slice(0, typed)
    input.dispatchEvent(new Event('input'))
    await new Promise((resolve) => setTimeout(resolve, 45))
  }
  await new Promise((resolve) => setTimeout(resolve, 500))
  form.requestSubmit()
}

input.addEventListener('input', () => {
  if (input.value.trim()) react({ type: 'typing' }, cast, you.name)
  else cast[you.name].enter('idle')
})
input.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault()
    form.requestSubmit()
  }
})
form.addEventListener('submit', (event) => {
  event.preventDefault()
  const text = input.value.trim()
  if (!text || !waiting) return
  input.value = ''
  input.placeholder = 'The team is on it…'
  input.disabled = send.disabled = true
  const resolve = waiting
  waiting = undefined
  resolve(text)
})

$('#source').textContent = label
$('#again').addEventListener('click', () => location.reload())
converse({ cast, line, hear })
