import { defineComponent, h, ref, computed, onMounted, onBeforeUnmount, nextTick, watch } from 'vue'

/*
 * Foundry's Inspect mode, working on a picture of the Danish For you screen.
 * Point at a part to outline it, click it to open its card, as in Foundry.
 * One component for both of Inspect's views: `data` is the view's generated
 * module (FoundryInspectSourceData.js, FoundryInspectNamesData.js) and `lens`
 * its name, shown on a copy of Foundry's Inspect button above the phone.
 *
 * The hit map, the outlines and the cards are Foundry's own, captured from
 * it; the card is placed the way Foundry places it: beside the part, else on
 * its left, else under it. In the cards, a "Sits in" link opens that
 * component's card and a copy button copies, as they do in Foundry.
 *
 * The demo is aria-hidden and skipped by the no-JS page; `data.SUMMARY` says
 * what the opening card says, for screen readers and that page.
 */

const PHONE_IMG = '/src/assets/images/foundry-inspect/foundry-inspect-dk-phone.webp'
const IMG_PAD = 64        // the picture's transparent margin around the frame, for its shadow
const STAGE_W = 680       // the reading column, at full size
const CARD_W = 340        // Foundry's card width
const GAP = 12            // Foundry's gap between a part and its card
const TAG_H = 24          // the Names view's name tag rides this far above the outline
const STACK_BELOW = 600   // narrower than this, the card goes under the phone

const ICON_CHECK = '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"></path></svg>'
// Foundry's Inspect button (Lucide scan-search)
const ICON_INSPECT = '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7V5a2 2 0 0 1 2-2h2"></path><path d="M17 3h2a2 2 0 0 1 2 2v2"></path><path d="M21 17v2a2 2 0 0 1-2 2h-2"></path><path d="M7 21H5a2 2 0 0 1-2-2v-2"></path><circle cx="12" cy="12" r="3"></circle><path d="m16 16-1.9-1.9"></path></svg>'

const box = ([x, y, w, hgt]) => ({ left: x + 'px', top: y + 'px', width: w + 'px', height: hgt + 'px' })

export default defineComponent({
  name: 'FoundryInspectDemo',
  props: {
    data: { type: Object, required: true },
    lens: { type: String, required: true },   // 'Source' | 'Names'
  },
  setup(props) {
    const D = props.data
    const STAGE_H = D.H + 40
    const cards = D.CARDS.map(c => c.replace(/\{i(\d+)\}/g, (_, n) => D.ICONS[n]))

    const pointerAt = (x, y) => {
      if (x < 0 || y < 0 || x >= D.W || y >= D.H) return -1
      const row = D.HIT[D.HIT_ROWS[Math.floor(y / D.STEP)]]
      if (!row) return -1
      let cell = Math.floor(x / D.STEP)
      for (let i = 0; i < row.length; i += 2) {
        if (cell < row[i]) return row[i + 1]
        cell -= row[i]
      }
      return -1
    }

    const wrap = ref(null)
    const card = ref(null)
    const width = ref(STAGE_W)
    const hover = ref(-1)              // an index into HOVERS
    const pinned = ref(D.DEFAULT)      // an index into STATES
    const cardH = ref(0)

    const stacked = computed(() => width.value < STACK_BELOW)
    const scale = computed(() => Math.min(1, width.value / (stacked.value ? D.W : STAGE_W)))

    let observer = null
    onMounted(() => {
      if (typeof ResizeObserver === 'undefined' || !wrap.value) return
      observer = new ResizeObserver(([entry]) => { width.value = entry.contentRect.width })
      observer.observe(wrap.value)
    })
    onBeforeUnmount(() => observer?.disconnect())

    const measure = () => nextTick(() => { cardH.value = card.value?.offsetHeight ?? 0 })
    watch([pinned, stacked], measure)
    onMounted(measure)

    // Foundry's placement (InspectLayer, NamesLayer), in the stage instead of the window.
    const cardPlace = computed(() => {
      if (pinned.value < 0) return {}
      const [x, y, w, hgt] = D.STATES[pinned.value]
      let left = x + w + GAP
      let top = y
      if (left + CARD_W > STAGE_W - GAP) left = x - CARD_W - GAP
      if (left < GAP) {
        left = Math.max(GAP, Math.min(x, STAGE_W - CARD_W - GAP))
        top = y + hgt + GAP
        if (top + cardH.value > STAGE_H - GAP) top = y - cardH.value - GAP
      }
      top = Math.max(0, Math.min(top, STAGE_H - cardH.value - GAP))
      return { left: left + 'px', top: top + 'px', width: CARD_W + 'px' }
    })

    const pointer = (event) => {
      const r = event.currentTarget.getBoundingClientRect()
      return pointerAt((event.clientX - r.left) * D.W / r.width, (event.clientY - r.top) * D.H / r.height)
    }
    const onMove = (event) => {
      const p = pointer(event)
      hover.value = p >= 0 ? D.POINTERS[p][0] : -1
    }
    const onLeave = () => { hover.value = -1 }
    const onClick = (event) => {
      const p = pointer(event)
      if (p >= 0 && D.POINTERS[p][1] >= 0) pinned.value = D.POINTERS[p][1]
    }

    // The card's own controls: close, a "Sits in" link, a copy button.
    const onCardClick = (event) => {
      const el = event.target.closest('button')
      if (!el) return
      if (el.classList.contains('fid-close')) { pinned.value = -1; return }
      if (el.dataset.go !== undefined) { pinned.value = Number(el.dataset.go); return }
      if (el.dataset.copy !== undefined) {
        navigator.clipboard?.writeText(el.dataset.copy).catch(() => {})
        const icon = el.querySelector('svg')
        const label = el.querySelector('span:not(.sr-only)')
        const was = [icon?.outerHTML, label?.textContent]
        if (icon) icon.outerHTML = ICON_CHECK
        if (label) label.textContent = 'Copied'
        setTimeout(() => {
          if (!el.isConnected) return
          const now = el.querySelector('svg')
          if (now && was[0]) now.outerHTML = was[0]
          if (label && was[1]) label.textContent = was[1]
        }, 1600)
      }
    }

    // The same hovered box can be the pinned one: Foundry draws it once.
    const samePlace = (a, b) => a && b && a.slice(0, 4).every((v, i) => Math.abs(v - b[i]) < 0.5)

    const phone = () => {
      const hv = hover.value >= 0 ? D.HOVERS[hover.value] : null
      const pin = pinned.value >= 0 ? D.STATES[pinned.value] : null
      const showHover = hv && !samePlace(hv, pin)
      return [
        h('img', {
          class: 'fid-phone', src: PHONE_IMG, alt: '', draggable: 'false',
          style: { left: -IMG_PAD + 'px', top: -IMG_PAD + 'px', width: D.W + IMG_PAD * 2 + 'px' },
        }),
        showHover ? h('div', { class: 'fid-outline fid-outline--hover', style: box(hv) }) : null,
        showHover && hv[4]
          ? h('div', { class: 'fid-tag', style: { left: hv[0] + 'px', top: Math.max(0, hv[1] - TAG_H) + 'px' } }, hv[4])
          : null,
        pin ? h('div', { class: 'fid-outline', 'data-kind': pin[4], style: box(pin) }) : null,
        h('div', {
          class: 'fid-hit', 'data-cursor': 'plus', onPointermove: onMove, onPointerleave: onLeave, onClick,
        }),
      ]
    }

    const cardEl = (style) => pinned.value >= 0
      ? h('div', { key: 'card', ref: card, class: 'fid-card', style, innerHTML: cards[D.STATES[pinned.value][5]], onClick: onCardClick })
      : null

    // A copy of Foundry's Inspect button, saying which view this is.
    const modeChip = () => h('div', { class: 'fid-mode' }, [
      h('span', { class: 'fid-mode-icon', innerHTML: ICON_INSPECT }),
      h('span', { class: 'fid-mode-key' }, 'Inspect'),
      h('span', { class: 'fid-mode-value' }, props.lens),
    ])

    return () => {
      const s = scale.value
      const demo = stacked.value
        ? h('div', { key: 'stack', class: 'fid-stack' }, [
            modeChip(),
            h('div', { class: 'fid-stack-phone', style: { width: D.W * s + 'px', height: D.H * s + 'px' } }, [
              h('div', { class: 'fid-stage', style: { width: D.W + 'px', height: D.H + 'px', transform: `scale(${s})` } }, phone()),
            ]),
            cardEl({}),
          ])
        // keyed: the two layouts never patch into each other (the card's innerHTML would wipe them)
        : h('div', { key: 'fit' }, [
            modeChip(),
            h('div', { class: 'fid-fit', style: { height: STAGE_H * s + 'px' } }, [
              h('div', { class: 'fid-stage', style: { width: STAGE_W + 'px', height: STAGE_H + 'px', transform: `scale(${s})` } }, [
                ...phone(),
                cardEl(cardPlace.value),
              ]),
            ]),
          ])

      return h('figure', { class: 'fid cs-reveal', 'data-lens': props.lens.toLowerCase(), ref: wrap }, [
        h('div', { 'aria-hidden': 'true', 'data-fallback': 'skip' }, [demo]),
        h('p', { class: 'sr-only' }, D.SUMMARY),
      ])
    }
  },
})
