import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import { check, filename, validate, type Post } from "./release";

const directory = join(process.cwd(), "published");

async function readPosts() {
  const posts = new Map<string, Post>();
  for (const file of await readdir(directory, { withFileTypes: true })) {
    if (file.name === ".gitkeep") continue;
    check(file.isFile() && file.name.endsWith(".json"), "Unexpected file in published/");
    const bytes = await readFile(join(directory, file.name));
    const post: Post = JSON.parse(bytes.toString());
    const hash = createHash("sha256").update(bytes).digest("hex");
    check(
      bytes.equals(Buffer.from(validate(post))) && file.name === filename(post.slug, hash),
      "Release changed or incorrectly named. Export it again.",
    );
    check(!posts.has(post.slug), "Duplicate article URL.");
    for (const data of post.images) {
      const buffer = Buffer.from(data, "base64");
      const decoder = sharp(buffer, { limitInputPixels: 2400 ** 2, failOn: "warning" });
      const info = await decoder.metadata();
      check(
        buffer.toString("base64") === data &&
          buffer.readUInt16BE(buffer.length - 2) === 0xffd9 &&
          info.format === "jpeg" &&
          !info.exif &&
          !info.xmp &&
          !info.iptc &&
          info.width <= 2400 &&
          info.height <= 2400,
        "Invalid release image.",
      );
      await decoder.raw().toBuffer();
    }
    posts.set(post.slug, post);
  }
  return posts;
}

let cache: ReturnType<typeof readPosts> | undefined;
export function library() {
  if (process.env.NODE_ENV !== "production") return readPosts();
  return (cache ??= readPosts());
}
