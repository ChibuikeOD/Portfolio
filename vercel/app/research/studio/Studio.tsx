"use client";

import { useRef, useState } from "react";
import { Article } from "../_posts/Article";
import { check, type Part } from "../_posts/release";
import { checkFiles, compile, maxSource, unpack } from "./compile";
import site from "../research.module.css";
import css from "./studio.module.css";

const upload = "https://github.com/ChibuikeOD/Portfolio/upload/main/vercel/published";
type Review = Awaited<ReturnType<typeof compile>>;

function describe(parts: Part[]): string[] {
  return parts.flatMap((part) => {
    if (typeof part === "string") return [];
    const [kind, children, detail] = part;
    if (typeof children === "number")
      return ["Figure " + (children + 1) + " · " + (detail || "No alt text")];
    return [...(kind === "link" ? ["Link · " + detail] : []), ...describe(children)];
  });
}

function ReviewPanel({ review, edit }: { review: Review; edit: () => void }) {
  const [saved, setSaved] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  function download() {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([review.json], { type: "application/json" }));
    link.download = review.name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
    setSaved(true);
  }
  return (
    <>
      <div className={site.sectionHeading}>
        <p className={site.kicker}>Private preview</p>
        <button className={css.secondary} onClick={edit}>
          Back to editing
        </button>
      </div>
      <Article post={review.post} preview />
      <section className={css.panel}>
        <p className={site.kicker}>Review details</p>
        <h2>Check this version</h2>
        <p>chibuikesportfolio.vercel.app/research/{review.post.slug}</p>
        <ul>
          {describe(review.post.body).map((line, i) => (
            <li key={i}>{line}</li>
          ))}
        </ul>
        <p>
          File · <strong>{review.name}</strong>
        </p>
        <p className={css.hash}>
          SHA-256 · <code>{review.hash}</code>
        </p>
        <p>
          Keep the download private. Return to your Drive original to save changes. Editing creates a new
          review.
        </p>
        <div className={css.actions}>
          <button className={css.secondary} onClick={edit}>
            Edit article
          </button>
          <button className={css.primary} onClick={download}>
            Download reviewed file
          </button>
        </div>
      </section>
      {saved && (
        <section className={css.panel}>
          <p className={site.kicker}>Public release</p>
          <h2>Publish through GitHub</h2>
          <p>
            Uploading exposes the article and its images in a public repository. Even a draft pull
            request is public. Use only the file named above. Remove any duplicate download suffix such
            as (1).
          </p>
          <label className={css.confirm}>
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(e) => setConfirmed(e.target.checked)}
            />{" "}
            I approve this version for public release.
          </label>
          {confirmed && (
            <>
              <p>
                Sign in as a repository writer. Drop the downloaded JSON in{" "}
                <strong>vercel/published</strong>. Choose <strong>Commit changes</strong> on main to
                deploy. If required, merge the reviewed pull request instead.
              </p>
              <a className={css.primary} href={upload} target="_blank" rel="noreferrer">
                Open GitHub upload ↗
              </a>
            </>
          )}
        </section>
      )}
    </>
  );
}

export default function Studio({ published }: { published: string[] }) {
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState<string>();
  const [date, setDate] = useState("");
  const [summary, setSummary] = useState("");
  const [body, setBody] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [review, setReview] = useState<Review>();
  const area = useRef<HTMLTextAreaElement>(null);
  const path =
    slug ??
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .slice(0, 80)
      .replace(/^-|-$/g, "");

  async function act(work: () => Promise<void>) {
    setError("");
    setBusy(true);
    try {
      await work();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Check your files and try again.");
    } finally {
      setBusy(false);
    }
  }
  function load(file: File) {
    void act(async () => {
      check(/\.md$/i.test(file.name) && file.size <= maxSource, "Choose a .md file under 32 MiB.");
      if ((body || files.length) && !window.confirm("Replace the current body and images?")) return;
      const { markdown, files: imported } = unpack(
        new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer()),
      );
      const heading = markdown.match(/^#\s+([^\n]+)\n/);
      if (heading && !title) setTitle(heading[1].trim());
      setBody(heading && !title ? markdown.slice(heading[0].length).trimStart() : markdown);
      setFiles(imported);
    });
  }
  function insert(name: string) {
    const input = area.current!;
    const start = input.selectionStart;
    const tag = "\n\n![Describe this image](<" + name + ">)\n\n";
    setBody(body.slice(0, start) + tag + body.slice(input.selectionEnd));
    requestAnimationFrame(() => {
      input.focus();
      input.setSelectionRange(start + 4, start + 23);
    });
  }
  function preview() {
    void act(async () => {
      check(!published.includes(path), "That URL already exists. Choose a different one.");
      const day = date || new Date().toISOString().slice(0, 10);
      setDate(day);
      const result = await compile(
        { title: title.trim(), slug: path, summary: summary.trim(), date: day },
        body,
        files,
      );
      setReview(result);
      window.scrollTo(0, 0);
    });
  }
  if (review)
    return (
      <ReviewPanel
        review={review}
        edit={() => {
          setReview(undefined);
          window.scrollTo(0, 0);
        }}
      />
    );
  return (
    <section className={css.editor} spellCheck={false}>
      <p className={site.kicker}>Research notebook</p>
      <h1>Article studio</h1>
      <p className={site.intro}>
        Keep your original in private Google Drive. This tab holds your edits locally until you leave or
        refresh.
      </p>
      <fieldset disabled={busy}>
        <div className={css.panel}>
          <h2>Start from Google Docs</h2>
          <p>
            Choose File → Download → Markdown (.md) in Docs. Embedded figures come through with supported
            exports. Or paste Markdown below.
          </p>
          <label className={css.file}>
            Import Markdown
            <input
              type="file"
              accept=".md"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) load(file);
                e.target.value = "";
              }}
            />
          </label>
        </div>
        <label>
          Title
          <input
            autoComplete="off"
            value={title}
            placeholder="Article title"
            onChange={(e) => setTitle(e.target.value)}
          />
        </label>
        <div className={css.row}>
          <label>
            URL ending
            <input
              autoComplete="off"
              value={path}
              placeholder="article-title"
              onChange={(e) => setSlug(e.target.value)}
            />
          </label>
          <label>
            Display date · defaults to today (UTC)
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </label>
        </div>
        <label>
          Summary
          <textarea
            rows={2}
            value={summary}
            placeholder="A short introduction for the research page"
            onChange={(e) => setSummary(e.target.value)}
          />
        </label>
        <label>
          Article · Markdown
          <textarea
            className={css.source}
            ref={area}
            rows={12}
            spellCheck={false}
            value={body}
            placeholder="Paste your text here. Use ## for headings and **bold** for emphasis."
            onChange={(e) => setBody(e.target.value)}
          />
        </label>
        <div className={css.panel}>
          <h2>Figures</h2>
          <p>
            Choose PNG, JPEG or WebP images. Place the cursor in your article and select Insert. Replace
            the highlighted text with a description.
          </p>
          <label className={css.file}>
            Add images
            <input
              type="file"
              multiple
              accept=".png,.jpg,.jpeg,.webp"
              onChange={(e) => {
                const added = [...files, ...Array.from(e.target.files ?? [])];
                e.target.value = "";
                void act(async () => {
                  checkFiles(added);
                  setFiles(added);
                });
              }}
            />
          </label>
          {files.map((file) => (
            <div className={css.actions} key={file.name}>
              <span>{file.name}</span>
              <button className={css.secondary} onClick={() => insert(file.name)}>
                Insert
              </button>
              <button
                className={css.secondary}
                onClick={() => setFiles(files.filter((item) => item !== file))}
              >
                Remove
              </button>
            </div>
          ))}
        </div>
        <p>
          Check every figure in preview. Images become static JPEGs up to 2,400 px on white. No HTML or
          remote images. The date does not schedule release.
        </p>
        {error && (
          <p role="alert" className={css.error}>
            {error}
          </p>
        )}
        <button className={css.primary} onClick={preview}>
          {busy ? "Preparing…" : "Review privately →"}
        </button>
      </fieldset>
    </section>
  );
}
