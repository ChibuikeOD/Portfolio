import type { Metadata } from "next";
import Link from "next/link";
import { library } from "./_posts/library";
import styles from "./research.module.css";

export const metadata: Metadata = {
  title: "Research | Chib Odibeli",
  description: "Research notes on resource-constrained inference, FPGA deployment, and how quantization affects language-model behavior.",
};

export default async function ResearchPage() {
  const posts = Array.from((await library()).values()).sort((a, b) =>
    b.date.localeCompare(a.date) || a.slug.localeCompare(b.slug));
  return (
    <>
      <section className={styles.hero}>
        <p className={styles.kicker}>Research notebook</p>
        <h1>Research notes</h1>
        <p className={styles.intro}>
          Research on machine learning in resource-constrained devices, from efficient inference to the privacy choices that shape what those devices collect and keep.
        </p>
      </section>
      <section aria-labelledby="notes-title">
        <div className={styles.sectionHeading}>
          <h2 id="notes-title">Latest writing</h2>
        </div>
        {posts.length ? posts.map(post => (
          <article className={styles.entry} key={post.slug}>
            <p className={styles.kicker}><time dateTime={post.date}>{post.date}</time></p>
            <h3><Link href={`/research/${post.slug}`}>{post.title}</Link></h3>
            <p>{post.summary}</p>
          </article>
        )) : <p className={styles.intro}>A note on wearable cameras and the ethics of data collection is in preparation.</p>}
      </section>
      <section className={styles.work} aria-labelledby="earlier-title">
        <p className={styles.kicker}>Earlier work</p>
        <h2 id="earlier-title">Quantized neural networks on FPGAs</h2>
        <p>Earlier work focused on quantizing neural networks and deploying them on FPGAs. The next question is how to compare inference across resource-constrained hardware without treating performance and model behavior as interchangeable.</p>
        <Link href="/portfolio" className={styles.action}>See the project portfolio <span aria-hidden="true">→</span></Link>
      </section>
    </>
  );
}
