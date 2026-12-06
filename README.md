# Declarative Shadow DOM Streaming Lab

An interactive page for learning how a single HTTP response can fill in a page out of document order, using two HTML features and no framework:

- **Declarative Shadow DOM** (`<template shadowrootmode>`) gives each part of the page encapsulated markup and styles without registering a custom element.
- **Declarative partial updates** (`<template for>` with `<?start>` / `<?marker>` processing instructions) lets later chunks of the response patch earlier parts of the document.

The server is plain Deno: `Deno.serve` and a `ReadableStream`. There are no dependencies.

## Quick Start

```bash
deno task dev
```

Open `http://localhost:8000`. To use another port, pass it as an argument:

```bash
deno task start 8080
```

## What the Lab Shows

The bench at the top of the page runs an example page in an iframe and shows, side by side:

- **What the visitor sees**: the example page, streaming for real.
- **What the server sent**: each chunk of the response as it arrives, with its time, size and HTML.
- **When each part appears**: a timeline comparing the chosen delivery mode with the alternative, and the average wait for content under each.

### Example pages

| Example | Stands in for | What it demonstrates |
| --- | --- | --- |
| Product page | E-commerce and listing pages | A slow service in the middle of the page does not hold up the parts below it |
| Dashboard | Dashboards and reports | Four tiles backed by queries of different speeds, arriving in speed order |
| Live status | Deployments, order tracking, long jobs | A list that grows through a `<?marker>` while the rest of the page is complete |

### Delivery modes

| Mode | What the server sends | What it shows |
| --- | --- | --- |
| Out of order | Real `<?start>` / `<?marker>` markers and `<template for>` patches | Native patching, or the polyfill where the browser has no support |
| With the polyfill | Markers as comments, polyfill forced on | What an unsupported browser does with the polyfill loaded |
| No support, no script | Markers as comments, no script | What an unsupported browser does without the polyfill or with JavaScript off: placeholders stay forever |
| In order | No markers; the document top to bottom | Classic streaming, where each part waits for everything above it |

The two simulated modes work because a browser without support parses `<?start name="x">` as the comment `<!--?start name="x"-->`. Sending that comment directly produces the same DOM in a browser that does have support, and native patching ignores it.

Below the bench the page covers how the markup works, practical applications, a browser support table with a live check of the current browser, and what happens in each fallback case.

## How It Works

### 1. The shell carries the shadow roots

Each card is sent in the first chunk as a custom element with a declarative shadow root. The HTML parser attaches the shadow root as it parses, so the card and its scoped styles render immediately. The light DOM holds a named range with placeholder content:

```html
<product-reviews>
  <template shadowrootmode="open">
    <style>section { border: 1px solid; padding: 1rem; }</style>
    <section><h2>Reviews</h2><slot></slot></section>
  </template>
  <?start name="reviews"><p>Waiting for reviews...</p>
</product-reviews>
```

The `<?start>` range has no `<?end>`, so it extends to the end of its parent element.

### 2. Later chunks patch the ranges

When the data for a card is ready, the server appends a patch to the still-open response:

```html
<template for="reviews"><ul><li>Dry all night.</li></ul></template>
```

The browser replaces the contents of the `reviews` range with the template's contents. The new content is slotted into the shadow root that is already there.

### 3. Markers allow repeated updates

A `<?marker>` is a single insertion point. A patch can leave a new marker with the same name behind it, so the next patch lands after it:

```html
<template for="steps"><li>Building image</li><?marker name="steps"></template>
```

## Project Layout

| File | Purpose |
| --- | --- |
| `main.ts` | Routing, static files, and the streaming response |
| `scenarios.ts` | The example pages, and the scheduling that turns one page definition into timed chunks for each mode |
| `lab.ts` | The lab page: bench markup, explanations, support table |
| `static/lab.js` | Bench controls, the chunk viewer, the timeline, the live support check |
| `static/lab.css`, `static/demo.css` | Styles for the lab and for the example pages |
| `static/template-for-polyfill.js` | [`template-for-polyfill`](https://github.com/GoogleChromeLabs/template-for-polyfill) v0.1.1, vendored |

Routes:

- `/` is the lab.
- `/demo/<id>?mode=<mode>` is one example page on its own. `<id>` is `product`, `dashboard` or `deploy`; `<mode>` is `patch`, `polyfill`, `unsupported` or `inorder`.
- `/static/template-for-polyfill.forced.js` is the polyfill with its feature check removed, used by the `polyfill` mode.

Watch any example arrive from the command line:

```bash
curl -N "http://localhost:8000/demo/product?mode=patch"
```

## Browser Support

First version with support, as checked in December 2026:

| Feature | Chrome / Edge | Firefox | Safari |
| --- | --- | --- | --- |
| Declarative Shadow DOM (`shadowrootmode`) | 111 | 123 | 16.4 |
| `<template for>` patching | 150 | Not supported | Not supported |
| `setHTMLUnsafe()` | 124 | 123 | 17.4 |
| `setHTML()` (Sanitizer API) | 146 (sources disagree) | 148 | Not supported |
| `streamHTMLUnsafe()` and related methods | 157 | Not supported | Not supported |

The demo uses only the first two. The lab page checks all five in the browser you open it with.

## Fallback Behaviour

- **Polyfill loaded**: the page works. The polyfill needs JavaScript, applies patches from a MutationObserver so they can land slightly late, and while the document is loading it holds back a patch that is the last element parsed so far. The server writes an empty `<template>` after each patch so there is always a following element.
- **No polyfill, or JavaScript off**: the visitor sees the shell and placeholders only. The content is in the response but stays inside inert templates.
- **In-order streaming** works in every browser with no script, and is the safe floor.
- **No Declarative Shadow DOM** (browsers from before early 2024): the shadow template stays inert, so the card frame and its styles are missing and content shows unstyled.
- **Shadow roots inside a patch**: Chromium 156 attached a declarative shadow root that arrived inside a patch, but polyfill 0.1.1 dropped it. This demo keeps every shadow root in the shell.

## What Has Been Verified

All four modes were run in Chromium 156, which supports `<template for>` natively. The polyfill was exercised there through the forced copy and comment markers. It has not been run in Firefox or Safari.

## Security Notes

- Example pages have no inline scripts and are served with `Content-Security-Policy: default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'self'`.
- `style-src 'unsafe-inline'` is needed because declarative shadow roots carry their styles in inline `<style>` elements. Use hashes or nonces if you need a stricter policy.
- The lab page allows no inline scripts or styles.
- `escapeHtml()` covers text and double-quoted attribute values. It is not a sanitizer: do not use it to embed untrusted HTML.

## Adding an Example

Add a scenario to the `scenarios` array in `scenarios.ts`. Regions are listed in document order and come in three kinds:

```typescript
{ kind: 'static', tag: 'page-intro', title: 'Intro', html: '<p>Sent with the shell.</p>' }

{ kind: 'slot', tag: 'page-stats', title: 'Stats', name: 'stats',
  source: 'stats service', atMs: 2000, html: '<p>Replaces the placeholder once.</p>' }

{ kind: 'feed', tag: 'page-log', title: 'Log', name: 'log', initial: '<li>Started</li>',
  items: [{ atMs: 1000, label: 'Step', html: '<li>Appended later</li>' }] }
```

The picker, the timeline and all four delivery modes are derived from that definition. In a real application, replace the fixed `atMs` delays with the data fetches and write each patch when its fetch resolves.

## Requirements

Deno 2. Developed against 2.4.2 and re-tested on 2.9.8.

## Learn More

- [Declarative partial updates (Chrome for Developers)](https://developer.chrome.com/blog/declarative-partial-updates)
- [The template element (HTML Standard)](https://html.spec.whatwg.org/multipage/scripting.html#the-template-element)
- [Using shadow DOM (MDN)](https://developer.mozilla.org/en-US/docs/Web/API/Web_components/Using_shadow_DOM)
- [template-for-polyfill](https://github.com/GoogleChromeLabs/template-for-polyfill)
- [Deno.serve](https://docs.deno.com/api/deno/~/Deno.serve)

## License

`static/template-for-polyfill.js` is copyright Google LLC, Apache-2.0.
