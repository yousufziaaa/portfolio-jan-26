import fs from "fs";
import path from "path";
import matter from "gray-matter";
import { remark } from "remark";
import html from "remark-html";

const postsDir = path.join(process.cwd(), "content/writing");

export type PostMeta = {
  slug: string;
  title: string;
  date: string;
  /** One line under the title on the index. */
  summary?: string;
};

export type Post = PostMeta & {
  contentHtml: string;
};

export function getAllPosts(): PostMeta[] {
  const files = fs.readdirSync(postsDir).filter((f) => f.endsWith(".md"));
  return files
    .map((filename) => {
      const slug = filename.replace(/\.md$/, "");
      const raw = fs.readFileSync(path.join(postsDir, filename), "utf8");
      const { data } = matter(raw);
      return {
        slug,
        title: data.title as string,
        date: data.date as string,
        summary: data.summary as string | undefined,
        draft: data.draft === true,
      };
    })
    .filter((p) => !p.draft)
    .map(({ draft, ...post }) => post)
    .sort((a, b) => sortKey(b.date).localeCompare(sortKey(a.date)));
}

export async function getPost(slug: string): Promise<Post> {
  const raw = fs.readFileSync(path.join(postsDir, `${slug}.md`), "utf8");
  const { data, content } = matter(raw);
  const processed = await remark().use(html).process(content);
  return {
    slug,
    title: data.title as string,
    date: data.date as string,
    summary: data.summary as string | undefined,
    contentHtml: markGaps(processed.toString()),
  };
}

/** [[a note to self]] in a post shows as a highlighted gap, so it can't be missed before publishing. */
function markGaps(contentHtml: string) {
  return contentHtml.replace(/\[\[(.+?)\]\]/g, "<mark>$1</mark>");
}

/** "03/24/26" to "260324", so posts sort across years. */
function sortKey(date: string) {
  const [m, d, y] = date.split("/");
  return `${y}${m}${d}`;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "03/24/26" (MM/DD/YY, as posts are dated) to "Mar '26". */
export function shortDate(date: string) {
  const [m, , y] = date.split("/");
  const month = MONTHS[parseInt(m, 10) - 1];
  return month && y ? `${month} '${y}` : date;
}
