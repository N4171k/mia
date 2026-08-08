import Link from "next/link";
import Script from "next/script";
import { CATEGORIES } from "@/lib/categories";

export default function Home() {
  return (
    <>
      <Script
        src="/widget.js"
        strategy="afterInteractive"
        id="mia-widget"
      />
      <div className="mx-auto flex min-h-dvh max-w-3xl flex-col px-6 py-10">
      <header className="flex items-center justify-between">
        <p className="text-sm font-bold tracking-tight text-[#4A2E2E]">
          Mom&apos;s Home
        </p>
        <a
          href="/mia-embed"
          target="_blank"
          rel="noopener noreferrer"
          className="rounded-full bg-[#E86A7E] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#D15268]"
        >
          Open M.I.A. ↗
        </a>
      </header>

      <main className="flex flex-1 flex-col justify-center py-16">
        <div className="mb-8 text-center">
          <p className="mb-3 inline-block rounded-full bg-[#FFEFE9] px-4 py-1.5 text-xs font-semibold uppercase tracking-widest text-[#C75A6B]">
            M.I.A. · Mom&apos;s Interactive Assistant
          </p>
          <h1 className="text-4xl font-extrabold leading-tight tracking-tight text-[#4A2E2E] sm:text-5xl">
            Quick, warm guidance
            <br />
            for every parenting moment
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-lg leading-relaxed text-[#8A6A5F]">
            Ask about sleep, nutrition, or everyday parenting and get a friendly,
            trustworthy answer in seconds — no account, no history, just help.
          </p>
        </div>

        <div className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {CATEGORIES.map((cat) => (
            <div
              key={cat.id}
              className="flex flex-col items-center gap-1 rounded-3xl border border-[#F0D9CE] bg-white px-3 py-5 text-center shadow-[0_6px_18px_rgba(74,46,46,0.06)]"
            >
              <span className="text-2xl">{cat.emoji}</span>
              <span className="text-sm font-semibold text-[#4A2E2E]">
                {cat.label}
              </span>
            </div>
          ))}
        </div>

        <div className="flex justify-center">
          <Link
            href="/mia-embed"
            className="rounded-full bg-[#4A2E2E] px-8 py-3.5 text-base font-semibold text-white transition-colors hover:bg-[#6E4433]"
          >
            Chat with Mia
          </Link>
        </div>
      </main>

      <footer className="pt-8 text-center text-xs leading-relaxed text-[#B99B8F]">
        M.I.A. gives general parenting guidance and never replaces professional
        medical advice.
        <br />
        Embed route: <code className="font-mono">/mia-embed</code> · Widget:{" "}
        <code className="font-mono">/widget.js</code> · Shopify: one{" "}
        <code className="font-mono">&lt;script&gt;</code> tag before{" "}
        <code className="font-mono">&lt;/body&gt;</code>
      </footer>
    </div>
  </>
  );
}
