# Lab project pages: design

Status: not approved. The first mocks (`.superpowers/mocks/`) weren't good enough. Version 2 of the lab page and Folio is being mocked in `.superpowers/mocks/v2/`. No site code is built yet.

## Direction after the first review (overrides anything below that conflicts)

Yousuf: the pages need to be much better, the lab list feels off, some ideas are worth keeping, and it should be restrained and editorial but also bold.

- **Lab page:** large pictures of the work itself, one project at a time, with a quiet caption row in the home page's style. No tiles, icons, arrows or taglines. No older stills.
- **Project pages:** one bold idea each, then quiet. An opening, a short first-person note, two or three large moments, and the link or "coming soon". No feature sections or step-by-step explainers.
- **Real things only:** real app captures, not drawn phones.
- **Copy:** first person, about why it exists. Drafted by Claude as guesses; Yousuf said to go ahead and will revise. The reasons are not confirmed facts.
- **Order:** the lab page and Folio first. The others wait for his verdict.

## Why

The lab page says projects are "here soon". Yousuf has built things worth showing and wants each to have a landing page that feels like the project itself and gets people to download or explore it.

## Decided with Yousuf

- Four projects for now: Folio, Bolt, Tahreer, Botanica.
- Each gets its own page, which can break the portfolio's design rules.
- Pages are landing pages, not case studies. They push one action: download, or explore.
- Custom page per project, inside this repo (approach 1 below).
- The stills on `/lab` may go later. That gets decided after this work.
- Use subagents for work that can run in parallel.

## Goals

- Someone landing on a page gets what the project is within one screen.
- Each page has something to play with, not only screenshots.
- Each page could pass for the project's own site.

## Not in this work

- Publishing the apps (TestFlight, signing, notarizing). Each is a separate job.
- Podium or other projects, writing case studies, removing the stills.

## What would make it a failure

- Four pages that look like one template in four colours.
- A download button that goes nowhere, or claims about features the app doesn't have.
- Slow or janky pages on a phone.

## Approaches considered

1. **Custom page per project in this repo (chosen).** Most design work; each feels like its own product, and visitors stay on yousufzia.com.
2. One recoloured template. Fast and easy to extend, but the pages would feel like siblings.
3. A separate site per project. Most freedom, but four sites to maintain, and visitors leave the portfolio.

## The lab page

Keeps its rose ground, title and shell. The "here soon" copy goes. A list of the four projects sits above the existing stills:

    Lab                              تجربہ گاہ
    A short intro line

    [ Folio     A shelf for books you spot in shops    ]
    [ Botanica  My houseplants, as a 3D atlas          ]
    [ Bolt      A running tracker, just for iPhone     ]
    [ Tahreer   A quiet place to write, on your Mac    ]

    (existing stills)

Each row previews its project's colour and mark on hover and focus, and is plainly tappable on a phone. Data lives in `data/lab.ts`: the unused `experiments` list there becomes the four projects.

## The project pages

Shared by all four, and nothing more:

- URLs: `/lab/folio`, `/lab/bolt`, `/lab/tahreer`, `/lab/botanica`.
- No portfolio nav, lattice, bunting or sound. One small link back to the lab, styled to suit each page.
- One main button, repeated at the end of the page.
- Own title, description, share image and browser bar colour.

| | Look | Opening | Then | Button |
|---|---|---|---|---|
| **Folio** | Near-black and bone from the icon, opening onto the app's warm paper; serif titles | A shelf of 3D books you can drag and open | Photo to shelf in three steps; app screens; photos stay on the phone | Coming soon to TestFlight |
| **Bolt** | Full-bleed cobalt, white bolt, large numerals, mono labels | A run in progress with ticking distance, pace and heart rate, labelled as a demo | Switch the page between the app's five colours; Live Activity; heart-rate zones; share card | Coming soon to TestFlight |
| **Tahreer** | Cream paper, dark ink, the تحرير wordmark, lots of space | A blank page you can type on | Its eight themes recolour the page; fonts; files stay on your Mac | Coming soon for Mac |
| **Botanica** | Near-black, pale green, thin type | One living 3D plant to turn | Surface and particle views; a few of the twelve plants; care guides | Explore, linking to the live site |

### Buttons

Each project has a status in `data/lab.ts`: `live` with a link, or `soon`. `soon` shows plain text, not a clickable button. Switching one on later means adding its link.

## Reuse

- **Folio:** `Preview/shelf.js` in its repo is already a web shelf. Port its idea to React.
- **Botanica:** plants are Three.js, which this site already includes. Port one plant and load it only on this page.
- **Bolt:** colours from `Design.swift`; screens from the iOS Simulator using its demo mode.
- **Tahreer:** theme colours and fonts from `src/lib/settings.ts`. Its desktop app can't run in a browser as is, so the typing area is a small rebuild that saves nothing.

## Constraints

- Works from 375px wide, by keyboard, and with reduced motion. If WebGL is missing, Botanica shows a still.
- Each page loads only its own code and fonts. Heavy 3D loads after the text.
- New pages sit outside the `(site)` layout so the shell never loads.
- No new dependencies unless a page can't be done without one.

## Claude's calls, easy to change

- Folio's shelf uses drawn covers, not real jacket art, to avoid rights issues and outside requests.
- Page copy is drafted from each project's README and checked against its code. Yousuf edits the voice.
- No email signup on "coming soon" pages.
- Built from `main`, without the unmerged background music on `fresh-direction`.

## Build order

1. Shared groundwork: data, lab list, page layout. One worker.
2. In parallel, one subagent each: the Folio page; Bolt simulator captures; Tahreer captures; the Botanica plant port.
3. Yousuf reviews Folio, which sets the bar.
4. In parallel, one subagent each: the Bolt, Tahreer and Botanica pages. Each touches only its own folder.
5. Check all pages together: production build, phone and desktop widths, keyboard, reduced motion, links and share images.

## Left to the builder

Exact layouts, motion, type sizes and copy drafts, within the looks above.
