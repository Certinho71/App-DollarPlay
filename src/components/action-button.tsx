"use client";

import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { api, useSubmit } from "@/lib/api-client";
import { Button } from "./ui";

type Props = {
  url: string;
  method?: string;
  body?: unknown;
  /** Texto de confirmação. Quando existe, o botão pede um segundo toque. */
  confirm?: string;
  confirmLabel?: string;
  tone?: "primary" | "secondary" | "quiet" | "light" | "danger";
  size?: "md" | "sm";
  goTo?: string;
  children: ReactNode;
};

/** Botão que chama a API, atualiza a página e mostra o erro ao lado se algo falhar. */
export function ActionButton({
  url,
  method,
  body,
  confirm,
  confirmLabel = "Confirmar",
  tone = "secondary",
  size = "md",
  goTo,
  children,
}: Props) {
  const router = useRouter();
  const { pending, error, submit } = useSubmit();
  const [asking, setAsking] = useState(false);

  async function send() {
    const done = await submit(() => api(url, { method, body }));
    if (done === undefined) return;
    setAsking(false);
    if (goTo) router.replace(goTo);
    router.refresh();
  }

  return (
    <div className="grid justify-items-start gap-2">
      {asking && confirm ? (
        <div className="grid gap-3">
          <p className="max-w-[52ch] font-medium">{confirm}</p>
          <div className="flex flex-wrap gap-2.5">
            <Button tone={tone === "danger" ? "danger" : "primary"} size={size} disabled={pending} onClick={send}>
              {confirmLabel}
            </Button>
            <Button tone="quiet" size={size} disabled={pending} onClick={() => setAsking(false)}>
              Voltar
            </Button>
          </div>
        </div>
      ) : (
        <Button tone={tone} size={size} disabled={pending} onClick={() => (confirm ? setAsking(true) : send())}>
          {children}
        </Button>
      )}
      {error ? (
        <p role="alert" className="max-w-[52ch] text-sm font-medium text-erro">
          {error.message}
        </p>
      ) : null}
    </div>
  );
}
