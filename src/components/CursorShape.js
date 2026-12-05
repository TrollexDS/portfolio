import { defineComponent, h, ref, onMounted, onUnmounted } from 'vue'
import { isLazy } from '../lazyMode.js'

const TEXT_SELECTOR = 'p, h1, h2, h3, h4, h5, h6, span, a, li, label, td, th, blockquote'

// Clickable things keep the arrow, and never get the I-beam, even when the
// pointer is over their text (a card title, a link label). Whole bento
// cards count: they open on click.
const CLICKABLE_SELECTOR = 'a[href], button:not(:disabled), [role="button"], select, summary, .bento-card'
// Asks for the plus: pointing here picks something out (the Inspect demo).
const PLUS_SELECTOR = '[data-cursor="plus"]'

/* ── Seasonal hat ───────────────────────────────────────────
   A Santa hat rides the arrow's back edge and perches on top of
   the I-beam. It leans against the pointer's movement and springs
   back past upright when it stops. Shown 1 Dec – 6 Jan; ?hat=1 or
   ?hat=0 in the URL forces it on or off to test.
─────────────────────────────────────────────────────────── */
const HAT_ON = (() => {
  if (typeof location === 'undefined') return false
  const q = new URLSearchParams(location.search).get('hat')
  if (q !== null) return q !== '0'
  const d = new Date()
  return d.getMonth() === 11 || (d.getMonth() === 0 && d.getDate() <= 6)
})()
const HAT_LEAN_PER_SPEED = 0.02   // degrees of lean per px/s of pointer speed
const HAT_LEAN_MAX       = 24     // degrees
const HAT_STIFFNESS      = 180    // spring back toward the target lean
const HAT_DAMPING        = 11     // low enough to overshoot once or twice

/* ── Shape definitions ──────────────────────────────────────
   Each shape = { start: [x,y], segs: [[cp1x,cp1y, cp2x,cp2y, ex,ey], …] }
   Drawn in 8 cubic-bézier segments, then each split in two
   (halve), so every shape has the 16 the plus needs and every
   vertex has a partner to lerp to.
   ViewBox: 0 0 28 30  →  rendered at PX per unit (20 × 21.4 px).
─────────────────────────────────────────────────────────── */

// Arrow — original path with L commands promoted to cubics
const ARROW = {
  start: [1.02, 2.21],
  segs: [
    [0.85, 1.38,   1.73,  0.72,   2.47,  1.12],   // tip curve
    [10.75, 5.28,  25.86, 13.61,  25.86, 13.61],   // right edge
    [26.62, 14.01, 26.54, 15.14,  25.72, 15.43],   // right-point curve
    [22.41, 16.61, 15.79, 18.98,  15.79, 18.98],   // to elbow
    [15.23, 19.18, 14.73, 19.55,  14.38, 20.04],   // elbow curve
    [12.30, 23.02,  8.16, 28.56,   8.16, 28.56],   // to bottom
    [7.65,  29.26,  6.55, 29.02,   6.37, 28.17],   // bottom curve
    [4.59,  19.52,  1.02,  2.21,   1.02,  2.21],   // closing edge
  ],
}

// I-beam — thin rounded rect, 8 matching segments
const BEAM = {
  start: [2, 1],
  segs: [
    [3.10,  1.00,  4.00,  1.45,   4.00,  2.50],   // top-right corner
    [4.00,  6.00,  4.00, 10.00,   4.00, 15.00],   // right side upper
    [4.00, 20.00,  4.00, 24.00,   4.00, 27.50],   // right side lower
    [4.00, 28.55,  3.10, 29.00,   2.00, 29.00],   // bottom-right corner
    [0.90, 29.00,  0.00, 28.55,   0.00, 27.50],   // bottom-left corner
    [0.00, 24.00,  0.00, 20.00,   0.00, 15.00],   // left side lower
    [0.00, 10.00,  0.00,  6.00,   0.00,  2.50],   // left side upper
    [0.00,  1.45,  0.90,  1.00,   2.00,  1.00],   // top-left corner → close
  ],
}

// Plus — two rounded bars, as 16 segments clockwise from the top bar's
// top-left: each end is two quarter arcs, each side a straight cubic.
const PLUS_L  = 11         // centre to the end of a bar, before its round end
const PLUS_W  = 2.1        // half a bar's width
const PLUS = (() => {
  const cx = 14, cy = 15, L = PLUS_L, w = PLUS_W, k = 0.5523 * w
  const segs = []
  let at = [cx - w, cy - L]
  const line = (x, y) => {
    segs.push([at[0] + (x - at[0]) / 3, at[1] + (y - at[1]) / 3, at[0] + (x - at[0]) * 2 / 3, at[1] + (y - at[1]) * 2 / 3, x, y])
    at = [x, y]
  }
  // a round end to q, bulging along (ux, uy), in two quarter arcs through its tip
  const end = (qx, qy, ux, uy) => {
    const dx = (qx - at[0]) / (2 * w), dy = (qy - at[1]) / (2 * w)
    const tx = (at[0] + qx) / 2 + ux * w, ty = (at[1] + qy) / 2 + uy * w
    segs.push([at[0] + ux * k, at[1] + uy * k, tx - dx * k, ty - dy * k, tx, ty])
    segs.push([tx + dx * k, ty + dy * k, qx + ux * k, qy + uy * k, qx, qy])
    at = [qx, qy]
  }
  end(cx + w, cy - L, 0, -1);  line(cx + w, cy - w); line(cx + L, cy - w)   // top bar, then right
  end(cx + L, cy + w, 1, 0);   line(cx + w, cy + w); line(cx + w, cy + L)
  end(cx - w, cy + L, 0, 1);   line(cx - w, cy + w); line(cx - L, cy + w)
  end(cx - L, cy - w, -1, 0);  line(cx - w, cy - w); line(cx - w, cy - L)
  return { start: [cx - w, cy - L], segs }
})()

// Split every segment of a shape in two (de Casteljau at t = 0.5): the
// same drawing, in twice the segments.
function halve({ start, segs }) {
  const out = []
  let [x0, y0] = start
  for (const [x1, y1, x2, y2, x3, y3] of segs) {
    const ax = (x0 + x1) / 2, ay = (y0 + y1) / 2, bx = (x1 + x2) / 2, by = (y1 + y2) / 2
    const cx = (x2 + x3) / 2, cy = (y2 + y3) / 2, dx = (ax + bx) / 2, dy = (ay + by) / 2
    const ex = (bx + cx) / 2, ey = (by + cy) / 2, mx = (dx + ex) / 2, my = (dy + ey) / 2
    out.push([ax, ay, dx, dy, mx, my], [ex, ey, cx, cy, x3, y3])
    x0 = x3; y0 = y3
  }
  return { start, segs: out }
}

/* ── Hotspot offsets (px) ───────────────────────────────────
   Arrow tip  ≈ (1, 2)  in viewBox → basically (0, 0) in px
   Beam centre ≈ (2, 15) in viewBox → shifted up and left by that × PX
────────────────────────────────────────────────────────── */
const PX           = 20 / 28   // px per viewBox unit: the cursor's drawn size (was 17 / 28)
const ARROW_OFFSET = [0, 0]
const BEAM_OFFSET  = [-2 * PX, -15 * PX]    // centre of the beam on the pointer
const PLUS_OFFSET  = [-14 * PX, -15 * PX]   // centre on the pointer

const ARROW_SCALE  = PX        // viewBox units → px, as the cursor is drawn

/* ── Over the scroll toggle ─────────────────────────────────
   The cursor demonstrates the mode it is in, without moving:
   smooth, it sheds ghost arrows behind itself that drift back
   and fade (a comet); instant, crosshair ticks snap in around
   its tip and lock, then let go, on a beat. The same two marks
   as the toggle's icon (LazyToggle.js).
─────────────────────────────────────────────────────────── */
const FX_SELECTOR   = '.lazy-toggle:not(.theme-toggle)'
const GHOST_EVERY   = 340    // ms between ghosts (half speed: was 170)
const GHOST_LIFE    = 1440   // ms a ghost lasts (half speed: was 720)
const GHOST_DRIFT   = 16     // px it travels back along the diagonal
const TICK_BEAT     = 900    // ms per lock-and-release
const TICKS_PATH    = 'M1 -6V-2.5M-6 2H-2.5M-4.6 -3.4L-2.3 -1.2'
const SVG_NS        = 'http://www.w3.org/2000/svg'

const ARROW_STROKE = 2
const BEAM_STROKE  = 1.2
const PLUS_STROKE  = 1.5
const DURATION     = 200  // ms
const LERP_POS     = 0.25 // responsive but still smooth (overridden to 1.0 when lazy off)

/* ── Helpers ────────────────────────────────────────────── */
function easeInOut(t) {
  return t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t
}

function lerp(a, b, t) { return a + (b - a) * t }

function buildPath(a, b, t) {
  const sx = lerp(a.start[0], b.start[0], t)
  const sy = lerp(a.start[1], b.start[1], t)
  let d = `M${sx.toFixed(2)},${sy.toFixed(2)}`
  for (let i = 0; i < a.segs.length; i++) {
    const sa = a.segs[i], sb = b.segs[i]
    const v = sa.map((val, j) => lerp(val, sb[j], t).toFixed(2))
    d += `C${v[0]},${v[1]} ${v[2]},${v[3]} ${v[4]},${v[5]}`
  }
  return d + 'Z'
}

/* ── Cursor states ──────────────────────────────────────────
   Everything the morph tweens, per state, as one flat object, so a
   change of target can start from whatever is drawn mid-morph.
─────────────────────────────────────────────────────────── */
// hat: [x, y, rotation°, scale, opacity] in the cursor's viewBox units.
// The hat is drawn larger than the cursor's own scale so it reads at
// cursor size; on the arrow it sits far enough back that the brim clears the tip.
const HAT_SCALE = 1.5
const STATES = {
  arrow: { shape: halve(ARROW), offset: ARROW_OFFSET, stroke: ARROW_STROKE, fill: 1, hat: [16.2, 7.3, 28, HAT_SCALE, 1] },
  beam:  { shape: halve(BEAM),  offset: BEAM_OFFSET,  stroke: BEAM_STROKE,  fill: 1, hat: [2, 0.6, -6, HAT_SCALE, 1] },
  plus:  { shape: PLUS,         offset: PLUS_OFFSET,  stroke: PLUS_STROKE,  fill: 1, hat: [14, 15, 0, HAT_SCALE * 0.6, 0] },
}

function mixState(a, b, t) {
  return {
    shape: {
      start: [lerp(a.shape.start[0], b.shape.start[0], t), lerp(a.shape.start[1], b.shape.start[1], t)],
      segs:  a.shape.segs.map((sa, i) => sa.map((v, j) => lerp(v, b.shape.segs[i][j], t))),
    },
    offset: [lerp(a.offset[0], b.offset[0], t), lerp(a.offset[1], b.offset[1], t)],
    stroke: lerp(a.stroke, b.stroke, t),
    fill:   lerp(a.fill, b.fill, t),
    hat:    a.hat.map((v, i) => lerp(v, b.hat[i], t)),
  }
}

/* ── Component ──────────────────────────────────────────── */
export default defineComponent({
  name: 'CursorShape',

  setup() {
    // Raw mouse target — updated instantly on mousemove
    let rawX = -200
    let rawY = -200

    // Smoothed display position — lerped in tick(), drives the template
    const sx      = ref(-200)
    const sy      = ref(-200)
    const visible = ref(false)

    // Morph state (all mutated inside rAF — not reactive on purpose)
    let mode     = 'arrow' // 'arrow' | 'beam' | 'plus'
    let shown    = STATES.arrow   // what's drawn now (may be mid-morph)
    let animFrom = STATES.arrow
    let animTo   = STATES.arrow
    let animStart = null
    let rafId    = null
    let isNavPill = false

    // Direct DOM refs (bypass Vue reactivity for 60 fps perf)
    let svgEl  = null
    let pathEl = null
    let hatEl  = null

    // The hat's lean: a spring chasing a target set by pointer speed
    let lean = 0, leanV = 0, prevX = 0, lastT = 0

    // The over-the-toggle drawing (see FX_SELECTOR)
    let fxGhosts = null      // <g> the ghosts go in
    let fxTicks  = null      // the crosshair <path>
    let onToggle = false
    let lastGhost = 0
    let beatStart = 0
    const ghosts = []        // { el, born }
    let arrowD = ''
    let dirty  = true        // shape changed since last written to the path

    function shedGhost(now) {
      const el = document.createElementNS(SVG_NS, 'path')
      el.setAttribute('class', 'cs-fx-ghost')
      el.setAttribute('d', arrowD)
      fxGhosts.appendChild(el)
      ghosts.push({ el, born: now })
    }

    function tickFx(now) {
      if (!fxGhosts || !fxTicks) return
      const lazy = isLazy.value
      // smooth: a ghost every so often while hovering
      if (onToggle && lazy && now - lastGhost > GHOST_EVERY) { shedGhost(now); lastGhost = now }
      // ghosts drift back along the diagonal, shrink a little, fade
      for (let i = ghosts.length - 1; i >= 0; i--) {
        const g = ghosts[i]
        const a = (now - g.born) / GHOST_LIFE
        if (a >= 1) { g.el.remove(); ghosts.splice(i, 1); continue }
        const ease = 1 - (1 - a) * (1 - a)
        const d = GHOST_DRIFT * ease
        g.el.setAttribute('transform', `translate(${(-d * 0.9).toFixed(2)},${(-d * 0.75).toFixed(2)}) scale(${(ARROW_SCALE * (0.95 - 0.35 * a)).toFixed(3)})`)
        g.el.style.opacity = (0.42 * (1 - a)).toFixed(3)
      }
      // instant: the ticks snap in and lock, then release, on a beat
      // writes only on change: an unchanged inline style still costs a
      // style recalc every frame
      let op = '0', tf = null
      if (onToggle && !lazy) {
        if (!beatStart) beatStart = now
        const ph = ((now - beatStart) % TICK_BEAT) / TICK_BEAT
        const on = ph > 0.2 && ph < 0.65
        op = on ? '0.95' : '0'
        tf = on ? (ph < 0.26 ? 'scale(1.35)' : 'scale(1)') : 'scale(1.4)'
      } else {
        beatStart = 0
      }
      if (fxTicks.style.opacity !== op) fxTicks.style.opacity = op
      if (tf !== null && fxTicks.style.transform !== tf) fxTicks.style.transform = tf
    }

    function onMouseMove(e) {
      rawX = e.clientX
      rawY = e.clientY
      if (!visible.value) {
        // Snap smoothed position to avoid lerping in from off-screen
        sx.value = rawX
        sy.value = rawY
        prevX = rawX
        visible.value = true
      }
      isNavPill = !!e.target?.closest?.('.nav-pills')
    }

    function onMouseLeave() {
      // Hide immediately — don't lerp toward an off-screen target
      visible.value = false
    }

    // Settle: once the smoothed position is within a hair of the mouse it
    // snaps there, so the refs stop changing and Vue stops re-rendering.
    const settle = (from, to, t) => {
      const v = lerp(from, to, t)
      return Math.abs(to - v) < 0.05 ? to : v
    }

    // Hit-testing is a forced layout, so it runs when something could have
    // changed what's under the cursor (it moved, the page scrolled, or a
    // short heartbeat for content that moves on its own, like a case study
    // opening) rather than on every frame.
    let probeX = NaN, probeY = NaN, lastProbe = 0, probeDirty = true
    const markDirty = () => { probeDirty = true }

    function tick(now) {
      // Smooth cursor position
      const lp = isLazy.value ? LERP_POS : 1
      sx.value = settle(sx.value, rawX, lp)
      sy.value = settle(sy.value, rawY, lp)

      // Detect text under cursor — handles case study opening, scrolling
      // content, and any situation where mousemove doesn't fire
      if (visible.value && (probeDirty || rawX !== probeX || rawY !== probeY || now - lastProbe > 200)) {
        probeDirty = false; probeX = rawX; probeY = rawY; lastProbe = now
        const el = document.elementFromPoint(rawX, rawY)
        onToggle = !!el?.closest?.(FX_SELECTOR)
        const clickable = !!el?.closest?.(CLICKABLE_SELECTOR)
        const newMode =
            el?.closest?.(PLUS_SELECTOR) ? 'plus'
          : !clickable && el?.closest?.(TEXT_SELECTOR)
              && !el.closest('.about-shrink-btn, .nav-pills, .cv-wrap, .cc-outer') ? 'beam'
          : 'arrow'
        if (newMode !== mode) {
          mode      = newMode
          animFrom  = shown            // start from what's on screen
          animTo    = STATES[mode]
          animStart = performance.now()
        }
      }

      // Advance morph
      if (animStart !== null) {
        const raw = Math.min((now - animStart) / DURATION, 1)
        shown = raw >= 1 ? animTo : mixState(animFrom, animTo, easeInOut(raw))
        if (raw >= 1) animStart = null
        dirty = true
      }

      // Hat lean: from how fast the drawn cursor is moving (none in instant mode)
      let hatMoved = false
      const dt = lastT ? Math.min((now - lastT) / 1000, 0.05) : 0
      lastT = now
      if (hatEl && dt > 0) {
        const vx = (sx.value - prevX) / dt
        prevX = sx.value
        const target = isLazy.value && visible.value
          ? Math.max(-HAT_LEAN_MAX, Math.min(HAT_LEAN_MAX, -vx * HAT_LEAN_PER_SPEED))
          : 0
        if (lean !== 0 || leanV !== 0 || target !== 0) {
          leanV += (HAT_STIFFNESS * (target - lean) - HAT_DAMPING * leanV) * dt
          lean  += leanV * dt
          if (target === 0 && Math.abs(lean) < 0.05 && Math.abs(leanV) < 0.05) { lean = 0; leanV = 0 }
          hatMoved = true
        }
      }
      if (hatEl && (dirty || hatMoved)) {
        const [hx, hy, hr, hs, ho] = shown.hat
        hatEl.setAttribute('transform', `translate(${hx.toFixed(2)} ${hy.toFixed(2)}) rotate(${(hr + lean).toFixed(2)}) scale(${hs.toFixed(3)})`)
        hatEl.setAttribute('opacity', ho.toFixed(2))
      }

      if (svgEl && pathEl && dirty) {
        dirty = false
        // Hotspot offset
        svgEl.style.transform = `translate(${shown.offset[0].toFixed(1)}px,${shown.offset[1].toFixed(1)}px)`

        // Path + stroke + fill
        pathEl.setAttribute('d', buildPath(shown.shape, shown.shape, 0))
        pathEl.setAttribute('stroke-width', shown.stroke.toFixed(2))
        pathEl.setAttribute('fill-opacity', shown.fill.toFixed(2))
      }

      tickFx(now)

      rafId = requestAnimationFrame(tick)
    }

    // Skip entirely on touch / mobile devices, or when reduced motion is preferred
    const prefersReducedMotion = typeof matchMedia !== 'undefined'
      && matchMedia('(prefers-reduced-motion: reduce)').matches

    const isTouch = prefersReducedMotion
      || 'ontouchstart' in window
      || navigator.maxTouchPoints > 0
      || (typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches)
      || window.innerWidth <= 768

    onMounted(() => {
      if (isTouch) return

      svgEl  = document.getElementById('cs-svg')
      pathEl = document.getElementById('cs-path')

      // Set initial arrow frame
      if (pathEl) {
        pathEl.setAttribute('d', buildPath(ARROW, BEAM, 0))
      }
      arrowD   = buildPath(ARROW, BEAM, 0)
      hatEl    = document.getElementById('cs-hat')
      if (hatEl) {
        const [hx, hy, hr, hs] = STATES.arrow.hat
        hatEl.setAttribute('transform', `translate(${hx} ${hy}) rotate(${hr}) scale(${hs})`)
      }
      fxGhosts = document.getElementById('cs-fx-ghosts')
      fxTicks  = document.getElementById('cs-fx-ticks')

      window.addEventListener('mousemove', onMouseMove, { passive: true })
      window.addEventListener('scroll', markDirty, { passive: true, capture: true })
      document.documentElement.addEventListener('mouseleave', onMouseLeave)
      rafId = requestAnimationFrame(tick)
    })

    onUnmounted(() => {
      window.removeEventListener('mousemove', onMouseMove)
      window.removeEventListener('scroll', markDirty, { capture: true })
      document.documentElement.removeEventListener('mouseleave', onMouseLeave)
      if (rafId) cancelAnimationFrame(rafId)
    })

    return () => {
      if (isTouch) return null

      return h('div', {
        class: 'cs-root',
        // transform, not left/top: moving the cursor shouldn't re-run layout
        style: `transform:translate3d(${sx.value}px,${sy.value}px,0);opacity:${visible.value ? 1 : 0}`,
      }, [
        h('svg', {
          id: 'cs-svg',
          width: 28 * PX,
          height: 30 * PX,
          viewBox: '0 0 28 30',
          fill: 'none',
          xmlns: 'http://www.w3.org/2000/svg',
          style: HAT_ON ? 'overflow:visible' : undefined,
        }, [
          h('defs', null, [
            h('filter', { id: 'cs-shadow', x: '-20%', y: '-20%', width: '140%', height: '140%' }, [
              h('feDropShadow', { dx: 0, dy: 1, stdDeviation: 1, 'flood-color': 'rgba(0,0,0,0.25)' }),
            ]),
          ]),
          h('path', {
            id: 'cs-path',
            fill: '#333333',
            stroke: 'white',
            'stroke-width': ARROW_STROKE,
            filter: 'url(#cs-shadow)',
          }),
          // seasonal hat; its transform is written in tick()
          HAT_ON ? h('g', { id: 'cs-hat', filter: 'url(#cs-shadow)' }, [
            h('path', { d: 'M-6 0Q-4.5 -10.5 5.5 -12.5Q2 -6 6 0Z', fill: '#D2382D', stroke: 'white', 'stroke-width': 1.2, 'stroke-linejoin': 'round' }),
            h('circle', { cx: 6.2, cy: -12.6, r: 2.3, fill: 'white', stroke: '#333333', 'stroke-width': 0.9 }),
            h('rect', { x: -7.6, y: -2.2, width: 15.2, height: 4.4, rx: 2.2, fill: 'white', stroke: '#333333', 'stroke-width': 0.9 }),
          ]) : null,
        ]),
        // the over-the-toggle drawing, around the tip (CSS: .cs-fx)
        h('svg', {
          class: 'cs-fx',
          width: 60,
          height: 60,
          viewBox: '-30 -30 60 60',
          'aria-hidden': 'true',
          xmlns: 'http://www.w3.org/2000/svg',
        }, [
          h('g', { id: 'cs-fx-ghosts' }),
          h('path', { id: 'cs-fx-ticks', class: 'cs-fx-ticks', d: TICKS_PATH }),
        ]),
      ])
    }
  },
})
