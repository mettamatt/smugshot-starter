import type { IncomingMessage, ServerResponse } from 'node:http'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import { chat } from './server/chat.ts'

/** Runs server/chat.ts at /api/chat, in `npm run dev` and `npm run preview`. */
function api(): Plugin {
  const handle = async (req: IncomingMessage, res: ServerResponse) => {
    const body: Buffer[] = []
    for await (const chunk of req) body.push(chunk)
    const stop = new AbortController()
    res.on('close', () => stop.abort())
    const response = await chat(
      new Request('http://localhost/api/chat', {
        method: req.method,
        headers: { 'content-type': 'application/json' },
        body: req.method === 'POST' ? Buffer.concat(body) : undefined,
        signal: stop.signal,
      }),
    )
    res.writeHead(response.status, Object.fromEntries(response.headers))
    try {
      for await (const chunk of response.body ?? []) res.write(chunk)
    } catch {
      // The page went away, or Claude stopped part way. The page sees the stream end early.
    }
    res.end()
  }
  return {
    name: 'api',
    configureServer: (server) => void server.middlewares.use('/api/chat', handle),
    configurePreviewServer: (server) => void server.middlewares.use('/api/chat', handle),
  }
}

/**
 * The policy a strict site would have, which the characters work under. Only in builds,
 * because the dev server needs inline styles. Try it with `npm run build && npm run preview`.
 */
const policy = "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'"

function strict(): Plugin {
  return {
    name: 'strict',
    apply: 'build',
    transformIndexHtml: (html) => html.replace('<head>', `<head>\n    <meta http-equiv="Content-Security-Policy" content="${policy}">`),
  }
}

export default defineConfig(({ mode }) => {
  // ANTHROPIC_API_KEY from .env, for the server only. Nothing without VITE_ in front reaches the page.
  Object.assign(process.env, loadEnv(mode, process.cwd(), 'ANTHROPIC_'))
  return {
    plugins: [react(), api(), strict()],
    // The characters' artwork is most of it, and it all draws on the first screen.
    build: { chunkSizeWarningLimit: 600 },
  }
})
