import { Hono } from 'hono'
import { serveStatic } from 'hono/middleware'

const app = new Hono()

// Serve static files
app.use('/static/*', serveStatic({ root: './' }))

// Delay function to simulate slow API calls
const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

// Log when chunks are sent
const logChunk = (content: string, timestamp: number) => {
  const elapsed = timestamp - startTime
  console.log(`[${elapsed.toFixed(0)}ms] Chunk sent: ${content.substring(0, 50)}...`)
}

let startTime: number

// Generate custom element components with embedded styles
const generateHeaderSection = () => `
<header-section>
  <template shadowrootmode="open">
    <style>
      :host {
        display: block;
        margin: 10px 0;
      }
      .header-content {
        background: #e3f2fd;
        border: 1px solid #90caf9;
        border-radius: 8px;
        padding: 20px;
      }
      .header-content h2 {
        margin: 0 0 10px 0;
        color: #1565c0;
        font-size: 1.5em;
      }
      .header-content p {
        margin: 0;
        color: #424242;
        line-height: 1.5;
      }
    </style>
    <div class="header-content">
      <h2>📰 Header Section</h2>
      <slot></slot>
    </div>
  </template>
  <p>This header section loaded after 2 seconds. It contains basic information and demonstrates the first chunk of streamed content using a custom element with Declarative Shadow DOM.</p>
</header-section>`

const generateContentSection = () => `
<content-section>
  <template shadowrootmode="open">
    <style>
      :host {
        display: block;
        margin: 10px 0;
      }
      .main-content {
        background: #f3e5f5;
        border: 1px solid #ce93d8;
        border-radius: 8px;
        padding: 20px;
      }
      .main-content h2 {
        margin: 0 0 10px 0;
        color: #7b1fa2;
        font-size: 1.5em;
      }
      .main-content p {
        margin: 0;
        color: #424242;
        line-height: 1.5;
      }
    </style>
    <div class="main-content">
      <h2>📝 Main Content</h2>
      <slot></slot>
    </div>
  </template>
  <p>This main content section loaded after 4 seconds. It represents the primary content that took longer to fetch from the server or database. The styles are fully encapsulated within the custom element's shadow DOM.</p>
</content-section>`

const generateFooterSection = () => `
<footer-section>
  <template shadowrootmode="open">
    <style>
      :host {
        display: block;
        margin: 10px 0;
      }
      .footer-content {
        background: #e8f5e8;
        border: 1px solid #a5d6a7;
        border-radius: 8px;
        padding: 20px;
      }
      .footer-content h2 {
        margin: 0 0 10px 0;
        color: #2e7d32;
        font-size: 1.5em;
      }
      .footer-content p {
        margin: 0;
        color: #424242;
        line-height: 1.5;
      }
    </style>
    <div class="footer-content">
      <h2>🔗 Footer Section</h2>
      <slot></slot>
    </div>
  </template>
  <p>This footer section loaded after 6 seconds. It might contain related links, social media, or additional information that loads last. Each custom element maintains its own isolated styles and DOM structure.</p>
</footer-section>`

// Main streaming route
app.get('/', async (c) => {
  startTime = Date.now()
  console.log(`\\n🚀 New request started at ${new Date().toISOString()}`)
  
  // Set headers for streaming
  c.header('Content-Type', 'text/html; charset=utf-8')
  c.header('Transfer-Encoding', 'chunked')
  c.header('Cache-Control', 'no-cache')

  return c.stream(async (stream) => {
    // Send initial HTML structure immediately
    const initialChunk = `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>HTML5 Custom Elements Streaming Demo</title>
    <style>
        body { 
            font-family: system-ui, -apple-system, sans-serif; 
            max-width: 800px; 
            margin: 0 auto; 
            padding: 20px;
            line-height: 1.6;
        }
        .demo-info { 
            background: #fff3cd; 
            border: 1px solid #ffeaa7; 
            padding: 20px; 
            margin-bottom: 20px; 
            border-radius: 8px; 
        }
        .chunk-log {
            background: #f8f9fa;
            border: 1px solid #dee2e6;
            padding: 15px;
            margin-bottom: 20px;
            border-radius: 8px;
            font-family: monospace;
            font-size: 14px;
        }
        .loading-placeholder {
            background: #f8f9fa;
            border: 2px dashed #dee2e6;
            border-radius: 8px;
            padding: 20px;
            margin: 10px 0;
            text-align: center;
            color: #6c757d;
        }
        .container {
            margin-top: 20px;
        }
        
        /* Custom element fallback styles (for unsupported browsers) */
        header-section:not(:defined),
        content-section:not(:defined),
        footer-section:not(:defined) {
            display: block;
            padding: 20px;
            margin: 10px 0;
            border: 1px solid #ddd;
            border-radius: 8px;
            background: #f9f9f9;
        }
    </style>
    
    <!-- Optional: Custom Element JavaScript (commented out for demo) -->
    <!--
    <script>
      // Custom element definitions for enhanced functionality
      // Uncomment to add custom behavior to the elements
      
      class HeaderSection extends HTMLElement {
        connectedCallback() {
          console.log('Header section connected to DOM');
          // Add custom behavior here (animations, interactions, etc.)
        }
        
        disconnectedCallback() {
          console.log('Header section removed from DOM');
        }
        
        attributeChangedCallback(name, oldValue, newValue) {
          console.log(\`Header attribute \${name} changed from \${oldValue} to \${newValue}\`);
        }
        
        static get observedAttributes() {
          return ['data-theme', 'loading'];
        }
      }
      
      class ContentSection extends HTMLElement {
        connectedCallback() {
          console.log('Content section connected to DOM');
          // Could add lazy loading, data fetching, etc.
        }
      }
      
      class FooterSection extends HTMLElement {
        connectedCallback() {
          console.log('Footer section connected to DOM');
          // Could add analytics tracking, social media widgets, etc.
        }
      }
      
      // Register the custom elements
      customElements.define('header-section', HeaderSection);
      customElements.define('content-section', ContentSection);
      customElements.define('footer-section', FooterSection);
      
      console.log('Custom elements registered successfully');
    </script>
    -->
</head>
<body>
    <div class="demo-info">
        <h1>🌊 HTML5 Custom Elements Streaming Demo</h1>
        <p><strong>What's happening:</strong> This page demonstrates HTTP streaming with HTML5-compliant Custom Elements and Declarative Shadow DOM. Three custom elements will load progressively:</p>
        <ul>
            <li><strong>&lt;header-section&gt;:</strong> Loads after 2 seconds</li>
            <li><strong>&lt;content-section&gt;:</strong> Loads after 4 seconds</li>
            <li><strong>&lt;footer-section&gt;:</strong> Loads after 6 seconds</li>
        </ul>
        <p><strong>Key Features:</strong></p>
        <ul>
            <li>✅ <strong>HTML5 Compliant:</strong> Passes W3C validation</li>
            <li>✅ <strong>Style Encapsulation:</strong> Each element has isolated CSS</li>
            <li>✅ <strong>No JavaScript Required:</strong> Works without custom element registration</li>
            <li>✅ <strong>Future-Ready:</strong> JavaScript can be added for enhanced behavior</li>
        </ul>
        <p>Watch the Network tab in DevTools to see the chunks being streamed!</p>
    </div>

    <div class="chunk-log">
        <strong>HTTP Chunk Log:</strong><br>
        <span id="chunk-0">✅ Initial HTML structure sent (0ms)</span><br>
        <span id="chunk-1" style="color: #6c757d;">⏳ Waiting for &lt;header-section&gt;...</span><br>
        <span id="chunk-2" style="color: #6c757d;">⏳ Waiting for &lt;content-section&gt;...</span><br>
        <span id="chunk-3" style="color: #6c757d;">⏳ Waiting for &lt;footer-section&gt;...</span>
    </div>

    <div class="container">
        <div id="content-demo">
            <!-- Loading placeholders -->
            <div class="loading-placeholder">
                <p>⏳ Loading &lt;header-section&gt; custom element...</p>
            </div>
            <div class="loading-placeholder">
                <p>⏳ Loading &lt;content-section&gt; custom element...</p>
            </div>
            <div class="loading-placeholder">
                <p>⏳ Loading &lt;footer-section&gt; custom element...</p>
            </div>
        </div>
    </div>

`
    
    await stream.write(initialChunk)
    logChunk("Initial HTML structure", Date.now())

    // Load header-section after 2 seconds
    await delay(2000)
    const headerChunk = `
    <script>
      // Replace first loading placeholder with header-section
      (function() {
        const demo = document.getElementById('content-demo');
        const placeholders = demo.querySelectorAll('.loading-placeholder');
        if (placeholders[0]) {
          // Use setHTMLUnsafe for Declarative Shadow DOM support
          const tempDiv = document.createElement('div');
          if (tempDiv.setHTMLUnsafe) {
            tempDiv.setHTMLUnsafe(\`${generateHeaderSection().replace(/`/g, '\\`')}\`);
            placeholders[0].replaceWith(tempDiv.firstElementChild);
          } else {
            // Fallback for browsers without setHTMLUnsafe
            placeholders[0].outerHTML = \`${generateHeaderSection().replace(/`/g, '\\`')}\`;
          }
        }
        
        // Update chunk log
        document.getElementById('chunk-1').innerHTML = '✅ &lt;header-section&gt; loaded (2000ms)';
        document.getElementById('chunk-1').style.color = '#28a745';
      })();
    </script>`
    
    await stream.write(headerChunk)
    logChunk("Header section custom element", Date.now())

    // Load content-section after 4 seconds total
    await delay(2000)
    const contentChunk = `
    <script>
      // Replace second loading placeholder with content-section
      (function() {
        const demo = document.getElementById('content-demo');
        const placeholders = demo.querySelectorAll('.loading-placeholder');
        if (placeholders[0]) {
          // Use setHTMLUnsafe for Declarative Shadow DOM support
          const tempDiv = document.createElement('div');
          if (tempDiv.setHTMLUnsafe) {
            tempDiv.setHTMLUnsafe(\`${generateContentSection().replace(/`/g, '\\`')}\`);
            placeholders[0].replaceWith(tempDiv.firstElementChild);
          } else {
            // Fallback for browsers without setHTMLUnsafe
            placeholders[0].outerHTML = \`${generateContentSection().replace(/`/g, '\\`')}\`;
          }
        }
        
        // Update chunk log
        document.getElementById('chunk-2').innerHTML = '✅ &lt;content-section&gt; loaded (4000ms)';
        document.getElementById('chunk-2').style.color = '#28a745';
      })();
    </script>`
    
    await stream.write(contentChunk)
    logChunk("Content section custom element", Date.now())

    // Load footer-section after 6 seconds total
    await delay(2000)
    const footerChunk = `
    <script>
      // Replace third loading placeholder with footer-section
      (function() {
        const demo = document.getElementById('content-demo');
        const placeholders = demo.querySelectorAll('.loading-placeholder');
        if (placeholders[0]) {
          // Use setHTMLUnsafe for Declarative Shadow DOM support
          const tempDiv = document.createElement('div');
          if (tempDiv.setHTMLUnsafe) {
            tempDiv.setHTMLUnsafe(\`${generateFooterSection().replace(/`/g, '\\`')}\`);
            placeholders[0].replaceWith(tempDiv.firstElementChild);
          } else {
            // Fallback for browsers without setHTMLUnsafe
            placeholders[0].outerHTML = \`${generateFooterSection().replace(/`/g, '\\`')}\`;
          }
        }
        
        // Update chunk log
        document.getElementById('chunk-3').innerHTML = '✅ &lt;footer-section&gt; loaded (6000ms)';
        document.getElementById('chunk-3').style.color = '#28a745';
      })();
    </script>`
    
    await stream.write(footerChunk)
    logChunk("Footer section custom element", Date.now())

    // Close the HTML structure
    const closingChunk = `
    
    <div class="demo-info" style="margin-top: 30px;">
        <h3>✨ Demo Complete!</h3>
        <p>All three custom elements have been loaded via HTTP streaming. Each element includes:</p>
        <ul>
            <li><strong>Declarative Shadow DOM:</strong> Automatic style encapsulation</li>
            <li><strong>Embedded CSS:</strong> Styles defined within &lt;template&gt; elements</li>
            <li><strong>Semantic HTML:</strong> Meaningful custom element names</li>
            <li><strong>Slot-based Content:</strong> Flexible content projection</li>
        </ul>
        <p><strong>HTML5 Compliance:</strong> This page passes W3C validation because:</p>
        <ul>
            <li>✅ Custom elements are valid HTML5</li>
            <li>✅ &lt;style&gt; tags inside &lt;template&gt; elements are allowed</li>
            <li>✅ Declarative Shadow DOM is part of the Web Components standard</li>
        </ul>
        <p><strong>Total loading time:</strong> 6 seconds (but the page was interactive immediately)</p>
        <p><em>Tip: Uncomment the JavaScript in the &lt;head&gt; to add custom element behaviors!</em></p>
    </div>
</body>
</html>`

    await stream.write(closingChunk)
    logChunk("Closing HTML", Date.now())
    
    const totalTime = Date.now() - startTime
    console.log(`✅ Request completed in ${totalTime}ms\\n`)
  })
})

// Health check endpoint
app.get('/health', (c) => c.json({ status: 'ok', timestamp: new Date().toISOString() }))

// Start server
const port = 8000
console.log(`🚀 HTML5 Custom Elements Streaming Demo Server starting on http://localhost:${port}`)
console.log(`📖 Open http://localhost:${port} to see the demo`)
console.log(`⚡ Watch the server logs to see HTTP chunk timing`)
console.log(`🔍 Run through HTML5 validator to confirm compliance`)

Deno.serve({ port }, app.fetch)