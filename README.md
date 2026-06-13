# Presentation Companion
### The London Oratory School · Department *of* Mathematics

A glassmorphism overlay for live lessons. Your **Google Slides** or **Office 365**
deck fills the screen; a floating companion sits on top with three teaching tools —
a countdown timer, an instant question re-tester, and a formative-assessment
takeover — each a keystroke away.

This is a **zero-build, zero-install** app (the same approach as the SCHEMA studio in
this project). No Node, no npm — the requested Next.js/GSAP/Three.js stack is delivered
here as plain ES + CDN libraries so it runs straight off this machine.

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

1. **Paste an embed link** on the setup screen and press *Begin lesson*.
   - *Google Slides* → File → Share → Publish to web → Embed. A normal `/edit` or
     `/pub` link works too — it's converted to `/embed` automatically.
   - *Office 365* → File → Share → Embed → copy the `src` (ends `action=embedview`).
2. The slide fills the viewport; the **glass mini-bar** docks to the right edge.
3. Click a tool — or use the keyboard.

### Keyboard shortcuts (in presentation mode)

| Key | Action |
|-----|--------|
| `T` | Toggle the **Timer** panel |
| `Q` | Toggle the **Question re-tester** |
| `A` | Launch / dismiss the **Assessment** overlay |
| `Esc` | Close the open overlay → panel → then exit to setup |

> **One caveat:** once you click *inside* the slide iframe, keystrokes go to Google/
> Microsoft, not to this page, so the shortcuts pause until you click back on the
> page (e.g. the mini-bar). Every tool also has a clickable control, so nothing
> depends on the keyboard.

---

## The three tools

- **Countdown timer** — presets (5/10/15/30 min) or a custom `MM:SS`; Start/Pause/Reset;
  a GSAP-ticked progress ring that shifts **calm blue → amber → red** as time runs out.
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
  index.html                 Shell: setup + presentation views, sidebar, overlays
  assets/css/style.css        Glassmorphism dark design system (navy/gold), brand
  assets/js/retester.js       Tool 2 — regex re-roll engine (named-group master regex)
  assets/js/timer.js          Tool 1 — countdown + GSAP progress ring
  assets/js/assessment.js     Tool 3 — MCQ/True-False builder + full-screen takeover
  assets/js/sidebar.js        Floating glass sidebar: GSAP spring, tabs, scene mount
  assets/js/app.js            Boot, view switching, URL normalise, global shortcuts
  lib/three-scene.js          Three.js particle field for the expanded panel
```

## Design system

Deep navy `#0a0f1e` base, frosted glass panels `rgba(255,255,255,.08)`, accent gold
`#c9a84c`, alert red `#e63946`. **Book Antiqua / Georgia** serif throughout; **Inter**
for small UI labels and controls only. All primary motion is GSAP; panel open/close
uses transform + opacity only, to stay jank-free.
