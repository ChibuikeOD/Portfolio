import { library } from "../_posts/library";
import Studio from "./Studio";

export const metadata = {
  title: "Article studio | Chib Odibeli",
  robots: { index: false, follow: false },
};

export default async function StudioPage() {
  return <Studio published={Array.from((await library()).keys())} />;
}
