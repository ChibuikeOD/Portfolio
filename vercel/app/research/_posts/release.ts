export type MetadataFields = { title: string; summary: string; slug: string; date: string };
export type Part = string | [string, Part[]] | ["link", Part[], string] | ["image", number, string];
export type Post = MetadataFields & { version: 1; body: Part[]; images: string[] };
export const maxBytes = 8 * 1024 * 1024;
export const maxFigures = 24;
export const elements = [
  "p",
  "strong",
  "em",
  "del",
  "code",
  "pre",
  "blockquote",
  "hr",
  "br",
  "ol",
  "ul",
  "li",
  "table",
  "thead",
  "tbody",
  "tr",
  "th",
  "td",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
];

export function check(ok: unknown, message: string): asserts ok {
  if (!ok) throw Error(message);
}

function plain(value: string, limit: number) {
  return (
    typeof value === "string" &&
    value.length <= limit &&
    !/[\p{Cc}\u202a-\u202e\u2066-\u2069]/u.test(value)
  );
}

export function checkFields({ title, summary, slug, date }: MetadataFields) {
  check(plain(title, 150) && title.trim(), "Add a title of up to 150 characters.");
  check(plain(summary, 400) && summary.trim(), "Add a summary of up to 400 characters.");
  check(
    plain(slug, 80) &&
      /^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) &&
      !["studio", "admin", "api", "new", "preview", "edit", "draft", "drafts", "constructor"].includes(
        slug,
      ),
    "Choose a short URL using lowercase letters, digits and single hyphens. Some names are reserved.",
  );
  check(
    typeof date === "string" &&
      /^\d{4}-\d{2}-\d{2}$/.test(date) &&
      Number.isFinite(Date.parse(date)) &&
      new Date(date).toISOString().slice(0, 10) === date,
    "Use a real calendar date.",
  );
}

// This allowlist is shared by the browser review and the build. Never render HTML.
export function validate(post: Post) {
  checkFields(post);
  check(
    post.version === 1 &&
      Object.keys(post).sort().join() === "body,date,images,slug,summary,title,version",
    "Unexpected release fields.",
  );
  check(Array.isArray(post.images) && post.images.length <= maxFigures, "Too many images.");
  const used = new Set<number>();
  let count = 0;
  let text = "";
  function walk(parts: Part[], depth: number) {
    check(Array.isArray(parts) && depth < 40, "Invalid or deeply nested content.");
    for (const part of parts) {
      check(++count <= 20000, "Split this article into smaller posts.");
      if (typeof part === "string") {
        text += part;
        continue;
      }
      check(Array.isArray(part), "Invalid article content.");
      const [kind, children, detail] = part;
      if (kind === "image") {
        check(
          part.length === 3 &&
            typeof children === "number" &&
            Number.isInteger(children) &&
            children >= 0 &&
            children < post.images.length &&
            typeof detail === "string" &&
            plain(detail, 500),
          "Invalid image or alt text.",
        );
        used.add(children);
        continue;
      }
      if (kind === "link") {
        check(
          part.length === 3 &&
            typeof detail === "string" &&
            plain(detail, 2048) &&
            /^https?:\/\/[^\s\\]+$/i.test(detail) &&
            URL.canParse(detail) &&
            !new URL(detail).username &&
            !new URL(detail).password,
          "Use full http or https links without credentials.",
        );
      } else {
        check(
          elements.includes(kind) &&
            part.length === 2 &&
            (!(kind === "hr" || kind === "br") || !children.length),
          "Unsupported article element.",
        );
      }
      check(Array.isArray(children), "Expected content.");
      walk(children, depth + 1);
    }
  }
  walk(post.body, 0);
  check(text.trim() && text.length <= 160000, "Add article text, up to 160,000 characters.");
  check(used.size === post.images.length, "Remove unused images.");
  for (const image of post.images) {
    check(
      typeof image === "string" && /^\/9j\/[A-Za-z0-9+/]*={0,2}$/.test(image),
      "Invalid image encoding.",
    );
  }
  const json = JSON.stringify(post) + "\n";
  check(new TextEncoder().encode(json).length <= maxBytes, "Release exceeds 8 MiB. Reduce the images.");
  return json;
}

export function filename(slug: string, hash: string) {
  return slug + "--" + hash.slice(0, 16) + ".json";
}
