/** Read-only plan for a reviewed release. Run from vercel/ with Node 24. */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync, realpathSync } from "node:fs";
import { basename, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";

const { check, validate, filename } = await import(
  pathToFileURL(resolve("app/research/_posts/release.ts"))
);
const [file, approvedDigest, destination, expectedHead] = process.argv.slice(2);
const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();
const root = git("rev-parse", "--show-toplevel");
check(!realpathSync(file).startsWith(root + sep), "Move review material outside the checkout.");
const bytes = readFileSync(file);
const digest = createHash("sha256").update(bytes).digest("hex");
check(digest === approvedDigest, "The reviewed bytes changed.");
const post = JSON.parse(bytes);
check(bytes.equals(Buffer.from(validate(post))), "Noncanonical release.");
const name = filename(post.slug, digest);
check(name === basename(file), "Filename mismatch.");
check(
  destination === "https://chibuikesportfolio.vercel.app/research/" + post.slug,
  "Wrong destination.",
);
const head = git("rev-parse", "HEAD");
check(head === expectedHead && /^[0-9a-f]{40}$/.test(head), "Refresh the verified main checkout.");
const tree = git("rev-parse", "HEAD^{tree}");
const blob = createHash("sha1")
  .update("blob " + bytes.length + "\0")
  .update(bytes)
  .digest("hex");
const path = "vercel/published/" + name;
const matches = git("ls-tree", "--full-tree", "-r", "HEAD", "vercel/published/")
  .split("\n")
  .filter((row) => row.includes("\tvercel/published/" + post.slug + "--"));
check(
  !matches.length || (matches.length === 1 && matches[0] === "100644 blob " + blob + "\t" + path),
  "Another version occupies this URL. Stop and review the conflict.",
);
console.log(
  JSON.stringify({
    status: matches.length ? "already-present" : "ready",
    repository_full_name: "ChibuikeOD/Portfolio",
    branch: "main",
    head,
    tree,
    path,
    blob,
    digest,
  }),
);
