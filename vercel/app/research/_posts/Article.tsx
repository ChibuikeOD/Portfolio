import Link from "next/link";
import { createElement, type ReactNode } from "react";
import type { Part, Post } from "./release";
import styles from "../research.module.css";

export function Article({ post, preview = false }: { post: Post; preview?: boolean }) {
  function render(parts: Part[]): ReactNode {
    return parts.map((part, key) => {
      if (typeof part === "string") return part;
      const [kind, content, value] = part;
      if (typeof content === "number") {
        const src = preview
          ? "data:image/jpeg;base64," + post.images[content]
          : "/research/" + post.slug + "/" + content + ".jpg";
        // Already resized and encoded in Studio. Serve the reviewed bytes unchanged.
        // eslint-disable-next-line @next/next/no-img-element
        return <img key={key} src={src} alt={value} />;
      }
      if (kind === "link") {
        return (
          <a key={key} href={preview ? undefined : value} rel="noreferrer" target="_blank">
            {render(content)}
          </a>
        );
      }
      if (kind === "br" || kind === "hr") return createElement(kind, { key });
      return createElement(kind, { key }, render(content));
    });
  }
  return (
    <article className={styles.article}>
      <Link
        prefetch={false}
        className={styles.action}
        href="/research"
        target={preview ? "_blank" : undefined}
      >
        ← Research notes
      </Link>
      <header>
        <p className={styles.kicker}>
          <time dateTime={post.date}>{post.date}</time> · Chib Odibeli
        </p>
        <h1>{post.title}</h1>
        <p className={styles.intro}>{post.summary}</p>
      </header>
      <div className={styles.prose}>{render(post.body)}</div>
    </article>
  );
}
