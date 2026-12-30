import FadeImage from "@/components/site/FadeImage";
import { Cards, folioCards, Head } from "@/components/simple/parts";
import s from "@/components/simple/simple.module.css";
import { labIntro, shots } from "@/data/lab";
import { preview } from "@/lib/placeholders";

export const metadata = { title: "Lab" };

export default function Page() {
  return (
    <>
      <Head title="Lab" single>
        <p>{labIntro}</p>
      </Head>
      <Cards items={folioCards} />
      <section aria-label="Snippets" className={`${s.grid} ${s.wide}`}>
        {shots.map((x) => (
          <span key={x.src} className={s.shot}>
            <FadeImage src={x.src} alt={x.alt} fill sizes="(max-width: 1240px) 46vw, 580px" preview={preview(x.src)} />
          </span>
        ))}
      </section>
    </>
  );
}
