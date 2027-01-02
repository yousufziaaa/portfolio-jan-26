import type { Metadata } from "next";
import type { ReactNode } from "react";
import PageTitle from "@/components/site/PageTitle";
import { navFace } from "@/components/site/type";

// The Folio app links here from its Account page, so this address has to
// stay. The wording is kept in the Folio repository, docs/privacy-policy.md.
const title = "Folio privacy policy";
const description = "What the Folio reading app keeps, who can see it, and how to delete it.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/folio/privacy" },
  openGraph: { title, description, type: "website", url: "/folio/privacy", siteName: "Yousuf Zia", images: ["/og.png"] },
  twitter: { card: "summary_large_image", title, description, images: ["/og.png"] },
};

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="text-[17px] font-semibold leading-[1.4] tracking-[-0.01em] text-ink" style={navFace}>
        {title}
      </h2>
      <div className="mt-1 space-y-3">{children}</div>
    </section>
  );
}

function List({ children }: { children: ReactNode }) {
  return <ul className="list-disc space-y-1.5 pl-[18px] marker:text-ink-3">{children}</ul>;
}

export default function FolioPrivacy() {
  return (
    <>
      <PageTitle>Folio privacy policy</PageTitle>

      <p className="tnum mt-2 text-[13px] text-ink-3">Last updated December 31, 2026</p>

      <div className="mt-9 space-y-8 text-[15px] leading-[1.65] text-ink-2">
        <p>
          Folio is a reading app for iPhone. This is what it keeps, who can see it, and how to delete it. Questions go to{" "}
          <a
            href="mailto:yousuufff@gmail.com"
            className="text-ink underline underline-offset-[4px] outline-none focus-visible:rounded-[2px] focus-visible:ring-2 focus-visible:ring-ink"
          >
            yousuufff@gmail.com
          </a>
          .
        </p>

        <Section title="Without an account">
          <p>
            Your library stays on your phone, except for what AI picks sends if you turn it on. If you allow Folio to record
            how you use it, that is sent too. Both are described below.
          </p>
        </Section>

        <Section title="With an account">
          <p>
            We store your name, an account identifier from Apple, the email address or private relay address Apple provides if
            any, and your library: books, reading status, dates, progress, ratings and reviews. We use it to sync your library
            and, if you choose, share it with friends. It is stored with Supabase in the United States. We don&apos;t sell it
            or show ads.
          </p>
          <p>
            The owner of Folio can also see your name, when you joined, and how many books and friends you have, whether or not
            you allow Folio to record how you use it.
          </p>
        </Section>

        <Section title="How you use Folio">
          <p>This is recorded only if you allow it:</p>
          <List>
            <li>When you open Folio, and which pages and features you use.</li>
            <li>
              That you added, imported, started, finished, rated, reviewed, recommended or removed a book, how you found it,
              and how many you added.
            </li>
            <li>
              Whether a photo search found a match, and that you set a goal, signed in, or sent or accepted an invite.
            </li>
            <li>
              Your app and iOS versions, and your approximate city and country, worked out from your internet connection. We
              don&apos;t keep your internet address.
            </li>
          </List>
          <p>
            It is kept under a random identifier made for your copy of Folio. The owner of Folio can see it for each person,
            with your name if you have an account, and can see the titles of books in your account that you haven&apos;t hidden.
            It never includes your reviews or ratings.
          </p>
          <p>
            We use it to understand and improve Folio, not for ads, and don&apos;t sell it. It is kept for 12 months, then only
            totals that name nobody. Supabase and Cloudflare handle it for us.
          </p>
          <p>
            Turn it off on the You page and what was recorded is deleted. If you have an account, we keep only that you said
            no, so your other phones stop too.
          </p>
        </Section>

        <Section title="Friends">
          <p>
            Friends see your books, shelves, progress, dates and ratings only after you agree to share and one of you accepts
            the other&apos;s invite. You choose whether to share Want to buy and older reviews. You can hide a book, keep a
            review private, pause sharing, or remove or block someone at any time.
          </p>
          <p>
            If someone is reported, we keep a copy of the reported name and review so we can act on it, even if the account is
            later deleted.
          </p>
        </Section>

        <Section title="Looking up books">
          <p>
            Folio sends titles, authors or book numbers to Open Library, and opens public Goodreads pages. Those services see
            your internet address. Covers come from Open Library and the Internet Archive. Photos are read on your phone and
            never uploaded.
          </p>
        </Section>

        <Section title="AI picks">
          <p>
            AI picks are off until you agree. You can turn them off at any time in Account &gt; AI picks, with or without an
            account. While they are on, Folio asks Claude, an AI made by Anthropic, for books you may like. The request goes
            through Folio&apos;s own server, which runs on Cloudflare.
          </p>
          <List>
            <li>
              For you sends the titles, authors and ratings of books in your library, books you said you loved or skipped,
              whether past picks were good, and the mood you choose or type.
            </li>
            <li>
              Similar books, on a book&apos;s page, sends that book&apos;s title, author and description, and only when Folio
              finds too few by itself.
            </li>
            <li>Your name or account, your reviews, books you hid, and anything about your friends are never sent.</li>
          </List>
          <p>
            Folio&apos;s server sees your internet address, which it uses to limit how often one address can ask. It
            doesn&apos;t save what For you sends. For Similar books it keeps the suggestions for up to 180 days so it can reuse
            them for anyone who opens the same book, without recording who asked.
          </p>
          <p>
            Anthropic normally deletes requests and answers within 30 days. It may keep them longer to enforce its rules or
            where the law requires. Turning AI picks off stops anything more being sent.
          </p>
        </Section>

        <Section title="Deleting your account">
          <p>
            Account &gt; Delete account removes your account, synced library and friendships. Books on your phone stay until you
            delete them or the app. Backups may keep a copy for a short time.
          </p>
        </Section>
      </div>
    </>
  );
}
