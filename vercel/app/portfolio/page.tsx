import type { Metadata } from "next";
import Link from "next/link";
import Portfolio from "../page";

export const metadata: Metadata = {
  title: "Portfolio | Chib Odibeli",
};

export default function PortfolioPage() {
  return (
    <>
      <div className="border-b border-slate-200 bg-white px-5 py-3 text-center text-sm text-slate-800">
        <Link href="/research" className="font-semibold underline underline-offset-4">
          Chib Odibeli’s research blog
        </Link>
      </div>
      <Portfolio />
    </>
  );
}
