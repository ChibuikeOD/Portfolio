import { notFound } from "next/navigation";
import { Article } from "../_posts/Article";
import { library } from "../_posts/library";

// Only build-time releases exist. Unknown URLs must never read the runtime filesystem.
export const dynamicParams = false;

export async function generateStaticParams() {
  return Array.from((await library()).keys(), (slug) => ({ slug }));
}

type Props = { params: Promise<{ slug: string }> };
async function getPost({ params }: Props) {
  return (await library()).get((await params).slug) ?? notFound();
}
export async function generateMetadata(props: Props) {
  const post = await getPost(props);
  return { title: post.title + " | Chib Odibeli", description: post.summary };
}
export default async function PublishedArticle(props: Props) {
  return <Article post={await getPost(props)} />;
}
