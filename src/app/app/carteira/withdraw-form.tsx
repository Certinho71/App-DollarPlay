"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Receipt } from "@/components/receipt";
import { Button, Field, Notice } from "@/components/ui";
import { api, useSubmit } from "@/lib/api-client";
import { formatBrl, formatRate, formatUsd, parseUsd, toInputUsd, usdToBrlCents } from "@/lib/money";

type Props = {
  availableMicros: number;
  minMicros: number;
  feeCents: number;
  rate: number;
  rateNote: string;
  pixLabel: string;
};

export function WithdrawForm({ availableMicros, minMicros, feeCents, rate, rateNote, pixLabel }: Props) {
  const router = useRouter();
  const { pending, error, submit } = useSubmit();
  const [text, setText] = useState(toInputUsd(availableMicros));

  const micros = parseUsd(text) ?? 0;
  const netCents = Math.max(0, usdToBrlCents(micros, rate) - feeCents);
  const problem =
    micros === 0
      ? "Digite um valor em dólar, por exemplo 1,50."
      : micros < minMicros
        ? `O saque mínimo é ${formatUsd(minMicros, 2)}.`
        : micros > availableMicros
          ? `Seu saldo disponível é ${formatUsd(availableMicros)}.`
          : netCents === 0
            ? "Esse valor não cobre a taxa do saque."
            : undefined;

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (problem) return;
    const result = await submit(() => api<{ id: string }>("/api/saques", { body: { valor: text } }));
    if (result) {
      router.push(`/app/carteira/saques/${result.id}`);
      router.refresh();
    }
  }

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      className="mt-6 grid items-start gap-8 lg:grid-cols-[1fr_25rem] lg:gap-20"
    >
      <div className="grid max-w-md gap-5">
        <Field id="valor" label="Quanto você quer sacar" error={problem}>
          {(props) => (
            <div className="relative">
              <span className="pointer-events-none absolute inset-y-0 left-4 grid place-items-center font-semibold text-carbono-medio">
                US$
              </span>
              <input
                {...props}
                value={text}
                onChange={(event) => setText(event.target.value)}
                inputMode="decimal"
                autoComplete="off"
                className="campo largo num py-3 pl-16 text-2xl font-bold"
              />
            </div>
          )}
        </Field>
        <div className="flex flex-wrap gap-2.5">
          <Button tone="secondary" size="sm" onClick={() => setText(toInputUsd(availableMicros))}>
            Tudo
          </Button>
          <Button tone="secondary" size="sm" onClick={() => setText(toInputUsd(minMicros))}>
            Só o mínimo
          </Button>
        </div>
        {error ? <Notice tone="error">{error.message}</Notice> : null}
        <Button type="submit" disabled={pending || Boolean(problem)} className="justify-self-start">
          {problem ? "Pedir saque" : `Pedir saque de ${formatBrl(netCents)}`}
        </Button>
      </div>

      <Receipt
        title="Seu saque"
        aside="Prévia"
        rows={[
          { label: "Sai do saldo", value: formatUsd(micros) },
          { label: "Cotação", value: formatRate(rate) },
          { label: "Fonte", value: rateNote },
          { label: "Taxa", value: feeCents > 0 ? formatBrl(feeCents) : "Sem taxa" },
          { label: "Chave Pix", value: pixLabel },
          { label: "Você recebe", value: formatBrl(netCents), strong: true },
        ]}
      />
    </form>
  );
}
