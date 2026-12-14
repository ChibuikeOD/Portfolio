import { lexer, type Token, type MarkedToken, type Tokens } from "marked";
import {
  check,
  checkFields,
  filename,
  maxFigures,
  validate,
  type MetadataFields,
  type Part,
  type Post,
} from "../_posts/release";

const imageTypes = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp" };
export const maxSource = 32 * 1024 * 1024;
export function checkFiles(files: File[]) {
  check(
    files.length <= maxFigures && new Set(files.map((file) => file.name)).size === files.length,
    "Choose up to 24 images with different names.",
  );
  let total = 0;
  for (const file of files) {
    const extension = file.name.split(".").pop()?.toLowerCase() as keyof typeof imageTypes;
    check(
      /^[\p{L}\p{N}_][\p{L}\p{N}_. ()-]{0,120}\.(png|jpe?g|webp)$/iu.test(file.name) &&
        (!file.type || file.type === imageTypes[extension]),
      "Use a simple PNG, JPEG or WebP filename.",
    );
    check(
      file.size && file.size <= 12 * 1024 * 1024 && (total += file.size) <= maxSource,
      "Use images of up to 12 MiB each and 32 MiB in total.",
    );
  }
}

// Google Docs Markdown exports can include reference definitions with base64 data.
// Move those into local Files, keeping the editor readable and the source off the wire.
export function unpack(source: string) {
  check(source.length <= maxSource, "Choose a Markdown file under 32 MiB.");
  const files: File[] = [];
  const markdown = source.replace(
    /data:image\/(png|jpeg|webp);base64,([a-zA-Z0-9+/]+=*)/gi,
    (_, format: string, base64: string) => {
      const ext = format.toLowerCase();
      const name = "embedded-" + (files.length + 1) + "." + ext;
      const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
      files.push(new File([bytes], name, { type: "image/" + ext }));
      return name;
    },
  );
  checkFiles(files);
  check(
    markdown.length <= 200000 && !/data:image\//i.test(markdown),
    "Check for unsupported inline images or oversized Markdown.",
  );
  return { markdown, files };
}

async function jpeg(file: File) {
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const header = String.fromCharCode(...bytes);
  const format = /\.png$/i.test(file.name)
    ? "image/png"
    : /\.webp$/i.test(file.name)
      ? "image/webp"
      : "image/jpeg";
  const match =
    format === "image/png"
      ? header.startsWith("\x89PNG\r\n\x1a\n")
      : format === "image/webp"
        ? header.startsWith("RIFF") && header.endsWith("WEBP")
        : header.startsWith("\xff\xd8\xff");
  check(match, "An image does not match its filename.");
  const bitmap = await createImageBitmap(file).catch(() => {
    throw Error("Cannot decode this image.");
  });
  try {
    check(bitmap.width * bitmap.height <= 32_000_000, "Reduce images to 32 megapixels or less.");
    const scale = Math.min(1, 2400 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d");
    check(context, "Image conversion is unavailable.");
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.93).split(",")[1];
  } finally {
    bitmap.close();
  }
}

export async function compile(fields: MetadataFields, source: string, uploads: File[]) {
  checkFields(fields);
  const { markdown, files } = unpack(source);
  const all = [...files, ...uploads];
  checkFiles(all);
  const figures: File[] = [];

  function convert(tokens: Token[]): Part[] {
    const out: Part[] = [];
    for (const token of tokens as MarkedToken[]) {
      switch (token.type) {
        case "def":
        case "space":
          break;
        case "text":
        case "escape":
          if (token.type === "text" && token.tokens) out.push(...convert(token.tokens));
          else {
            check(!/!\[[^\]]*\]\s*(?:\[|\()/.test(token.text), "Check for a broken image reference.");
            out.push(token.text);
          }
          break;
        case "br":
        case "hr":
          out.push([token.type, []]);
          break;
        case "paragraph":
          out.push(["p", convert(token.tokens)]);
          break;
        case "heading":
          out.push(["h" + Math.max(2, token.depth), convert(token.tokens)]);
          break;
        case "strong":
        case "em":
        case "del":
        case "blockquote":
          out.push([token.type, convert(token.tokens)]);
          break;
        case "codespan":
          out.push(["code", [token.text]]);
          break;
        case "code":
          out.push(["pre", [["code", [token.text]]]]);
          break;
        case "link":
          out.push(["link", convert(token.tokens), token.href]);
          break;
        case "image": {
          check(token.text !== "Describe this image", "Replace the image description placeholder.");
          const file = all.find((file) => file.name === token.href);
          check(file, "Add the matching image file. Remote images and paths are disabled.");
          if (!figures.includes(file)) figures.push(file);
          out.push(["image", figures.indexOf(file), token.text]);
          break;
        }
        case "list":
          out.push([token.ordered ? "ol" : "ul", convert(token.items)]);
          break;
        case "list_item":
          out.push(["li", convert(token.tokens)]);
          break;
        case "table": {
          const row = (cells: Tokens.TableCell[]): Part => [
            "tr",
            cells.map((cell) => [cell.header ? "th" : "td", convert(cell.tokens)] as Part),
          ];
          out.push([
            "table",
            [
              ["thead", [row(token.header)]],
              ["tbody", token.rows.map(row)],
            ],
          ]);
          break;
        }
        default:
          throw Error("Remove HTML or unsupported Markdown. Use fenced code blocks for code.");
      }
    }
    return out;
  }

  check(!/^---\s*\n/.test(markdown), "Remove front matter before reviewing.");
  const body = convert(lexer(markdown));
  check(figures.length === all.length, "Insert or remove unused images before reviewing.");
  const post: Post = { version: 1, ...fields, body, images: [] };
  for (const file of figures) post.images.push(await jpeg(file));
  const json = validate(post);
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(json));
  const hash = Array.from(new Uint8Array(digest), (x) => x.toString(16).padStart(2, "0")).join("");
  return { post, hash, json, name: filename(fields.slug, hash) };
}
