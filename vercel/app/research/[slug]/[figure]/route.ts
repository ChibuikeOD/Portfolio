import { library } from "../../_posts/library";

export const dynamic = "force-static";
export const dynamicParams = false;

export async function generateStaticParams() {
  return Array.from((await library()).values()).flatMap((post) =>
    post.images.map((_, index) => ({ slug: post.slug, figure: index + ".jpg" })),
  );
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string; figure: string }> },
) {
  const { slug, figure } = await params;
  const image = (await library()).get(slug)?.images.find((_, i) => figure === i + ".jpg");
  if (!image) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(Buffer.from(image, "base64")), {
    headers: { "Content-Type": "image/jpeg", "X-Content-Type-Options": "nosniff" },
  });
}
