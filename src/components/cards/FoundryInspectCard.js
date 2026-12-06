import { defineComponent, h, ref, onUnmounted } from 'vue'
import CaseStudyOverlay from '../CaseStudyOverlay.js'
import TldrToggle from '../TldrToggle.js'
import { FACE_HTML } from './FoundryInspectFace.js'
import FoundryInspectDemo from './FoundryInspectDemo.js'
import SOURCE_DEMO from './FoundryInspectSourceData.js'
import NAMES_DEMO from './FoundryInspectNamesData.js'
import InteractiveTag from '../InteractiveTag.js'

/* ─────────────────────────────────────────────────────────────
   Foundry: Inspect mode - for Customer Success and the markets.

   On the grid (filterLayouts.js). Published before the Customer Success
   and QA answers came back: add a real planning example and a QA example
   when they do.

   Screenshots are real Foundry captures (Dec 2026): the Denmark
   market, Inspect mode on. No unreleased features in frame, and the
   cards' "For the team" sections (flag names, string keys) are closed.
   ───────────────────────────────────────────────────────────── */
const DIR = '/src/assets/images/foundry-inspect/'
const IMG_HERO      = DIR + 'foundry-inspect-hero.png'        // Danish For you, Inspect card on "Favoritstationer" (Crowdin)
const IMG_COVER_LIGHT = DIR + 'foundry-inspect-cover-light.webp' // Danish For you with Inspect outlines, Foundry's cards around it
const IMG_COVER_DARK  = DIR + 'foundry-inspect-cover-dark.webp'  // the same, Foundry and the app in dark
// For you in every market (UK with Braze off), for the marquee
const MARKETS = [
  ['gb', 'United Kingdom', '🇬🇧'], ['ie', 'Ireland', '🇮🇪'], ['dk', 'Denmark', '🇩🇰'], ['fi', 'Finland', '🇫🇮'], ['no', 'Norway', '🇳🇴'],
  ['pl', 'Poland', '🇵🇱'], ['pt', 'Portugal', '🇵🇹'], ['sk', 'Slovakia', '🇸🇰'], ['se', 'Sweden', '🇸🇪'],
].map(([id, name, flag]) => ({ name, flag, src: DIR + 'markets/foundry-foryou-' + id + '.webp' }))

/* The face: Rayo's screen as four layers that separate, then lift out one
   by one with who owns them (FoundryInspectFace.js, styles in partial 26).
   Pure decoration, so hidden from assistive tech and from the SEO fallback. */
const face = () => h('div', { class: 'fim-face', 'aria-hidden': 'true', 'data-fallback': 'skip', innerHTML: FACE_HTML })

export default defineComponent({
  name: 'FoundryInspectCard',
  setup() {
    const tldr = ref(false)
    const isDark = ref(document.documentElement.dataset.theme === 'dark')

    // The cover has a light and a dark version: follow the site's theme toggle
    const themeObserver = new MutationObserver(() => {
      isDark.value = document.documentElement.dataset.theme === 'dark'
    })
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    onUnmounted(() => themeObserver.disconnect())

    const full = (...nodes) =>
      h('div', {
        class: ['tldr-collapsible', tldr.value ? 'tldr-collapsible--hidden' : ''].filter(Boolean).join(' '),
      }, [h('div', null, nodes)])

    const img = (src, alt, extra = '') =>
      h('img', { class: ['cs-cover-img', extra].filter(Boolean).join(' '), src, alt, loading: 'lazy' })

    const pair = (a, b) => h('div', { class: 'fim-pair' }, [a, b])

    return () =>
      h(CaseStudyOverlay, {
        cardKey: 'inspect',
        cardClass: 'foundry-inspect-card',
        imageSrc: IMG_HERO,
        imageClass: 'fim-image',
        heroWrapClass: 'fim-hero-wrap',
        tooltip: 'Letting markets plan their app\nfrom screens that explain themselves 🔍',
        heroSize: 448,
      }, {
        default: () => [face()],
        heroOverlay: () => h('div', { class: 'fim-hero-overlay' }, [face()]),
        flyContent: () => h('div', { class: 'fim-fly-overlay' }, [face()]),

        content: () => [

          h(TldrToggle, { modelValue: tldr.value, 'onUpdate:modelValue': v => { tldr.value = v } }),

          h('div', { class: 'cs-body' }, [

            h('h1', { class: 'cs-title' }, 'What Is This, and Who Owns It? Making Rayo’s Screens Answer for Themselves'),

            full(
              h('p', { class: 'cs-body-text' }, 'Rayo is one app for nine markets, from the UK to Slovakia, and each market’s business unit plans its version long before launch: which features it wants, what it needs to translate, what content it has to get ready. Our Customer Success team works with every one of them. What they could show was a TestFlight build, and its pages were always half empty, because the content wasn’t in yet. Without content, many features don’t appear at all, so a market couldn’t see what it could have, or what it could hide with a feature flag.'),
              h('p', { class: 'cs-body-text' }, 'Foundry, the prototyping platform I built for our design team, already held pixel-perfect rebuilds of the app’s screens. When I showed it to Customer Success, they saw a use we hadn’t: it could show any market how its Rayo would look once its content was in. So I added Inspect mode. Point at anything on a screen and it says what it is, who owns it, where it’s changed and whether changing it needs a release. They now plan with markets from the screens themselves.'),
            ),

            h('h2', { class: 'cs-section-title' }, 'My role'),
            h('p', { class: 'cs-body-text' }, 'Design and development. I built Foundry, then designed and built Inspect mode, sourcing its answers from GrowthBook, Brands Manager, Crowdin, Podplay Studio and Braze. Another designer I work with brought our translations into Foundry and added each market, working out what each one shows.'),

            h('h2', { class: 'cs-section-title' }, 'Impact'),

            h('h3', { class: 'cs-subsection-title' }, '📝 Planning from the screens, not from descriptions'),
            full(h('p', { class: 'cs-body-text' }, 'Our Customer Success manager now runs discussions and planning with every market from Foundry, showing them their app with everything in: which features they can have, and which they can hide.')),

            h('h3', { class: 'cs-subsection-title' }, '🌍 Every market’s version from one link'),
            full(h('p', { class: 'cs-body-text' }, 'One switch redraws a page for any of nine markets: its language, its stations and shows, its sign-in rules, whether it sells Premium. Nobody has to wait for content to be loaded into a build.')),

            h('h3', { class: 'cs-subsection-title' }, '🔍 Feature questions answered without logging in to GrowthBook'),
            full(h('p', { class: 'cs-body-text' }, 'Checking what a market had switched on used to mean logging in to GrowthBook. Inspect shows it on the screen: whether a part is an on/off feature, wording, content or built in, who owns it, and whether changing it needs a release.')),

            h('h3', { class: 'cs-subsection-title' }, '🔤 Translation mistakes caught on the screen'),
            full(h('p', { class: 'cs-body-text' }, 'Inspect shows which words come from Crowdin and which are hardcoded, so a market can check its own translations in place and spot mistakes while there’s still time to fix them.')),

          ]),

          h('img', {
            class: 'cs-cover-img cs-cover-img--full',
            src: isDark.value ? IMG_COVER_DARK : IMG_COVER_LIGHT,
            alt: 'The Danish For you screen in Foundry with Inspect on, its parts outlined by source, surrounded by Inspect cards: Favoritstationer and Hjem are wording from Crowdin; NOVA and the podcast episodes are content from Brands Manager and Podplay Studio; Programoversigter, Premium and the Musik tab are features set in GrowthBook; 5m left and the On Air line are built into the app and need a release.',
          }),

          h('div', { class: 'cs-body cs-body--continued' }, [
            h('h2', { class: 'cs-section-title' }, 'Problem'),
            h('p', { class: 'cs-body-text' }, 'Markets plan their Rayo long before they can see it. That showed up in three ways.'),

            h('p', { class: 'cs-body-text' }, [
              h('strong', null, 'TestFlight showed half the app.'),
              ' Earlier on, while a market is deciding what it wants, a TestFlight build has little to show: most had no content in them, because markets hadn’t got it ready yet. What our Customer Success manager needed was to show a market how its app could look once its content was in, and explain which features it could have.',
            ]),

            h('p', { class: 'cs-body-text' }, [
              h('strong', null, 'No one could see their own market.'),
              ' Rayo is one app, but each market’s version differs: its language, its stations and podcasts, whether sign-in is optional, whether it sells Premium. A build showed one of those at most.',
            ]),

            h('p', { class: 'cs-body-text' }, [
              h('strong', null, 'Checking anything meant going somewhere else.'),
              ' Some of what’s on screen is content a market loads, some is wording in Crowdin, some is a feature a market chose and our central product team switched on for it, and some is built into the app and only changes with a release. From the outside they all look the same. To answer “is this on for us?”, our Customer Success manager had to log in to GrowthBook and look it up.',
            ]),

            full(h('p', { class: 'cs-body-text' }, 'None of this caused problems at launch: the team makes sure every market has what it needs before go-live. The cost came earlier, in planning conversations held with nothing to look at.')),

            h('h2', { class: 'cs-section-title' }, 'The screens already existed'),
            h('p', { class: 'cs-body-text' }, 'Foundry was built so designers could prototype with AI from the real app, so it already held Production pages: pixel-perfect rebuilds of the app’s screens, on iPhone, iPad and Android. Another designer I work with then brought our translations in and added each market, working out what each one shows: whether it has the Music tab, Premium podcasts and so on. Any page could now be drawn as any market’s Rayo.'),
            full(h('p', { class: 'cs-body-text' }, 'We’d built all of that for designers. Customer Success saw a second use: the thing he’d been trying to describe was already on a page he could send. That left the third problem. Seeing a screen settles how it looks. It doesn’t say which parts are features, which are translations, or who to ask about them.')),
          ]),

          // The For you tab in each market, scrolling. The track holds the set twice and
          // moves by half its width, so the loop has no seam (the same as PluginCard).
          h('div', { class: 'fim-markets' }, [
            h('div', { class: 'fim-markets-track', 'aria-hidden': 'true', 'data-fallback': 'skip' },
              [0, 1].map(copy =>
                h('div', { key: copy, class: 'fim-markets-set' },
                  MARKETS.map(m =>
                    h('figure', { key: m.name, class: 'fim-market' }, [
                      h('img', { src: m.src, alt: '', loading: 'lazy', draggable: 'false' }),
                      h('figcaption', null, m.flag + ' ' + m.name),
                    ])
                  )
                )
              )
            ),
            h('p', { class: 'sr-only' }, 'The For you tab in Foundry for each of the nine markets: ' + MARKETS.map(m => m.name).join(', ') + '. Each is in its own language, with its own stations and shows.'),
          ]),
          h('p', { class: 'cs-hint' }, 'The same For you tab in all nine markets: its language, its stations, its shows'),

          h('div', { class: 'cs-body cs-body--continued' }, [
            h('h2', { class: 'cs-section-title' }, 'Inspect mode'),
            h('p', { class: 'cs-body-text' }, 'Switch on Inspect on any Production page and the page stops taking taps. Point at anything to outline it, and click it to open a card that says where it comes from and how it gets changed.'),

            // The list below sits in a TL;DR wrapper, which clips anything above its top edge,
            // so it can't use cs-body-list's negative top margin: the gap is taken here instead.
            h('p', { class: 'cs-body-text', style: { marginBottom: '12px' } }, [
              h('strong', null, 'Written for the market, not for engineers.'),
              ' Every card answers the same three things: who owns it, where it’s changed, and whether it needs a release. Flag names and string keys are there for our team, folded away under “For the team”, so they don’t get in the way.',
            ]),

            full(h('ul', { class: 'cs-body-list', style: { marginTop: '0' } }, [
              h('li', null, [h('strong', null, 'On/off feature'), ' - a feature the market chose. Set by our central product team in GrowthBook. No app release.']),
              h('li', null, [h('strong', null, 'Wording'), ' - copy, translated automatically in Crowdin. No app release.']),
              h('li', null, [h('strong', null, 'Content'), ' - a station, show, schedule or artwork. Content team, in Brands Manager. No app release.']),
              h('li', null, [h('strong', null, 'Podcast'), ' - a podcast or episode, with the field it’s set in. Content team, in Podplay Studio. No app release.']),
              h('li', null, [h('strong', null, 'Campaign'), ' - a promotional card. Marketing team, in Braze. No app release.']),
              h('li', null, [h('strong', null, 'Built in'), ' - text or an icon written into the app. Rayo app team. Needs an app release.']),
            ])),

            h('p', { class: 'cs-body-text' }, 'The last answer matters most to a market. It’s the difference between “tell the content team” and “wait for the next app release”.'),
          ]),

          h(FoundryInspectDemo, { data: SOURCE_DEMO, lens: 'Source' }),
          h(InteractiveTag, { hint: 'Source: click any part to see where it comes from and who owns it', centered: true }),

          h('div', { class: 'cs-body cs-body--continued' }, [
            h('p', { class: 'cs-body-text' }, [
              h('strong', null, 'Translations checked in place.'),
              ' Words that come from Crowdin say so, with the market’s string beside Crowdin’s English. Words that don’t are called built in. A market reviewing its screens can see what’s translated, what’s hardcoded, and where a translation is wrong.',
            ]),

            h('p', { class: 'cs-body-text' }, [
              h('strong', null, 'One answer per thing, not one per element.'),
              ' A tab that’s a setting, a feature and a piece of copy gets one card with three numbered parts. A whole page that’s a feature, like Schedule or the Music tab, says so once with a tag beside the phone, instead of repeating it on everything inside.',
            ]),
            full(h('p', { class: 'cs-body-text' }, [
              h('strong', null, 'Nothing is labelled by hand.'),
              ' Inspect works out where something comes from by looking at what was clicked and matching it against data from GrowthBook, Brands Manager, Crowdin, Podplay Studio and Braze. That means every page, on every device and in every market, is inspectable without being touched, and a new page is covered the day it’s added. It also had to deal with words that are two things at once: “Radio” is a tab name and the genre of a Finnish show. Inspect settles it by what the words are sitting in.',
            ])),

            full(h('p', { class: 'cs-body-text' }, 'It’s only on Production pages. Prototypes are ideas, not what a market will get, so Inspect doesn’t offer an answer there.')),

            h('h2', { class: 'cs-section-title' }, 'Honest about what it knows'),
            h('p', { class: 'cs-body-text' }, 'A confident wrong answer would send a market to the wrong team, or have them wait for a release they didn’t need. So Inspect says what it doesn’t know.'),

            h('p', { class: 'cs-body-text' }, [
              h('strong', null, 'Flags come from a snapshot, not a live connection.'),
              ' The flag list is a snapshot of GrowthBook, and whether a feature is on in a market comes from that market’s page: if the page draws it, it’s on there. Foundry deliberately doesn’t hold a live connection to production systems, for security, and the card says when the snapshot is from.',
            ]),
            full(h('p', { class: 'cs-body-text' }, [
              h('strong', null, 'A switched-off part can’t be inspected.'),
              ' If a market has it off, it isn’t drawn, so there’s nothing to click. The card never implies a feature is missing when it’s only off.',
            ])),
            full(h('p', { class: 'cs-body-text' }, [
              h('strong', null, 'Gaps are named, not hidden.'),
              ' Flags nobody could yet tie to a part of the screen are listed as still to map, not guessed at. Copy that a page shows without going through our translations is called built in until it’s fixed.',
            ])),

            h('h2', { class: 'cs-section-title' }, 'A second team found it'),
            h('p', { class: 'cs-body-text' }, [
              'Inspect was built for planning with markets, but our QA team reaches for it too, now and then. Before, they named a component by what it looked like on screen, or with a short description. Its Names view outlines the component under the pointer and says what it’s called in Figma, on iOS and on Android, with a block to paste into a ticket, so a ticket can use the same name the designers and developers do.',
            ]),
          ]),

          h(FoundryInspectDemo, { data: NAMES_DEMO, lens: 'Names' }),
          h(InteractiveTag, { hint: 'Names: click any part to see what it’s called in Figma, on iOS and on Android', centered: true }),

          h('div', { class: 'cs-body cs-body--continued' }, [
            h('h2', { class: 'cs-section-title' }, 'Outcome'),
            h('p', { class: 'cs-body-text' }, 'Our Customer Success manager now plans with markets from Foundry, and answers feature, wording and content questions on the screen instead of in GrowthBook. Asked what he’d miss if it went away, he said being able to show the design reference when talking to markets.'),
            h('p', { class: 'cs-body-text' }, [
              'It also changed who Foundry is for. I built it so designers could explore ideas with AI from the real app. ',
              h('strong', null, 'The same screens turned out to answer a planning problem for a team outside design, and the best idea in this project, that the pages could do that, came from him, not from me.'),
            ]),

            h('h2', { class: 'cs-section-title' }, 'What’s next'),
            h('ul', { class: 'cs-body-list' }, [
              h('li', null, 'Explore a live connection to GrowthBook, so the flag list is always current instead of a snapshot. That starts with Global Technology Infrastructure & Operations, to make sure connecting doesn’t open a security risk'),
              h('li', null, 'Until then, keep the flag list and each market’s pages in step with GrowthBook as markets change what they want'),
              h('li', null, 'Map the flags still marked as unclear'),
            ]),

            h('p', { class: 'cs-closing' }, 'A market can now see its app, and see what’s theirs to change.'),
          ]),
        ],
      })
  },
})
