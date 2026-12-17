# Smugshot starter

A small multi-agent chat with animated characters. Three AI agents and you work through one thread, each with a face
that thinks, uses tools, answers with a feeling, waits for you, and looks at whoever is talking.

![Ada, Theo and June working through a thread with you](media/demo.gif)

Plain HTML and TypeScript with Vite, no framework, and [the same in React](#react). The characters come from
[`smugshot-character`](https://www.npmjs.com/package/smugshot-character), a custom element. Its docs are at
[getsmugshot.com/docs](https://getsmugshot.com/docs/).

## Run it

```sh
npm install
npm run dev
```

It plays a recorded conversation, so it needs no key. **Start over** plays it again.

## Talk to Claude

1. Give the server a key: put `ANTHROPIC_API_KEY=…` in a file called `.env`, or sign in with `ant auth login`.
2. In `src/answers.ts`, change `'./recorded'` to `'./live'`.
3. `npm run dev`, and say something to the team.

That's the whole change. Recorded and live answers reach the page the same way, as the Anthropic SDK streams to a
browser, so everything else stays as it is. The key stays on the server, in `server/chat.ts`. It uses Claude Opus 5.5
at low effort. The model is one line there.

To record your own conversation, talk to them, then run `copy(recording)` in the browser console and paste it into
`src/recording.json`.

## Where things are

| File | What it does |
| --- | --- |
| `src/cast.ts` | Who's in the thread: names, roles, how they talk, their tools, and what they're working on |
| `src/faces.ts` | Who looks at whom, and how the others take what one of them says |
| `src/conversation.ts` | The conversation, with no page in it: each agent's turn (ask, follow the answer, run its tools) and who speaks next |
| `src/main.ts` | The page: the seats, the thread, and the box you write in |
| `src/answers.ts` | Where answers come from: recorded or live |
| `src/tools.ts` | The agents' tools. `run_tests` is pretend. `ask_user` is answered by you |
| `src/live.ts` | Real answers, from `server/chat.ts` |
| `src/recorded.ts`, `src/recording.json` | Recorded answers, played at the pace they came |
| `server/chat.ts` | Asks Claude with your key. Only `Request` and `Response`, so it also runs in a Next.js route, on Cloudflare, Deno or Bun |
| `vite.config.ts` | Runs the server at `/api/chat`, and adds a strict Content Security Policy to builds |
| `src/style.css` | The look |

## Where each behavior lives

| Behavior | Where |
| --- | --- |
| Thinking, using a tool, answering, done, errors | The element, from `face.follow(stream)` in `turn()` in `conversation.ts` |
| A feeling with each answer | `feelingPrompt()` in `server/chat.ts` asks for it. `follow()` shows it. `readFeeling()` in `conversation.ts` hides it from the text |
| The others look at whoever speaks | `watch()` in `faces.ts` |
| The others react to a feeling | `reactions` in `faces.ts` |
| Asking you, and waiting | The `ask_user` tool, handled in `turn()`. Its face is the `asking` case in `faces.ts` |
| Your seat typing | The `typing` case in `faces.ts`, called by the page as you type |
| What each seat says it's doing | `doing` in `main.ts`, from the element's `statechange` event |
| Who speaks next | `handedTo()` in `conversation.ts`: whoever an agent names with an @, or you |
| What each agent remembers | `histories` in `conversation.ts`. Each agent has its own conversation with Claude, and sees the others' lines with their names |

## Change the cast

- **Add an agent:** add it to `agents` in `src/cast.ts`. The page gives it a seat, and the server gives it its instructions.
  The recording has no answers from it, so it only watches and reacts until you talk to Claude, or record a new one.
- **Change a face:** `seed` is any text, and the same text is always the same person. To use someone made at
  [getsmugshot.com/make](https://getsmugshot.com/make/), put the short code from **Copy code** in `code`.
- **Add a tool:** describe it in `tools` in `src/tools.ts`, run it in `run()`, and name it in the agent's `tools`.

A seed may draw someone a little different after a minor version of the package that changes the artwork. A short code
never does.

## Other providers

The element reads OpenAI's Responses, Chat Completions and Realtime events, the Vercel AI SDK's, and AG-UI's, as well as
Anthropic's. `face.follow(stream)` takes any of them, and `face.notice(event)` takes them one at a time. What changes is
your own code around it:

- `server/chat.ts` calls your provider, and streams its events to the page.
- `src/live.ts` turns the response into a stream of those events.
- `turn()` in `conversation.ts` reads their text and tool calls. That's the part that knows Anthropic's events:
  `content_block_delta`, `finalMessage()` and `stop_reason`.

With the AI SDK's `useChat`, pass its status instead: `face.notice(status)`, and the feeling with `face.feel()`.
The docs show how, under [Following an AI](https://getsmugshot.com/docs/#following-an-ai).

## Put it in your app

1. `npm install smugshot-character`, and `import 'smugshot-character'` once.
2. One `<smugshot-character>` for each agent, with a `seed` or `character` and an `aria-label`.
3. Hand each agent's stream to its face: `for await (const event of face.follow(stream)) { … }`.
4. Copy `src/faces.ts` for the looks and reactions, and call `react()` where your app does those things.
5. For feelings, add `feelingPrompt()` to the agent's instructions, show text through `readFeeling()`, and keep the
   markers in the history you send back, or agents stop writing them.

## React

The same app in React 19 is in `react/`, and runs on its own:

```sh
cd react
npm install
npm run dev
```

Only the page is different: `react/src/App.tsx` instead of `src/main.ts`. The conversation, the cast, the faces, the
tools, the server and the recording are the same files, copied so that the folder stands on its own. Its `.env` goes in
`react/`.

The element needs no wrapper. Three things are worth copying:

- `react/src/smugshot.d.ts` tells JSX about `<smugshot-character>`, with its properties typed.
- React 19 sets properties on custom elements, so `size={96}` and `doze={0}` are numbers, not text.
- Each seat hands its element to the conversation through a `ref`, and listens for `statechange` in an effect. The
  conversation calls `follow()`, `express()` and `look()` on those elements directly, not through state, so a face
  changing doesn't render anything.

## Good to know

- **Strict pages:** the characters add no `<style>` and no style attributes, and make no requests. `npm run build` adds
  a strict Content Security Policy to prove it. Try it with `npm run preview`.
- **Before you put it online:** `server/chat.ts` doesn't check who is asking, so anyone who can reach it spends your credits.
- **Motion:** the characters follow the system's Reduce Motion setting.

## License

MIT, in `LICENSE`. The package has its own license and third-party notices, in `node_modules/smugshot-character`.
