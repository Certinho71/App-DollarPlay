"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button, Field, Notice } from "@/components/ui";
import type { Withdrawal } from "@/db/schema";
import { api, useSubmit } from "@/lib/api-client";

type Props = {
  id: string;
  status: Withdrawal["status"];
  test: boolean;
  asaas: boolean;
  hasTransfer: boolean;
};

export function WithdrawalActions({ id, status, test, asaas, hasTransfer }: Props) {
  const router = useRouter();
  const { pending, error, submit, clear } = useSubmit();
  const [panel, setPanel] = useState<"manual" | "recusar" | null>(null);
  const waiting = status === "requested";

  async function send(body: Record<string, unknown>) {
    const done = await submit(() => api(`/api/admin/saques/${id}`, { body }));
    if (done) setPanel(null);
    router.refresh();
  }

  function open(next: "manual" | "recusar") {
    clear();
    setPanel(panel === next ? null : next);
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = new FormData(event.currentTarget).get("texto");
    void send(panel === "manual" ? { acao: "manual", referencia: text } : { acao: "recusar", motivo: text });
  }

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap gap-2.5">
        {waiting && (asaas || test) ? (
          <Button disabled={pending} onClick={() => send({ acao: "pagar" })}>
            {!asaas ? "Aprovar (simulado)" : test ? "Aprovar no sandbox" : "Aprovar e enviar Pix"}
          </Button>
        ) : null}
        {!waiting && hasTransfer ? (
          <Button disabled={pending} onClick={() => send({ acao: "consultar" })}>
            Consultar no Asaas
          </Button>
        ) : null}
        {!test || !waiting ? (
          <Button
            tone={waiting && !asaas ? "primary" : "secondary"}
            aria-expanded={panel === "manual"}
            onClick={() => open("manual")}
          >
            Registrar Pix manual
          </Button>
        ) : null}
        <Button tone="danger" aria-expanded={panel === "recusar"} onClick={() => open("recusar")}>
          {waiting ? "Recusar" : "Devolver ao saldo"}
        </Button>
      </div>

      {panel ? (
        <form onSubmit={onSubmit} noValidate className="grid max-w-xl gap-4 rounded-controle bg-via-clara p-4">
          {panel === "manual" ? (
            <Field
              key="manual"
              id={`texto-${id}`}
              label="Código da transação"
              hint="Está no comprovante do seu banco e costuma começar com E."
              error={error?.fields.referencia}
            >
              {(props) => <input {...props} name="texto" autoComplete="off" className="campo" />}
            </Field>
          ) : (
            <Field
              key="recusar"
              id={`texto-${id}`}
              label="Motivo"
              hint={
                waiting
                  ? "A pessoa lê este texto. O valor volta para o saldo dela."
                  : "Use só depois de confirmar no Asaas que o Pix não saiu. O valor volta para o saldo."
              }
              error={error?.fields.motivo}
            >
              {(props) => <input {...props} name="texto" autoComplete="off" className="campo" />}
            </Field>
          )}
          <Button
            type="submit"
            tone={panel === "manual" ? "primary" : "danger"}
            disabled={pending}
            className="justify-self-start"
          >
            {panel === "manual" ? "Marcar como pago" : waiting ? "Recusar e devolver" : "Devolver ao saldo"}
          </Button>
        </form>
      ) : null}

      {error && !Object.keys(error.fields).length ? <Notice tone="error">{error.message}</Notice> : null}
    </div>
  );
}
