# Presentation Companion
### The London Oratory School · Department *of* Mathematics

A glassmorphism overlay for live lessons. **Upload a `.pptx`** (rendered entirely in
your browser) — or fall back to a **Google Slides / Office 365** embed link — and a
floating companion sits on top with three teaching tools: a countdown timer, an
instant question re-tester, and a formative-assessment takeover, each a keystroke away.

This is a **zero-build, zero-install** app (the same approach as the SCHEMA studio in
this project). No Node, no npm — the requested Next.js/GSAP/Three.js stack is delivered
here as plain ES + CDN libraries so it runs straight off this machine. The `.pptx`
renderer (PPTXjs + JSZip) is **lazy-loaded from CDN only when you upload a file**, so
the core tools stay fast and work offline-ish even if it never loads.

---

## Running it

### 1. Just open the file
Double-click **`companion/index.html`**.

> GSAP, Three.js and the Inter web-font load from a CDN, so the first open needs an
> internet connection. If a library is unavailable the app still works — animations are
> skipped and the particle background falls back to plain glass.

### 2. Serve it locally (optional, recommended)
Some embed providers behave better over a real `http://` origin:

```powershell
powershell -ExecutionPolicy Bypass -File tools\serve.ps1 -Port 8123
```

Then visit <http://localhost:8123/companion/>. (`serve.ps1` lives at the project root
and serves the whole tree, so it covers both SCHEMA and the Companion.)

---

## Using it

On the setup screen, **either**:

1. **Drop / browse a `.pptx`** (primary). It's parsed and rendered *in your browser* —
   no file ever leaves the device, so it sidesteps school network/OneDrive embedding
   restrictions. The file name and slide count appear once parsed; press *Begin lesson*.
2. **Or embed from URL** (fallback). Paste a Google Slides or Office 365 link.
   - *Google Slides* → File → Share → Publish to web → Embed. A normal `/edit` or
     `/pub` link works too — it's converted to `/embed` automatically.
   - *Office 365* → File → Share → Embed → copy the `src` (ends `action=embedview`).

A `.pptx` always takes priority over a pasted URL. The slide fills the viewport; the
**glass mini-bar** docks to the right edge. Click a tool — or use the keyboard.

### Keyboard shortcuts (in presentation mode)

| Key | Action |
|-----|--------|
| `← / →` | Previous / next slide *(uploaded `.pptx` only)* |
| `T` | Toggle the **Timer** panel |
| `Q` | Toggle the **Question re-tester** |
| `A` | Launch / dismiss the **Assessment** overlay |
| `Esc` | Close the open overlay → panel → then exit to setup |

For an uploaded `.pptx`, the mini-bar shows a **Slide _n_ of _N_** counter with **‹ / ›**
buttons directly beneath it (they grey out at the first/last slide). Arrow-key navigation
and the tool shortcuts coexist; nothing floats over the slide.

> **Caveat (URL-embed mode only):** once you click *inside* an embedded Slides/365
> iframe, keystrokes go to Google/Microsoft, so shortcuts pause until you click back
> on the page. **Uploaded `.pptx` mode has no iframe, so all shortcuts always work.**
> Every tool also has a clickable control regardless.

> **Very large, image-heavy decks** (tens of MB) parse slowly because the in-browser
> unzip is synchronous; typical KS3 maths decks render in well under a second.

### Rendering fidelity (important)

PPTXjs is a best-effort **static** renderer. It does **not** replay PowerPoint
**animations / build steps / slide transitions** (every element is shown in its final
state), and it **ignores image crop rectangles** (a cropped picture is drawn from the
full original image, so it can look stretched or show too much). Charts and embedded
video also aren't rendered.

If a deck relies on those, you have two good options:

1. **Use "Or embed from URL"** (Google Slides / Office 365). That renders through
   Google's / Microsoft's own engine, so animations, crops and everything else are
   pixel-perfect. Best when fidelity matters and the embed isn't network-blocked.
2. **Bake the crops into the upload deck:** in PowerPoint, select the pictures →
   *Picture Format → Compress Pictures → tick "Delete cropped areas of pictures"* →
   save. The crop becomes part of the image, so the upload path then shows it correctly.

---

## The three tools

- **Countdown timer** — presets (5/10/15/30 min) or a custom `MM:SS`; Start/Pause/Reset;
  a GSAP-ticked progress ring that shifts **calm blue → amber → red** as time runs out.
  The digits sit in a **solid deep-navy card with glowing gold figures** and a thick,
  bright ring, so they stay legible even over a white slide. While the timer runs and
  the companion is collapsed, a **compact mini-ring with the remaining `MM:SS`** appears
  in the mini-bar — the time is always visible at a glance.
- **Question re-tester** — paste a maths question; the numbers are re-rolled to new but
  *coherent* values. Integers and decimals keep their magnitude and decimal places;
  fractions stay proper/improper; ratios stay small wholes; percentages snap to nice
  multiples of 5; money keeps its pence; `ax ± b = c` and `ax = b` are rebuilt so the
  solution stays a whole number. **Units (cm, £, km/h, …) are preserved.**
- **Formative assessment** — build a 4-option MCQ or True/False, mark the correct
  answer, and launch a full-screen takeover with large tappable cards and a
  *Reveal answer* highlight. *Esc* (or *Close*) returns to the slide seamlessly.

---

## What's inside

```
companion/
  index.html                 Shell: setup (upload + URL) + presentation views, overlays
  assets/css/style.css        Glassmorphism dark design system (navy/gold), brand
  assets/js/pptx.js           .pptx upload → in-browser render (PPTXjs, lazy CDN) + nav
  assets/js/retester.js       Tool 2 — regex re-roll engine (named-group master regex)
  assets/js/timer.js          Tool 1 — countdown + GSAP ring + collapsed-bar mini-ring
  assets/js/assessment.js     Tool 3 — MCQ/True-False builder + full-screen takeover
  assets/js/sidebar.js        Floating glass sidebar: GSAP spring, tabs, scene mount
  assets/js/app.js            Boot, upload/URL flow, slide nav, global shortcuts
  lib/three-scene.js          Three.js particle field for the expanded panel
```

## .pptx rendering notes

Parsing is **100% client-side** (an object URL is read in-browser; nothing is uploaded).
PPTXjs ships against the **JSZip v2** API, lazy-loaded from CDN with its dependencies
(jQuery, JSZip, jszip-utils, filereader, **d3 + nv.d3**, pptxjs) on first upload.

Notes / shims applied in `pptx.js`:

- **`Object.prototype.set` is neutralised.** PPTXjs adds an *enumerable* `set` helper to
  `Object.prototype`. GSAP walks enumerable properties when starting a tween, hits that
  inherited `set`, and it throws *"Cannot read properties of undefined (reading 'length')"*
  — which breaks **every GSAP animation after an upload** (the file-info fade, surfaced as
  a bogus "could not render this file", and all the tool-panel/overlay buttons). We
  pre-seed a **non-enumerable** `set` before PPTXjs loads so its assignment stays
  non-enumerable and GSAP never sees it.
- **d3 + nv.d3 are loaded** even though most lessons have no charts — PPTXjs references
  them in code paths that ordinary real-world decks hit, and without them it throws
  *"nv is not defined"* and renders nothing.
- `JSZip.prototype.load` is wrapped to convert an **ArrayBuffer → binary string** first
  (the raw-ArrayBuffer path hangs).
- `JSZipUtils.getBinaryContent` is rerouted through **`fetch()`** (its XHR hangs on
  `blob:` object URLs).
- PPTXjs converts inside a FileReader callback, so a parse failure surfaces as an
  *uncaught* error rather than a rejected promise. `waitForRender` watches for that and
  **rejects promptly with the real message** (e.g. on a deck feature PPTXjs can't handle)
  instead of hanging — the setup screen then shows that message under the drop zone.

## Design system

Deep navy `#0a0f1e` base, frosted glass panels `rgba(255,255,255,.08)`, accent gold
`#c9a84c`, alert red `#e63946`. **Book Antiqua / Georgia** serif throughout; **Inter**
for small UI labels and controls only. All primary motion is GSAP; panel open/close
uses transform + opacity only, to stay jank-free.
