import type { Metadata, Viewport } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import EdgeStrips from "@/components/site/Edges";
import ModeSwitch from "@/components/mode/ModeSwitch";
import Colour from "@/components/folio/Colour";
import Embed from "@/components/folio/Embed";
import Hero from "@/components/folio/Hero";
import Match from "@/components/folio/Match";
import Pile, { type Stop } from "@/components/folio/Pile";
import Pinch from "@/components/folio/Pinch";
import { BOOKS } from "@/components/folio/books";
import s from "@/components/folio/folio.module.css";
import { pen } from "@/app/fonts";

const PAPER = "#faf9f6";
const title = "Folio";
const description = "An iPhone app I designed and built to keep track of books, starting from a photo of the cover.";

export const metadata: Metadata = {
  title,
  description,
  openGraph: { title, description, type: "article", url: "/lab/folio", images: [{ url: "/lab/folio/og.png", width: 1200, height: 630, alt: "A shelf of books in Folio" }] },
  twitter: { card: "summary_large_image", title, description, images: ["/lab/folio/og.png"] },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: PAPER };

/** Each section is a book in the pile, in a colour the app took from a cover. */
const STOPS: Stop[] = [
  { id: "folio", label: "Folio", colour: "#252820", length: 58 },
  { id: "photo", label: "Photos", colour: "#e4482f", length: 46 },
  { id: "spines", label: "Spines", colour: "#6f97c6", length: 52 },
  { id: "color", label: "Color", colour: "#ae8a3a", length: 64 },
  { id: "pinch", label: "Covers", colour: "#8c1c22", length: 44 },
  { id: "page", label: "The book page", colour: "#56654f", length: 56 },
  { id: "system", label: "Design system", colour: "#6a5a45", length: 48 },
  { id: "rest", label: "Other features", colour: "#b9c1cd", length: 60 },
  { id: "next", label: "What’s next", colour: "#d8d59c", length: 50 },
];

const withArt = BOOKS.filter((b) => b.art).length;

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className={s.section} aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`}>{title}</h2>
      {children}
    </section>
  );
}

function Figure({ children, caption, bare }: { children: ReactNode; caption: ReactNode; bare?: boolean }) {
  return (
    <figure className={s.figure}>
      <div className={bare ? undefined : s.board}>{children}</div>
      <figcaption>{caption}</figcaption>
    </figure>
  );
}

function Screen({ src, alt, h = 2622 }: { src: string; alt: string; h?: number }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={`/lab/folio/${src}.webp`} alt={alt} width={1206} height={h} loading="lazy" decoding="async" />;
}

/**
 * A pencil note beside a screen, with a stroke running to what it points at:
 * `at` is how far down the screen that is, `reach` how far in from the edge (px).
 */
function Note({ at, side, reach = 8, children }: { at: number; side: "left" | "right"; reach?: number; children: ReactNode }) {
  const w = 58 + reach;
  return (
    <li className={s.note} data-side={side} style={{ top: `${at}%` }}>
      <span>{children}</span>
      <svg width={w} height="20" viewBox={`0 0 ${w} 20`} aria-hidden style={{ [side === "left" ? "marginRight" : "marginLeft"]: -(reach + 12) }}>
        <path d={`M2 5C${w * 0.3} 1 ${w * 0.66} 4 ${w - 3} 13M${w - 11} 6.5 ${w - 2} 13.4 ${w - 13} 17`} />
      </svg>
    </li>
  );
}

export default function FolioPage() {
  return (
    <div className={`${s.page} ${pen.variable}`}>
      <EdgeStrips top={PAPER} bottom={PAPER} />
      <Pile stops={STOPS} />
      <Embed />
      <ModeSwitch look="simple" />

      <main>
        <header id="folio" className={s.head}>
          <div className={s.top}>
            <Link href="/lab">Lab</Link>
          </div>
          <h1>Folio</h1>
          <div className={s.intro}>
            <p>
              Folio is an iPhone app I’ve been designing and building to keep track of books. You take a photo of a cover, or
              of a whole bookshelf, and it adds those books to a shelf on your phone that looks like a real one.
            </p>
            <dl className={s.facts}>
              <div>
                <dt>Role</dt>
                <dd>Designer and developer</dd>
              </div>
              <div>
                <dt>Timeline</dt>
                <dd>Sep ’26 – now</dd>
              </div>
            </dl>
          </div>
        </header>

        <Hero />

        <Section id="photo" title="Adding books from a photo">
          <p>
            I wanted adding a book to be as quick as taking a photo of it, since typing out a title while you’re standing in a
            bookstore is a bit of a pain. The text recognition runs on the phone, so the photo itself never gets uploaded.
            Folio only sends a few words from the cover to Open Library to look the book up, and then shows you what it found
            so you can check it before anything gets added.
          </p>
          <p>
            Apple’s text recognition does most of the reading. The harder part was figuring out which words were the title,
            since covers are also full of quotes, awards, and other authors’ names. Some titles even have other titles inside
            them, like this one:
          </p>
          <Figure caption="Both of these books match the cover. Pick one to see which words it accounts for.">
            <Match />
          </Figure>
          <p>
            If you only check whether a book’s title appears on the cover, you can end up with <em>The Road</em> here. So Folio
            also checks the other way around, and looks at how much of the large text is left over once you take out the title
            and author. The book with the least left over gets picked.
          </p>
          <p>
            One of the early test photos also came back as the wrong book entirely. There was a shelf in the background, and
            because the titles on those spines were sideways, the boxes around them were really tall. I was using the height of
            the box to guess how big the text was, so the background books ended up looking more important than the one in
            front. Folio now measures the letters themselves, and gives more weight to the cover in front.
          </p>
        </Section>

        <Section id="spines" title="Designing the spines">
          <p>
            I wanted the library to look like a real bookshelf, so the first version already had spines, with colors taken from
            each cover. It didn’t look much like a bookshelf though. Every book was the same size with the same gap around it,
            and the titles were too small to read at a glance.
          </p>
          <Figure caption="The same eleven books in the first version and the current one.">
            <div className={s.pair}>
              <div>
                <Screen src="spines-before" h={1400} alt="First version: eleven identical narrow spines, evenly spaced, with small titles" />
                <ul className={s.under}>
                  <li>all the same size</li>
                  <li>gaps between every book</li>
                  <li>tiny titles</li>
                </ul>
              </div>
              <div>
                <Screen src="spines-after" h={1400} alt="Current version: spines of different heights and widths packed together, with large titles and a piece of each cover at the bottom" />
                <ul className={s.under}>
                  <li>different heights + widths</li>
                  <li>packed together on a shelf</li>
                  <li>titles as big as they’ll fit</li>
                </ul>
              </div>
            </div>
          </Figure>
          <p>
            So I went back and gave each book its own height and width, and packed them together. Folio doesn’t know how many
            pages a book has, so the sizes aren’t accurate, but they’re generated from the book’s ID. That means a book always
            looks the same, and you can start to recognize it by its shape.
          </p>
          <p>
            I also dropped subtitles, let long titles wrap onto more lines (and gave those books a thicker spine), and made the
            last book lean over if there’s space at the end of a row.
          </p>
        </Section>

        <Section id="color" title="Adding color">
          <p>
            Open Library only has front covers, so I had to come up with a way to turn a cover into a spine. I ended up going
            through four versions of this:
          </p>
          <Figure caption="Pick a cover to see all four. The red box is the part of the cover that the app picked.">
            <Colour />
          </Figure>
          <p>
            The last one is what’s in the app now. Each spine is a solid color from the cover, with a small piece of the artwork
            at the bottom. To pick that piece, the app looks for the liveliest part of the cover that doesn’t have any text,
            barcodes, or award stickers on it. If it can’t find one, the book gets a plain stripe instead.
          </p>
          <p>
            The title color also comes from the cover, as long as it has a contrast ratio of at least 4.5:1. If it doesn’t, it
            falls back to something close to black or white. Out of the {BOOKS.length} books on this page, {withArt} ended up
            with a piece of artwork.
          </p>
          <p>
            It does still get some of these wrong. If you pick <em>Beloved</em> above, you’ll see that it cut out “BELO”,
            because the tall red letters look more like a drawing than text. I haven’t fixed that one yet.
          </p>
        </Section>

        <Section id="pinch" title="Switching to covers">
          <p>
            Spines are nice to browse, but covers are a lot easier to recognize, so I wanted to have both. Instead of making
            them two separate screens, I made it a gesture. If you spread two fingers the books turn to face you, and if you
            pinch they go back to being spines.
          </p>
          <p>
            At first, the books moved and turned at the same time, which meant that the covers were opening before there was any
            room for them. I fixed this by adding a small delay to the turn, so the books spread out first and then turn.
          </p>
          <Figure caption="Drag the slider to go through it slowly. The books don’t start turning until 20% of the way in.">
            <Pinch />
          </Figure>
          <p>
            You can’t stop halfway in the app like you can here. Once you’ve spread your fingers by about 6%, a spring animation
            takes over and finishes the rest, and anything smaller than that gets ignored. I also had to ignore taps for 300ms
            after a pinch, because lifting your last finger kept opening a book by accident.
          </p>
          <p>
            There’s a regular button for switching as well, and if you have Reduce Motion turned on, the books swap without
            turning.
          </p>
        </Section>

        <Section id="page" title="Redesigning the book page">
          <p>
            This is the page you get to by tapping on a book. You’re usually there to rate it, write a review, or update your
            progress, but in the first version the cover took up so much space that all of that got pushed to the bottom of the
            screen.
          </p>
          <Figure caption="The same book on the same phone, before and after.">
            <div className={s.marked}>
              <div className={s.phone}>
                <Screen src="book-before" alt="Before: a large centered cover, then title, status and rating down the page" />
                <ul>
                  <Note at={52} side="left" reach={12}>title starts halfway down</Note>
                  <Note at={67} side="left" reach={14}>you can barely see this card</Note>
                  <Note at={82} side="left" reach={14}>stars are 81% of the way down</Note>
                </ul>
              </div>
              <div className={s.phone}>
                <Screen src="book-after" alt="After: the cover beside the title, with rating, review and finish date in one card below" />
                <ul>
                  <Note at={18} side="right" reach={118}>title next to the cover</Note>
                  <Note at={44.6} side="right" reach={12}>stars are now 44% down</Note>
                  <Note at={57.6} side="right" reach={12}>review + date in the same card</Note>
                </ul>
              </div>
            </div>
          </Figure>
          <p>
            There was a lot of empty space beside the cover, so I moved the title there. That freed up enough room to fit the
            rating, review, and finish date into one card on the first screen, with the start of the description underneath.
          </p>
          <p>
            I also looked at making the cover a lot smaller, which would’ve saved even more space, but I didn’t want to lose it.
            It’s still 89% as wide as it was before. Splitting the page into tabs was another option, but that would’ve just
            hidden half of the page.
          </p>
          <h3>Finish dates</h3>
          <p>
            Marking a book as read used to set the finish date to today. That doesn’t make sense for a book you read years ago,
            and it also threw off the count for your yearly goal. Now, books you’ve already read get added without a date. You
            can fill it in later, or pick “Don’t remember”.
          </p>
        </Section>

        <Section id="system" title="Building a design system">
          <p>
            By December, I’d been designing each screen on its own for a while, and the small differences had started to add up.
            Cards, text sizes, and corners were all slightly different from page to page. I’d worked on the same kind of problem
            at <Link href="/projects/groq">Groq</Link>, so I took a similar approach here and cut everything down to one set of
            styles.
          </p>
          <p>
            I started with the cards. The one I liked the most was the panel around the Goodreads rating, so that became the
            only card style in the app.
          </p>
          <Figure caption="These are the app’s real colors.">
            <div className={s.cards}>
              <div style={{ background: "#fff" }}>
                <strong>Before</strong>
                <span style={{ color: "#757575" }}>A white card, which almost blends into the page.</span>
                <small>1.05:1 against the page</small>
              </div>
              <div style={{ background: "#f1f0ed" }}>
                <strong>After</strong>
                <span style={{ color: "#686760" }}>A slightly darker panel, with no border or shadow.</span>
                <small>1.08:1 against the page</small>
              </div>
            </div>
          </Figure>
          <p>
            The whole app now uses six colors, seven text styles, and three corner sizes. Only the covers and the bottom bar
            have shadows, and most of the color on a screen comes from the books themselves.
          </p>
          <p>
            To keep it that way, I added a test that goes through the code for every screen and fails if it finds a style that
            isn’t part of the system, like any of these:
          </p>
          <pre className={s.code} tabIndex={0} aria-label="Swift code from the style test">
            <code>
              <b>@Test</b>
              {`(arguments: [
  `}
              <i>{`".background(Color.white, in: .capsule)"`}</i>
              {`,
  `}
              <i>{`".font(.system(size: 13))"`}</i>
              {`,
  `}
              <i>{`".rect(cornerRadius: 16)"`}</i>
              {`,
])
`}
              <b>func</b>
              {` theCheckCatchesEachKindOfStyle(line: String)`}
            </code>
          </pre>
        </Section>

        <Section id="rest" title="Other features">
          <p>Beyond the shelf, here are some of the other things that are in the app right now.</p>
          <Figure bare caption="The library, adding books, and reading stats.">
            <div className={s.three}>
              <Screen src="shelf" alt="The library as two shelves of spines" />
              <Screen src="add" alt="Adding books: a search field, book photos, or a spreadsheet" />
              <Screen src="you" alt="Reading stats: books finished by month, pace and library totals" />
            </div>
          </Figure>
          <dl className={s.list}>
            <div>
              <dt>Shelf photos</dt>
              <dd>You can take a photo of a whole bookshelf. Folio reads it three times, since some spines run down, some run up, and some are flat.</dd>
            </div>
            <div>
              <dt>Importing</dt>
              <dd>You can bring in a Goodreads export, or any CSV or Excel file, and check the books before they get added.</dd>
            </div>
            <div>
              <dt>Half stars</dt>
              <dd>You can tap or slide to rate a book. Scrolling past the stars won’t change your rating by accident.</dd>
            </div>
            <div>
              <dt>Similar books</dt>
              <dd>Most of these are worked out ahead of time from public reading lists and come with the app, so there’s no loading.</dd>
            </div>
            <div>
              <dt>Stats</dt>
              <dd>You can see your books by month, your pace, and a yearly goal. I left out genres because the data wasn’t reliable enough.</dd>
            </div>
            <div>
              <dt>No account</dt>
              <dd>Your library is saved on your phone, so it works offline and you don’t need to sign up for anything.</dd>
            </div>
          </dl>
        </Section>

        <Section id="next" title="What’s next">
          <p>
            I also built a Discover page, but I’ve hidden it for now. Similar books show up on each book’s page instead.
          </p>
          <p>
            I’ve designed the screens for a Friends feature too, where you can see what your friends are reading and look
            through their shelves. It only has made-up people in it right now, since it needs accounts and syncing to work, and
            I want to make sure nobody can lose their library before I add those.
          </p>
          <p>
            Photos still need some work as well. Folio has a hard time with hand-drawn lettering, and with covers that don’t
            have a title on them.
          </p>
          <p>Folio isn’t out yet, but I’ll add a link here once it is :)</p>
        </Section>

        <footer className={s.foot}>
          <Link href="/lab">Back to the lab</Link>
          <span>Book covers are from Open Library and belong to their publishers.</span>
        </footer>
      </main>
    </div>
  );
}
