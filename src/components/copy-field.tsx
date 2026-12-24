"use client";

import { CheckIcon, CopyIcon } from "@phosphor-icons/react";
import { useState } from "react";

export function CopyButton({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);
  const Icon = copied ? CheckIcon : CopyIcon;

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 2_000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      aria-label={copied ? "Copiado" : `Copiar ${label}`}
      className="grid size-11 shrink-0 place-items-center rounded-controle hover:bg-carbono/10"
    >
      <Icon size={20} weight="bold" aria-hidden="true" />
    </button>
  );
}

/** Texto longo, como um endereço, com botão para copiar. */
export function CopyField({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-sm font-semibold">{label}</p>
      <div className="mt-1 flex items-center gap-1 rounded-controle border border-carbono/25 bg-white pl-3.5">
        <code className="min-w-0 flex-1 py-2.5 font-sans text-sm break-all">{value}</code>
        <CopyButton value={value} label={label.toLowerCase()} />
      </div>
    </div>
  );
}
