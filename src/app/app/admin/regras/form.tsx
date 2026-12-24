"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button, Field, Notice } from "@/components/ui";
import { api, useSubmit } from "@/lib/api-client";

type Values = {
  saqueMinimo: string;
  taxa: string;
  repasse: string;
  carencia: string;
  automatico: string;
  cotacaoManual: string;
  suporte: string;
};

const FIELDS: { key: keyof Values; label: string; hint: string; inputMode: "decimal" | "numeric" | "email" }[] = [
  {
    key: "saqueMinimo",
    label: "Saque mínimo (US$)",
    hint: "Quanto menor, mais Pix pequenos você envia.",
    inputMode: "decimal",
  },
  {
    key: "taxa",
    label: "Taxa por saque (R$)",
    hint: "Sai do valor sacado. Use 0,00 para não cobrar.",
    inputMode: "decimal",
  },
  {
    key: "repasse",
    label: "Repasse para as pessoas (%)",
    hint: "Parte do que você recebe das redes. Também é a sugestão ao criar tarefas.",
    inputMode: "numeric",
  },
  {
    key: "carencia",
    label: "Carência das redes (dias)",
    hint: "Tempo até o crédito de parceiros liberar para saque. Protege você de estornos.",
    inputMode: "numeric",
  },
  {
    key: "automatico",
    label: "Aprovar sozinho até (US$)",
    hint: "Saques até este valor saem sem revisão. Use 0,00 para revisar todos.",
    inputMode: "decimal",
  },
  {
    key: "cotacaoManual",
    label: "Cotação fixa (R$ por dólar)",
    hint: "Deixe vazio para usar a PTAX do Banco Central.",
    inputMode: "decimal",
  },
  {
    key: "suporte",
    label: "E-mail de contato",
    hint: "Aparece no site e na tela de entrada.",
    inputMode: "email",
  },
];

export function RulesForm({ initial }: { initial: Values }) {
  const router = useRouter();
  const { pending, error, submit } = useSubmit();
  const [saved, setSaved] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaved(false);
    const body = Object.fromEntries(new FormData(event.currentTarget));
    const done = await submit(() => api("/api/admin/ajustes", { method: "PUT", body }));
    if (done) {
      setSaved(true);
      router.refresh();
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="mt-8 grid max-w-3xl gap-6 sm:grid-cols-2">
      {FIELDS.map(({ key, label, hint, inputMode }) => (
        <Field key={key} id={key} label={label} hint={hint} error={error?.fields[key]}>
          {(props) => (
            <input {...props} name={key} defaultValue={initial[key]} inputMode={inputMode} className="campo num" />
          )}
        </Field>
      ))}
      <div className="grid gap-4 sm:col-span-2">
        {error && !Object.keys(error.fields).length ? <Notice tone="error">{error.message}</Notice> : null}
        {saved ? <Notice tone="ok">Regras salvas.</Notice> : null}
        <Button type="submit" disabled={pending} className="justify-self-start">
          Salvar regras
        </Button>
      </div>
    </form>
  );
}
