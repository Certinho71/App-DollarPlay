"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="grid min-h-dvh content-center justify-items-start gap-6 bg-via px-6 py-16 sm:justify-items-center sm:text-center">
      <h1 className="text-4xl sm:text-5xl">A página não carregou</h1>
      <p className="max-w-[46ch] text-lg">
        O problema foi do nosso lado. Seu saldo está guardado e não muda por causa disso.
      </p>
      <Button onClick={reset}>Tentar de novo</Button>
    </main>
  );
}
