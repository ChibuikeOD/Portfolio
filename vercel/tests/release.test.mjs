import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { filename, validate } from "../app/research/_posts/release.ts";

const post = {
  version: 1,
  slug: "test-post",
  title: "Test",
  summary: "Test only",
  date: "2026-02-01",
  body: [["p", ["Test"]]],
  images: [],
};

test("reject unknown fields, invisible files, unsafe links and active elements", () => {
  for (const update of [
    { draft: true },
    { date: "2026-02-30" },
    { images: ["/9j/"] },
    { body: [["script", ["X"]]] },
    { body: [["image", -1, "x"]] },
    { body: [["link", ["y"], "javascript:x"]] },
    { body: [["link", ["x"], "https://user:pass@example.org"]] },
  ]) {
    assert.throws(() => validate({ ...post, ...update }));
  }
});

test("plan only an approved new file, refuse mismatches, retry as no-op and detect conflicts", (t) => {
  const root = mkdtempSync(join(tmpdir(), "release-test-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const repo = join(root, "test");
  const cwd = join(repo, "vercel");
  mkdirSync(join(cwd, "app/research/_posts"), { recursive: true });
  mkdirSync(join(cwd, "published"));
  copyFileSync("app/research/_posts/release.ts", join(cwd, "app/research/_posts/release.ts"));
  const git = (...args) => execFileSync("git", args, { cwd: repo, encoding: "utf8" }).trim();
  git("init", "-q", "-b", "main");
  function commit() {
    git("add", "vercel");
    git("-c", "user.name=Test", "-c", "user.email=test@example.invalid", "commit", "-qm", "Synthetic");
    return git("rev-parse", "HEAD");
  }
  let head = commit();
  const json = validate(post);
  const hash = createHash("sha256").update(json).digest("hex");
  const name = filename(post.slug, hash);
  const source = join(root, name);
  const url = "https://chibuikesportfolio.vercel.app/research/test-post";
  writeFileSync(source, json);
  const plan = (digest = hash, destination = url, sha = head) =>
    JSON.parse(
      execFileSync(
        process.execPath,
        [
          resolve("../.agents/skills/research-blog/scripts/preflight.mjs"),
          source,
          digest,
          destination,
          sha,
        ],
        { cwd, stdio: "pipe", encoding: "utf8" },
      ),
    );
  const first = plan();
  assert.equal(first.status, "ready");
  assert.equal(first.path, "vercel/published/" + name);
  assert.equal(first.blob, git("hash-object", source));
  assert.throws(() => plan(hash, "https://example.org/"));
  assert.throws(() => plan("0".repeat(64)));
  writeFileSync(source, json + "\n");
  assert.throws(() => plan());
  writeFileSync(source, json);
  copyFileSync(source, join(repo, first.path));
  head = commit();
  assert.throws(() => plan(hash, url, first.head));
  assert.equal(plan().status, "already-present");
  writeFileSync(join(cwd, "published/test-post--abcdef.json"), json);
  head = commit();
  assert.throws(() => plan());
});
