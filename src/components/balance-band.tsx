import type { ReactNode } from "react";
import type { Quote } from "@/lib/fx";
import { formatBrl, formatUsd, usdToBrlCents } from "@/lib/money";
import type { Balance } from "@/lib/wallet";

/** Faixa rosa com o saldo, no topo das telas de tarefas e carteira. */
export function BalanceBand({
  balance,
  quote,
  minMicros,
  action,
}: {
  balance: Balance;
  quote: Quote | null;
  minMicros: number;
  action?: ReactNode;
}) {
  const available = Math.max(0, balance.available);
  const missing = Math.max(0, minMicros - available);
  const progress = Math.min(100, (available / minMicros) * 100);

  return (
    <section aria-label="Saldo" className="bg-via">
      <div className="mx-auto grid max-w-[1180px] gap-6 px-4 pt-4 pb-9 sm:px-6 sm:pt-8 sm:pb-12 lg:grid-cols-[1fr_24rem] lg:items-end lg:gap-16">
        <div>
          <p className="font-semibold">Saldo disponível</p>
          <p className="largo num mt-1 text-[clamp(2.5rem,11vw,4.75rem)] leading-none font-extrabold">
            {formatUsd(balance.available)}
          </p>
          <p className="mt-3">
            {quote ? `Cerca de ${formatBrl(usdToBrlCents(available, quote.rate))} na cotação de hoje.` : null}
            {balance.held > 0 ? ` Mais ${formatUsd(balance.held)} em carência.` : null}
          </p>
        </div>
        <div>
          <p className="font-medium">
            {missing > 0
              ? `Faltam ${formatUsd(missing, missing % 10_000 === 0 ? 2 : 4)} para o saque mínimo de ${formatUsd(minMicros, 2)}.`
              : "Você já pode sacar."}
          </p>
          <div className="mt-2.5 h-2.5 overflow-hidden rounded-full bg-white/65" aria-hidden="true">
            <div
              className="h-full rounded-full bg-carbono"
              style={{ width: `${progress}%`, minWidth: progress > 0 ? "0.625rem" : 0 }}
            />
          </div>
          {action ? <div className="mt-5">{action}</div> : null}
        </div>
      </div>
    </section>
  );
}
