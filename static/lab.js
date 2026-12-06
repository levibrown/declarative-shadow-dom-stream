// Drives the bench on the lab page. The example pages themselves stream
// without this script; it only switches between them and shows what arrived.

const data = JSON.parse(document.getElementById('lab-data').textContent)
const state = { scenario: data.scenarios[0].id, mode: 'patch', fail: false, reserve: true }

const stage = document.getElementById('stage')
const wire = document.getElementById('wire')
const rows = document.getElementById('rows')
const verdict = document.getElementById('verdict')
const otherLabel = document.getElementById('other-label')
const shift = document.getElementById('shift')
const optFail = document.getElementById('opt-fail')
const optReserve = document.getElementById('opt-reserve')

const seconds = (ms) => `${(ms / 1000).toFixed(1)} s`
const el = (tag, className, text) => {
  const node = document.createElement(tag)
  if (className) node.className = className
  if (text !== undefined) node.textContent = text
  return node
}

// --- Wire: read the same response the iframe is loading, chunk by chunk ----

let request = null

function describe(text, index) {
  // Every patch chunk also carries a line for the screen-reader log; leave
  // that out of the label.
  const names = [...text.matchAll(/<template for="([^"]+)"/g)]
    .map((m) => m[1])
    .filter((name) => name !== 'status')
  let what
  if (index === 0) {
    what = state.mode === 'inorder' ? 'Start of the document' : 'Shell: every card, with placeholders'
  } else if (names.length) {
    what = `Patch for ${names.join(', ')}`
  } else {
    what = 'Next part of the document'
  }
  if (index > 0 && text.includes('</html>')) what += ', then the end'
  return { what, isPatch: names.length > 0 }
}

function addWireEntry(text, index, elapsedMs) {
  const { what, isPatch } = describe(text, index)
  const item = el('li', isPatch ? 'is-patch' : '')

  const meta = el('div', 'meta')
  meta.append(
    el('span', 'at', `${Math.round(elapsedMs)} ms`),
    el('span', 'what', what),
    el('span', 'size', `${new Blob([text]).size.toLocaleString()} bytes`),
  )

  const details = el('details')
  details.open = text.length < 600
  const pre = el('pre')
  pre.append(el('code', '', text.trim()))
  details.append(el('summary', '', 'HTML in this chunk'), pre)

  item.append(meta, details)
  wire.append(item)
  wire.scrollTop = wire.scrollHeight
}

async function readWire(url) {
  request?.abort()
  request = new AbortController()
  wire.replaceChildren()
  const startedAt = performance.now()

  try {
    const response = await fetch(url, { signal: request.signal })
    const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
    for (let index = 0; ; index++) {
      const { value, done } = await reader.read()
      if (done) break
      addWireEntry(value, index, performance.now() - startedAt)
    }
  } catch (error) {
    if (error.name === 'AbortError') return
    wire.replaceChildren(el('li', 'empty', `Could not read the response: ${error.message}`))
  }
}

// --- Timeline: when each card and its content appear ----------------------

let animation = 0

function drawTimeline() {
  const scenario = data.scenarios.find((s) => s.id === state.scenario)
  const key = state.mode === 'inorder' ? 'inorder' : 'patch'
  const other = key === 'patch' ? 'inorder' : 'patch'
  const stuck = state.mode === 'unsupported'
  const scale = scenario.totalMs * 1.08
  const at = (ms) => `${(ms / scale) * 100}%`

  const place = (className, fromMs, toMs) => {
    const bar = el('span', className)
    bar.style.left = at(fromMs)
    bar.style.width = at(toMs - fromMs)
    return bar
  }
  const dot = (className, ms, title) => {
    const mark = el('span', `dot ${className}`)
    mark.style.left = at(ms)
    mark.title = title
    return mark
  }

  rows.replaceChildren()
  for (const row of scenario.rows) {
    const track = el('div', 'track')
    track.append(place('frame', row.frame[key], scale))

    if (row.kind === 'slot') {
      const waitUntil = stuck ? scale : row.events[0][key]
      track.append(place('wait', row.frame[key], waitUntil))
    }
    for (const event of row.events) {
      if (event[other] !== event[key]) {
        track.append(dot('other', event[other], `${event.label}: ${seconds(event[other])} ${other === 'inorder' ? 'in order' : 'out of order'}`))
      }
      track.append(dot(stuck ? 'lost' : 'now', event[key], `${event.label}: ${stuck ? 'arrives at' : 'appears at'} ${seconds(event[key])}`))
    }

    const line = el('div', 'row')
    line.append(el('span', 'name', row.title), track)
    rows.append(line)
  }

  const axis = el('div', 'row axis')
  const axisTrack = el('div', 'track')
  for (let ms = 0; ms <= scale; ms += 1000) {
    const tick = el('span', 'tick', `${ms / 1000}s`)
    tick.style.left = at(ms)
    axisTrack.append(tick)
  }
  axis.append(el('span', 'name', ''), axisTrack)
  rows.append(axis)

  // Verdict: the average wait is where the two strategies actually differ.
  const events = scenario.rows.flatMap((row) => row.events)
  const average = (k) => events.reduce((sum, e) => sum + e[k], 0) / events.length
  otherLabel.textContent = key === 'patch' ? 'where it would appear in order' : 'where it would appear out of order'
  if (stuck) {
    verdict.textContent = `Content never appears. ${events.length} patches arrive (the outlined diamonds) and stay unused.`
  } else if (key === 'patch') {
    verdict.textContent = `Average wait for content: ${seconds(average('patch'))}. In order it would be ${seconds(average('inorder'))}.`
  } else {
    verdict.textContent = `Average wait for content: ${seconds(average('inorder'))}. Out of order it would be ${seconds(average('patch'))}.`
  }

  // Playhead: sweeps across the tracks in step with the response.
  const playhead = el('span', 'playhead')
  rows.append(playhead)
  const firstTrack = rows.querySelector('.track')
  const startedAt = performance.now()
  cancelAnimationFrame(animation)
  const step = () => {
    const fraction = Math.min(1, (performance.now() - startedAt) / scale)
    playhead.style.left = `${firstTrack.offsetLeft + fraction * firstTrack.offsetWidth}px`
    if (fraction < 1) animation = requestAnimationFrame(step)
    else playhead.remove()
  }
  step()
}

// --- Controls -------------------------------------------------------------

let runs = 0

function run() {
  for (const button of document.querySelectorAll('[data-scenario]')) {
    button.setAttribute('aria-pressed', String(button.dataset.scenario === state.scenario))
  }
  for (const button of document.querySelectorAll('[data-mode]')) {
    button.setAttribute('aria-pressed', String(button.dataset.mode === state.mode))
  }
  for (const note of document.querySelectorAll('[data-mode-note]')) {
    note.hidden = note.dataset.modeNote !== state.mode
  }

  optFail.checked = state.fail
  optReserve.checked = state.reserve
  document.getElementById('fail-note').hidden = !state.fail
  document.getElementById('reserve-note').hidden = state.reserve
  shift.textContent = ''

  const url = `/demo/${state.scenario}?mode=${state.mode}&fail=${state.fail ? 1 : 0}&reserve=${state.reserve ? 1 : 0}`
  stage.src = `${url}&run=${++runs}`
  readWire(url)
  drawTimeline()
}

document.addEventListener('click', (event) => {
  const button = event.target.closest('button')
  if (!button) return
  const { scenario, mode, goScenario, goMode, goFail, goReserve } = button.dataset

  if (scenario) state.scenario = scenario
  else if (mode) state.mode = mode
  else if (goScenario) Object.assign(state, { scenario: goScenario, mode: 'patch' })
  else if (goMode) state.mode = goMode
  else if (goFail) Object.assign(state, { mode: 'patch', fail: true })
  else if (goReserve) Object.assign(state, { mode: 'patch', reserve: false })
  else if (button.id !== 'run') return

  if (goScenario || goMode || goFail || goReserve) {
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
    document.getElementById('bench').scrollIntoView({ behavior: calm ? 'auto' : 'smooth' })
  }
  run()
})

optFail.addEventListener('change', () => {
  state.fail = optFail.checked
  run()
})
optReserve.addEventListener('change', () => {
  state.reserve = optReserve.checked
  run()
})

// --- Layout shift: how far content moved while the example loaded ----------

// Chromium reports every unexpected movement as a layout-shift entry. Once the
// example has finished loading, add them up: 0 means nothing jumped.
stage.addEventListener('load', () => {
  const Observer = stage.contentWindow?.PerformanceObserver
  if (!Observer?.supportedEntryTypes?.includes('layout-shift')) {
    shift.textContent = 'Layout shift is not measurable in this browser.'
    return
  }
  const startedFor = runs
  // The observer only calls back when there are entries, so start from "none".
  shift.textContent = 'Layout shift while loading: none.'
  new Observer((list, observer) => {
    observer.disconnect()
    if (startedFor !== runs) return
    const total = list.getEntries().reduce((sum, entry) => sum + entry.value, 0)
    if (total >= 0.0005) {
      shift.textContent = `Layout shift while loading: ${total.toFixed(3)}. Scores above 0.1 are rated as needing improvement.`
    }
  }).observe({ type: 'layout-shift', buffered: true })
})

// --- Support: check this browser ------------------------------------------

const features = {
  dsd: 'shadowRootMode' in HTMLTemplateElement.prototype,
  patch: 'htmlFor' in HTMLTemplateElement.prototype,
  setHTMLUnsafe: 'setHTMLUnsafe' in Element.prototype,
  setHTML: 'setHTML' in Element.prototype,
  stream: 'streamHTMLUnsafe' in Element.prototype,
}

for (const cell of document.querySelectorAll('[data-feature]')) {
  const supported = features[cell.dataset.feature]
  cell.textContent = supported ? 'Supported' : 'Not supported'
  cell.className = supported ? 'is-yes' : 'is-no'
}

document.getElementById('native-note').textContent = features.patch
  ? 'This browser patches natively, so the polyfill stays idle.'
  : 'This browser has no native support, so this mode is running on the polyfill.'

run()
