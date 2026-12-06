// The example pages, and the logic that turns one page definition into a
// timed sequence of HTML chunks for each delivery mode.

/**
 * How a page is delivered.
 * - patch:       real <?start> / <?marker> processing instructions and
 *                <template for> patches. The polyfill is loaded and only does
 *                work where the browser has no native support.
 * - polyfill:    markers are sent as comments, which is how a browser without
 *                support parses a processing instruction, and the polyfill is
 *                forced on. Simulates an unsupported browser with the polyfill.
 * - unsupported: comment markers and no script. Simulates an unsupported
 *                browser without the polyfill, or with JavaScript off.
 * - inorder:     no patching. The document is written top to bottom and each
 *                part waits for everything above it.
 */
export type Mode = 'patch' | 'polyfill' | 'unsupported' | 'inorder'
export const modes: Mode[] = ['patch', 'polyfill', 'unsupported', 'inorder']

export interface Options {
  /** Simulate one data source failing, to show the error patch. */
  fail: boolean
  /** Hold each card's final height from the start, so arrivals do not shift the page. */
  reserve: boolean
}

export const defaultOptions: Options = { fail: false, reserve: true }

/** Sent with the shell and never changed. */
interface StaticRegion {
  kind: 'static'
  tag: string
  title: string
  html: string
}

/** A placeholder that is replaced once, when its data is ready. */
interface SlotRegion {
  kind: 'slot'
  tag: string
  title: string
  name: string
  /** What the placeholder says it is waiting for. */
  source: string
  atMs: number
  html: string
  /** Height to hold for the card before its content arrives. */
  reserve: string
  /** The slot that fails when the "fail" option is on. One per scenario. */
  fails?: true
}

/** A list that grows: each item is appended when it happens. */
interface FeedRegion {
  kind: 'feed'
  tag: string
  title: string
  name: string
  initial: string
  /** Height to hold for the card once every item has arrived. */
  reserve: string
  items: { atMs: number; label: string; html: string }[]
}

type Region = StaticRegion | SlotRegion | FeedRegion

export interface Scenario {
  id: string
  title: string
  /** One line for the picker: what kind of real page this stands in for. */
  summary: string
  /** Regions in document order. */
  regions: Region[]
}

/** Escape text for use in HTML content or a double-quoted attribute. */
export const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`)

/** Template tag that escapes every interpolated value. */
const html = (strings: TemplateStringsArray, ...values: (string | number)[]) =>
  strings.reduce((out, s, i) => out + escapeHtml(String(values[i - 1])) + s)

const reviews = [
  { who: 'Maren', stars: 5, text: 'Pitched it alone in a gale. Dry all night.' },
  { who: 'Okonkwo', stars: 4, text: 'Light enough for a three-day carry. Pegs are flimsy.' },
  { who: 'Ilse', stars: 5, text: 'Second season and the zips still run clean.' },
]

const related = ['Footprint groundsheet', 'Alloy peg set', 'Seam sealer']

export const scenarios: Scenario[] = [
  {
    id: 'product',
    title: 'Product page',
    summary: 'Fast catalogue data, a slow reviews service in the middle of the page.',
    regions: [
      {
        kind: 'static',
        tag: 'product-summary',
        title: 'Tern 2 trekking tent',
        html: '<p>Two-person, three-season shelter. 1.4 kg packed. This part comes from the catalogue cache, so it ships with the shell.</p>',
      },
      {
        kind: 'slot',
        tag: 'product-price',
        title: 'Price and stock',
        name: 'price',
        reserve: '112px',
        source: 'pricing service',
        atMs: 1200,
        html: '<p class="figure">$389</p><p>In stock. Order by 3 pm for dispatch today.</p>',
      },
      {
        kind: 'slot',
        tag: 'product-reviews',
        title: 'Reviews',
        name: 'reviews',
        reserve: '208px',
        fails: true,
        source: 'reviews service',
        atMs: 5000,
        html: `<ul class="reviews">${
          reviews.map((r) =>
            html`<li><strong>${r.who}</strong> <span>${r.stars} of 5</span><br>${r.text}</li>`
          ).join('')
        }</ul>`,
      },
      {
        kind: 'slot',
        tag: 'product-related',
        title: 'Often bought with',
        name: 'related',
        reserve: '124px',
        source: 'recommendations',
        atMs: 2500,
        html: `<ul>${related.map((item) => html`<li>${item}</li>`).join('')}</ul>`,
      },
    ],
  },
  {
    id: 'dashboard',
    title: 'Dashboard',
    summary: 'Four tiles backed by four queries that each take a different time.',
    regions: [
      {
        kind: 'slot',
        tag: 'kpi-revenue',
        title: 'Revenue today',
        name: 'revenue',
        reserve: '112px',
        fails: true,
        source: 'warehouse query',
        atMs: 4500,
        html: '<p class="figure">$48,210</p><p>Up 6% on last Tuesday</p>',
      },
      {
        kind: 'slot',
        tag: 'kpi-signups',
        title: 'New signups',
        name: 'signups',
        reserve: '112px',
        source: 'accounts database',
        atMs: 800,
        html: '<p class="figure">312</p><p>41 from the spring campaign</p>',
      },
      {
        kind: 'slot',
        tag: 'kpi-errors',
        title: 'Error rate',
        name: 'errors',
        reserve: '112px',
        source: 'log aggregation',
        atMs: 3000,
        html: '<p class="figure">0.42%</p><p>Within the 1% budget</p>',
      },
      {
        kind: 'slot',
        tag: 'kpi-latency',
        title: 'Slowest endpoint',
        name: 'latency',
        reserve: '112px',
        source: 'metrics store',
        atMs: 1800,
        html: '<p class="figure">840 ms</p><p>/search at the 95th percentile</p>',
      },
    ],
  },
  {
    id: 'deploy',
    title: 'Live status',
    summary: 'A progress list that grows step by step, above details that are ready early.',
    regions: [
      {
        kind: 'feed',
        tag: 'deploy-steps',
        title: 'Deploying release 214',
        name: 'steps',
        reserve: '232px',
        initial: '<li>Queued</li>',
        items: [
          { atMs: 900, label: 'Building', html: '<li>Building image</li>' },
          { atMs: 2200, label: 'Tests', html: '<li>Tests passed: 1,284 of 1,284</li>' },
          { atMs: 3600, label: 'Rollout', html: '<li>Rolling out to 3 regions</li>' },
          { atMs: 5200, label: 'Live', html: '<li>Live. Old version drained.</li>' },
        ],
      },
      {
        kind: 'slot',
        tag: 'deploy-details',
        title: 'What is in this release',
        name: 'details',
        reserve: '124px',
        fails: true,
        source: 'source control',
        atMs: 1400,
        html: '<ul><li>Fix rounding on split payments</li><li>Faster search suggestions</li><li>Dependency updates</li></ul>',
      },
    ],
  },
]

export const findScenario = (id: string) => scenarios.find((s) => s.id === id)

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------

// Every card repeats this stylesheet inside its own shadow root. The colours
// come from custom properties set on the document, which inherit through the
// shadow boundary; nothing else from the page's CSS reaches in.
const cardStyle = `
      :host { display: block; }
      section {
        box-sizing: border-box;
        height: 100%;
        padding: 14px 16px;
        border: 1px solid var(--line);
        border-radius: 10px;
        background: var(--surface);
      }
      h2 { margin: 0 0 6px; font-size: 0.82rem; font-weight: 600; color: var(--muted); }
      ::slotted(.pending) {
        border-radius: 6px;
        color: var(--muted);
        background: linear-gradient(90deg, transparent, var(--line), transparent) 0 0 / 200% 100%;
        animation: wait 1.6s linear infinite;
      }
      @keyframes wait { to { background-position: -200% 0; } }
      @media (prefers-reduced-motion: reduce) { ::slotted(.pending) { animation: none; } }`

const cardOpen = (r: Region, options: Options) => {
  // Reserving the final height up front is what keeps a late arrival from
  // pushing the rest of the page down.
  const reserve = options.reserve && r.kind !== 'static'
    ? `\n      section { min-height: ${r.reserve}; }`
    : ''
  return `
  <${r.tag}>
    <template shadowrootmode="open">
      <style>${cardStyle}${reserve}
      </style>
      <section><h2>${escapeHtml(r.title)}</h2><slot></slot></section>
    </template>
    `
}

const cardClose = (r: Region) => `
  </${r.tag}>`

/**
 * A marker as the given mode sends it. A browser without support parses
 * <?start name="x"> as the comment <!--?start name="x"-->, so sending that
 * comment reproduces what such a browser ends up with in its DOM.
 */
const marker = (kind: 'start' | 'marker', name: string, mode: Mode) =>
  mode === 'patch' ? `<?${kind} name="${name}">` : `<!--?${kind} name="${name}"-->`

/**
 * A patch. The empty template after it gives the polyfill a following sibling:
 * while the page is loading it holds back a patch that is the last element
 * parsed so far, in case that element is still incomplete.
 */
const patch = (name: string, content: string, announcement: string, mode: Mode) =>
  `
<template for="${name}">${content}</template>${announce(announcement, mode)}<template></template>`

// A swapped placeholder is silent to a screen reader. The shell ends with a
// visually hidden log, and every patch adds one short line to it through a
// marker, so each arrival is announced without reading out the whole card.
const statusName = 'status'

const statusLog = (mode: Mode) =>
  `
  <p class="visually-hidden" role="log" aria-label="Loading updates">${marker('marker', statusName, mode)}<span></span></p>`

const announce = (text: string, mode: Mode) =>
  `<template for="${statusName}">${escapeHtml(text)} ${marker('marker', statusName, mode)}</template>`

/**
 * What a slot shows. Once the response has started the status is already 200,
 * so a failed data source cannot turn into an error page: it gets its own
 * message, sent as an ordinary patch, and the rest of the page carries on.
 */
const slotContent = (r: SlotRegion, options: Options) =>
  options.fail && r.fails
    ? `<p class="failed">Unavailable: the ${escapeHtml(r.source)} timed out. <a href="">Reload</a></p>`
    : r.html

const slotAnnouncement = (r: SlotRegion, options: Options) =>
  options.fail && r.fails ? `${r.title} could not be loaded.` : `${r.title} loaded.`

const pending = (r: SlotRegion) =>
  `<p class="pending">Waiting for ${escapeHtml(r.source)}...</p>`

const head = (s: Scenario, mode: Mode) => {
  const polyfill = mode === 'patch'
    ? '\n  <script src="/static/template-for-polyfill.js"></script>'
    : mode === 'polyfill'
    ? '\n  <script src="/static/template-for-polyfill.forced.js"></script>'
    : ''
  return `<!DOCTYPE html>
<html lang="en" data-scenario="${s.id}">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(s.title)}</title>
  <link rel="stylesheet" href="/static/demo.css">${polyfill}
</head>
<body>
<main>`
}

const mainEnd = `
</main>`

const documentEnd = `
</body>
</html>`

// ---------------------------------------------------------------------------
// Scheduling
// ---------------------------------------------------------------------------

/** A piece of HTML and the earliest moment its data allows it to be sent. */
interface Segment {
  readyAtMs: number
  html: string
  /** Which region this makes visible, for the timeline. */
  row?: number
  /** Set when the segment shows the region's frame; otherwise it is content. */
  frame?: boolean
  label?: string
}

/** Out of order: everything structural up front, then patches as data arrives. */
function patchSegments(s: Scenario, mode: Mode, options: Options): Segment[] {
  const segments: Segment[] = [{ readyAtMs: 0, html: head(s, mode) }]
  const later: Segment[] = []

  s.regions.forEach((r, row) => {
    let inner: string
    if (r.kind === 'static') {
      inner = r.html
    } else if (r.kind === 'slot') {
      // No <?end>: the range runs to the end of the card, so the patch
      // replaces everything after the marker.
      inner = marker('start', r.name, mode) + pending(r)
      later.push({
        readyAtMs: r.atMs,
        html: patch(r.name, slotContent(r, options), slotAnnouncement(r, options), mode),
        row,
        label: r.title,
      })
    } else {
      // The marker sits before a closing list item. Each patch puts its new
      // item where the marker was and leaves a fresh marker behind it.
      inner = `<ol class="steps">${r.initial}${marker('marker', r.name, mode)}<li class="tail"></li></ol>`
      for (const item of r.items) {
        later.push({
          readyAtMs: item.atMs,
          html: patch(
            r.name,
            item.html + marker('marker', r.name, mode),
            `${r.title}: ${item.label}.`,
            mode,
          ),
          row,
          label: item.label,
        })
      }
    }
    segments.push({
      readyAtMs: 0,
      html: cardOpen(r, options) + inner + cardClose(r),
      row,
      frame: true,
    })
  })

  later.sort((a, b) => a.readyAtMs - b.readyAtMs)
  // Patches are written after </main>, as children of <body>. The polyfill
  // only applies its "is this element complete yet" check to patches there.
  return [
    ...segments,
    { readyAtMs: 0, html: statusLog(mode) + mainEnd },
    ...later,
    { readyAtMs: 0, html: documentEnd },
  ]
}

/** In order: the same content with no markers, written strictly top to bottom. */
function inOrderSegments(s: Scenario, options: Options): Segment[] {
  const segments: Segment[] = [{ readyAtMs: 0, html: head(s, 'inorder') }]

  s.regions.forEach((r, row) => {
    segments.push({ readyAtMs: 0, html: cardOpen(r, options), row, frame: true })
    if (r.kind === 'static') {
      segments.push({ readyAtMs: 0, html: r.html })
    } else if (r.kind === 'slot') {
      segments.push({ readyAtMs: r.atMs, html: slotContent(r, options), row, label: r.title })
    } else {
      segments.push({ readyAtMs: 0, html: `<ol class="steps">${r.initial}` })
      for (const item of r.items) {
        segments.push({ readyAtMs: item.atMs, html: item.html, row, label: item.label })
      }
      segments.push({ readyAtMs: 0, html: '</ol>' })
    }
    segments.push({ readyAtMs: 0, html: cardClose(r) })
  })

  return [...segments, { readyAtMs: 0, html: mainEnd + documentEnd }]
}

/**
 * Nothing can be sent before the segment ahead of it in the response, so a
 * segment's send time is the latest ready time seen so far.
 */
function sendTimes(segments: Segment[]) {
  let clock = 0
  return segments.map((segment) => {
    clock = Math.max(clock, segment.readyAtMs)
    return { ...segment, sendAtMs: clock }
  })
}

export interface Chunk {
  sendAtMs: number
  html: string
}

/** The chunks to write for a scenario in a mode, each with its send time. */
export function plan(s: Scenario, mode: Mode, options: Options = defaultOptions): Chunk[] {
  const timed = sendTimes(
    mode === 'inorder' ? inOrderSegments(s, options) : patchSegments(s, mode, options),
  )
  const chunks: Chunk[] = []
  for (const segment of timed) {
    const last = chunks.at(-1)
    if (last && last.sendAtMs === segment.sendAtMs) last.html += segment.html
    else chunks.push({ sendAtMs: segment.sendAtMs, html: segment.html })
  }
  return chunks
}

/** When each region's frame and content appear, under both strategies. */
export function timeline(s: Scenario) {
  const outOfOrder = sendTimes(patchSegments(s, 'patch', defaultOptions)).filter((x) => x.row !== undefined)
  const inOrder = sendTimes(inOrderSegments(s, defaultOptions)).filter((x) => x.row !== undefined)

  const rows = s.regions.map((r, row) => {
    const pick = (list: typeof outOfOrder, frame: boolean) =>
      list.filter((x) => x.row === row && Boolean(x.frame) === frame)
    const contentInOrder = pick(inOrder, false)
    return {
      title: r.title,
      kind: r.kind,
      frame: { patch: pick(outOfOrder, true)[0].sendAtMs, inorder: pick(inOrder, true)[0].sendAtMs },
      events: pick(outOfOrder, false).map((x, i) => ({
        label: x.label,
        patch: x.sendAtMs,
        inorder: contentInOrder[i].sendAtMs,
      })),
    }
  })

  return {
    id: s.id,
    title: s.title,
    totalMs: Math.max(...inOrder.map((x) => x.sendAtMs)),
    rows,
  }
}
