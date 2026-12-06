// Streaming lab for Declarative Shadow DOM and <template for> patching.
// No framework: Deno.serve plus a ReadableStream.
//
//   /                      the lab: controls, explanations, support table
//   /demo/<id>?mode=<mode> one example page, streamed in the chosen mode
//   /static/<file>         styles, the lab script, and the polyfill

import { renderLab } from './lab.ts'
import { type Chunk, findScenario, type Mode, modes, plan } from './scenarios.ts'

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/** Writes each chunk at its scheduled time. Timing state is local to the request. */
async function* stream(chunks: Chunk[], name: string): AsyncGenerator<string> {
  const startedAt = performance.now()
  const elapsed = () => Math.round(performance.now() - startedAt)
  for (const chunk of chunks) {
    await delay(Math.max(0, chunk.sendAtMs - elapsed()))
    yield chunk.html
    console.log(`${name} [${elapsed()}ms] sent ${chunk.html.length} characters`)
  }
}

// ---------------------------------------------------------------------------
// Static files
// ---------------------------------------------------------------------------

const staticTypes: Record<string, string> = {
  'lab.css': 'text/css; charset=utf-8',
  'demo.css': 'text/css; charset=utf-8',
  'lab.js': 'text/javascript; charset=utf-8',
  'template-for-polyfill.js': 'text/javascript; charset=utf-8',
}

const readStatic = (file: string) =>
  Deno.readTextFile(new URL(`./static/${file}`, import.meta.url))

// The polyfill returns immediately when the browser supports <template for>.
// The forced copy has that check removed, so the lab can show the polyfill
// working in a browser that would not otherwise need it.
const supportCheck = 'if("htmlFor"in HTMLTemplateElement.prototype)return;'
const polyfillSource = await readStatic('template-for-polyfill.js')
if (!polyfillSource.includes(supportCheck)) {
  throw new Error('template-for-polyfill.js changed: update supportCheck in main.ts')
}
const forcedPolyfill = polyfillSource.replace(supportCheck, '')

// ---------------------------------------------------------------------------
// Routing
// ---------------------------------------------------------------------------

const htmlHeaders = (contentSecurityPolicy: string) => ({
  'Content-Type': 'text/html; charset=utf-8',
  'Cache-Control': 'no-store',
  'Content-Security-Policy': contentSecurityPolicy,
})

const handler = async (request: Request): Promise<Response> => {
  const url = new URL(request.url)
  const { pathname } = url

  if (pathname === '/') {
    return new Response(renderLab(), {
      headers: htmlHeaders(
        "default-src 'none'; script-src 'self'; style-src 'self'; frame-src 'self'; connect-src 'self'",
      ),
    })
  }

  if (pathname.startsWith('/demo/')) {
    const scenario = findScenario(pathname.slice('/demo/'.length))
    if (!scenario) return new Response('Unknown example', { status: 404 })

    const requested = url.searchParams.get('mode') as Mode
    const mode = modes.includes(requested) ? requested : 'patch'
    const options = {
      fail: url.searchParams.get('fail') === '1',
      reserve: url.searchParams.get('reserve') !== '0',
    }
    const body = ReadableStream.from(stream(plan(scenario, mode, options), `${scenario.id}/${mode}`))
      .pipeThrough(new TextEncoderStream())

    return new Response(body, {
      headers: htmlHeaders(
        // No inline scripts. Inline <style> is how a declarative shadow root
        // carries its scoped styles, so that stays allowed.
        "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'self'",
      ),
    })
  }

  if (pathname === '/static/template-for-polyfill.forced.js') {
    return new Response(forcedPolyfill, {
      headers: { 'Content-Type': staticTypes['template-for-polyfill.js'] },
    })
  }

  if (pathname.startsWith('/static/')) {
    const file = pathname.slice('/static/'.length)
    if (!Object.hasOwn(staticTypes, file)) return new Response('Not found', { status: 404 })
    return new Response(await readStatic(file), {
      headers: { 'Content-Type': staticTypes[file], 'Cache-Control': 'no-cache' },
    })
  }

  if (pathname === '/health') {
    return Response.json({ status: 'ok', timestamp: new Date().toISOString() })
  }

  return new Response('Not found', { status: 404 })
}

// Optional first argument overrides the port: deno task start 8080
const port = Number(Deno.args[0] ?? 8000)
Deno.serve({ port }, handler)
