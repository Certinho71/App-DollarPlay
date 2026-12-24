import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "./logo";
import { TestBanner } from "./test-banner";

/** Moldura das páginas de entrada e cadastro. */
export function AuthShell({ title, intro, children }: { title: string; intro: ReactNode; children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-via">
      <TestBanner />
      <header className="mx-auto w-full max-w-[1000px] px-4 py-4 sm:px-6">
        <Link href="/" aria-label="Trocado, página inicial" className="inline-block">
          <Logo />
        </Link>
      </header>
      <main className="mx-auto grid w-full max-w-[1000px] flex-1 content-start gap-8 px-4 pt-6 pb-16 sm:px-6 lg:grid-cols-[1fr_27rem] lg:gap-20 lg:pt-20">
        <div>
          <h1 className="text-4xl sm:text-5xl">{title}</h1>
          <div className="mt-4 max-w-[44ch] text-lg">{intro}</div>
        </div>
        <div className="rounded-caixa bg-folha p-5 shadow-[0_18px_36px_-24px_rgb(17_27_74/0.6)] sm:p-7">
          {children}
        </div>
      </main>
    </div>
  );
}
