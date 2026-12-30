import FadeImage from "@/components/site/FadeImage";
import { Head } from "@/components/simple/parts";
import s from "@/components/simple/simple.module.css";
import { about, photos } from "@/data/about";
import { preview } from "@/lib/placeholders";

export const metadata = { title: "About" };

export default function Page() {
  return (
    <>
      <Head title="About" single>
        <div>
          {about.map((parts, i) => (
            <p key={i}>{parts.map((p) => (typeof p === "string" ? p : p.label)).join("")}</p>
          ))}
        </div>
      </Head>
      <section aria-label="Off hours" className={`${s.photos} ${s.wide}`}>
        {photos.map((p) => (
          <figure key={p.id}>
            <span className={s.shot}>
              <FadeImage src={p.src} alt={p.alt} fill sizes="(max-width: 760px) 46vw, 280px" preview={preview(p.src)} />
            </span>
            <figcaption>{p.caption}</figcaption>
          </figure>
        ))}
      </section>
    </>
  );
}
