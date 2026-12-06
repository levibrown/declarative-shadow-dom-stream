// The lab page: the bench that runs the examples, and the explanations around it.

import { escapeHtml, scenarios, timeline } from './scenarios.ts'

const modeLabels = [
  { id: 'patch', label: 'Out of order' },
  { id: 'polyfill', label: 'With the polyfill' },
  { id: 'unsupported', label: 'No support, no script' },
  { id: 'inorder', label: 'In order' },
]

const code = (source: string) => `<pre><code>${escapeHtml(source.trim())}</code></pre>`

const shellExample = `
<product-reviews>
  <template shadowrootmode="open">
    <style>section { border: 1px solid; padding: 1rem; }</style>
    <section><h2>Reviews</h2><slot></slot></section>
  </template>
  <?start name="reviews"><p>Waiting for reviews...</p>
</product-reviews>`

const patchExample = `
<template for="reviews">
  <ul><li>Pitched it alone in a gale. Dry all night.</li></ul>
</template>`

const markerExample = `
<ol>
  <li>Queued</li>
  <?marker name="steps">
</ol>

<!-- later: add an item and leave a new marker behind it -->
<template for="steps"><li>Building image</li><?marker name="steps"></template>`

const support = [
  {
    feature: 'dsd',
    name: 'Declarative Shadow DOM',
    detail: '<code>&lt;template shadowrootmode&gt;</code>',
    chrome: '111',
    firefox: '123',
    safari: '16.4',
  },
  {
    feature: 'patch',
    name: 'Out-of-order patching',
    detail: '<code>&lt;template for&gt;</code> with <code>&lt;?start&gt;</code> and <code>&lt;?marker&gt;</code>',
    chrome: '150',
    firefox: 'No',
    safari: 'No',
  },
  {
    feature: 'setHTMLUnsafe',
    name: 'Parsing shadow roots from script',
    detail: '<code>setHTMLUnsafe()</code>',
    chrome: '124',
    firefox: '123',
    safari: '17.4',
  },
  {
    feature: 'setHTML',
    name: 'Sanitized HTML insertion',
    detail: '<code>setHTML()</code>',
    chrome: '146',
    firefox: '148',
    safari: 'No',
  },
  {
    feature: 'stream',
    name: 'Streaming into an element from script',
    detail: '<code>streamHTMLUnsafe()</code> and related methods',
    chrome: '157',
    firefox: 'No',
    safari: 'No',
  },
]

const versionCell = (value: string) =>
  value === 'No' ? '<td class="no">Not supported</td>' : `<td>${value}</td>`

export function renderLab(): string {
  const data = JSON.stringify({ scenarios: scenarios.map(timeline) }).replaceAll('<', '\\u003c')
  const first = scenarios[0]

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Streaming HTML out of order</title>
  <link rel="stylesheet" href="/static/lab.css">
  <script type="application/json" id="lab-data">${data}</script>
  <script src="/static/lab.js" defer></script>
</head>
<body>

<header class="intro">
  <h1>One response, delivered out of order</h1>
  <p>HTML can now patch itself while it streams. The server sends the frame of
  the page straight away, then fills in each part when its data is ready,
  wherever that part sits in the document. Pick a page and a delivery mode
  below and watch what arrives.</p>
</header>

<section class="bench" id="bench" aria-label="Streaming bench">
  <div class="controls">
    <div class="group" role="group" aria-label="Example page">
      ${scenarios.map((s) =>
        `<button type="button" data-scenario="${s.id}" aria-pressed="${s === first}" title="${escapeHtml(s.summary)}">${escapeHtml(s.title)}</button>`
      ).join('\n      ')}
    </div>
    <div class="group" role="group" aria-label="Delivery mode">
      ${modeLabels.map((m, i) =>
        `<button type="button" data-mode="${m.id}" aria-pressed="${i === 0}">${m.label}</button>`
      ).join('\n      ')}
    </div>
    <button type="button" class="run" id="run">Run again</button>
  </div>

  <div class="mode-notes" aria-live="polite">
    <p data-mode-note="patch">The shell arrives with every card already in
    place. Each patch is moved into its card the moment it arrives, so a slow
    part never holds up the parts below it. <span id="native-note"></span></p>
    <p data-mode-note="polyfill" hidden>The markers are sent as comments,
    which is how a browser without support reads them, and a 2.5 kB script
    moves each patch into place. Same result as native, a beat later, and it
    needs JavaScript.</p>
    <p data-mode-note="unsupported" hidden>The same bytes, with no support and
    no script. Every patch arrives and then sits unused inside its
    <code>&lt;template&gt;</code>. The placeholders never go away.</p>
    <p data-mode-note="inorder" hidden>No patching. The server writes the
    document top to bottom, so each part waits for everything above it. Cards
    below a slow part do not exist yet.</p>
  </div>

  <div class="panes">
    <div class="pane">
      <h2>What the visitor sees</h2>
      <iframe id="stage" title="Example page" src="/demo/${first.id}?mode=patch"></iframe>
    </div>
    <div class="pane">
      <h2>What the server sent</h2>
      <ol id="wire" class="wire">
        <li class="empty">This panel needs JavaScript. The example on the left streams without it.</li>
      </ol>
    </div>
  </div>

  <div class="timeline">
    <h2>When each part appears</h2>
    <div id="rows" class="rows"></div>
    <p class="legend">
      <span class="key key-now"></span> content appears in this mode
      <span class="key key-other"></span> <span id="other-label">where it would appear in order</span>
      <span class="key key-wait"></span> card on screen, still waiting
    </p>
    <p id="verdict" class="verdict"></p>
  </div>
</section>

<main class="prose">

<section>
  <h2>How it works</h2>
  <ol class="steps">
    <li>
      <h3>Send the frame, with its styles, first</h3>
      <p>Each card is a custom element whose shadow root is written directly in
      the HTML. The parser attaches it as it reads, so the card is styled and
      on screen before any script could run. Inside the card, a named range
      holds placeholder content.</p>
      ${code(shellExample)}
      <p>The range has no <code>&lt;?end&gt;</code>, so it runs to the end of
      its parent.</p>
    </li>
    <li>
      <h3>Send each patch when its data is ready</h3>
      <p>The response stays open. When the reviews query returns, the server
      appends a template that names the range. The browser replaces the
      placeholder with the template's content, and the new content is slotted
      into the shadow root that is already there.</p>
      ${code(patchExample)}
    </li>
    <li>
      <h3>For content that keeps growing, leave a marker behind</h3>
      <p>A <code>&lt;?marker&gt;</code> is a single insertion point. A patch can
      include a fresh marker with the same name, so the next patch lands after
      it. The Live status example builds its list this way.</p>
      ${code(markerExample)}
    </li>
  </ol>
</section>

<section>
  <h2>Where this is useful</h2>
  <p>Anywhere one page depends on several data sources that answer at
  different speeds, and you would rather not ship a client framework to
  stitch them together.</p>
  <dl class="uses">
    <div>
      <dt>Product and listing pages</dt>
      <dd>Catalogue data is cached and instant. Price, stock, reviews and
      recommendations each come from their own service. Send the product
      straight away and let each service fill its own card.
      <button type="button" class="link" data-go-scenario="product">Run the product page</button></dd>
    </div>
    <div>
      <dt>Dashboards and reports</dt>
      <dd>Every tile is its own query. With in-order streaming the slowest
      tile at the top blocks all the others.
      <button type="button" class="link" data-go-scenario="dashboard">Run the dashboard</button></dd>
    </div>
    <div>
      <dt>Progress and status pages</dt>
      <dd>Deployments, order tracking, long exports, generated answers. The
      list grows through a marker while the rest of the page is already
      complete.
      <button type="button" class="link" data-go-scenario="deploy">Run the live status page</button></dd>
    </div>
    <div>
      <dt>Cached shells with personal parts</dt>
      <dd>An edge cache can serve the shell at once while the origin works out
      the signed-in parts: the basket count, the greeting, the recommendations.</dd>
    </div>
  </dl>
  <p>It is a poor fit for content that keeps changing after the response has
  ended. A response is one-way and finishes; for updates after that you still
  need a new request, server-sent events or a socket.</p>
</section>

<section>
  <h2>Where it is supported</h2>
  <p>First version of each browser with support. The last column is a live
  check of the browser you are reading this in.</p>
  <div class="table-wrap">
  <table>
    <thead>
      <tr><th scope="col">Feature</th><th scope="col">Chrome and Edge</th><th scope="col">Firefox</th><th scope="col">Safari</th><th scope="col">This browser</th></tr>
    </thead>
    <tbody>
      ${support.map((row) =>
        `<tr><th scope="row">${row.name}<br><small>${row.detail}</small></th>${versionCell(row.chrome)}${versionCell(row.firefox)}${versionCell(row.safari)}<td data-feature="${row.feature}">Needs JavaScript to check</td></tr>`
      ).join('\n      ')}
    </tbody>
  </table>
  </div>
  <p class="note">Versions were checked in December 2026 against the Chrome
  for Developers article on declarative partial updates, MDN and web.dev.
  Sources disagreed on whether Chrome 146 ships <code>setHTML()</code> by
  default; trust the live column.</p>
</section>

<section>
  <h2>What happens without support</h2>
  <dl class="fallbacks">
    <div>
      <dt>No patching support, polyfill loaded</dt>
      <dd>The page works. The polyfill finds each template after the parser
      has inserted it and moves the content. Three things differ from native:
      it needs JavaScript, a patch can land slightly late, and while the page
      is still loading it holds back a patch that is the last element parsed
      so far. This demo sends an empty <code>&lt;template&gt;</code> after
      each patch so there is always something following it.
      <button type="button" class="link" data-go-mode="polyfill">See it with the polyfill</button></dd>
    </div>
    <div>
      <dt>No patching support, no polyfill or no JavaScript</dt>
      <dd>The visitor gets the frame and the placeholders, and nothing else.
      The content is in the response but stays inside inert templates. If
      that is not acceptable for your audience, stream in order for them
      instead.
      <button type="button" class="link" data-go-mode="unsupported">See the page get stuck</button></dd>
    </div>
    <div>
      <dt>The safe floor: stream in order</dt>
      <dd>Plain top-to-bottom streaming works in every browser and needs no
      script. You lose only the reordering, so put slow parts as low in the
      document as the design allows.
      <button type="button" class="link" data-go-mode="inorder">See it in order</button></dd>
    </div>
    <div>
      <dt>No Declarative Shadow DOM</dt>
      <dd>Only browsers from before early 2024. The shadow template stays
      inert, so the card frame and its styles are missing and the content
      shows unstyled. Nothing is lost, it is just plain.</dd>
    </div>
    <div>
      <dt>A shadow root inside a patch</dt>
      <dd>Keep shadow roots in the shell, as this demo does. In testing,
      Chromium 156 attached a declarative shadow root that arrived inside a
      patch, but polyfill 0.1.1 dropped it when it copied the content
      across.</dd>
    </div>
  </dl>
</section>

</main>

<footer class="prose">
  <p>Each example is also a plain page you can open on its own, for instance
  <a href="/demo/product?mode=patch">the product page</a>, or fetch with
  <code>curl -N</code> to watch the chunks arrive.</p>
</footer>

</body>
</html>`
}
