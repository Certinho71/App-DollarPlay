import type { Metadata } from "next";
import Link from "next/link";
import { ActionButton } from "@/components/action-button";
import { BalanceBand } from "@/components/balance-band";
import { buttonClass } from "@/components/ui";
import { WithdrawalStatus } from "@/components/withdrawal-status";
import type { LedgerEntry } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { maskPixKey } from "@/lib/br";
import { getQuote } from "@/lib/fx";
import { floorToStep, formatBrl, formatUsd } from "@/lib/money";
import { getSettings } from "@/lib/settings";
import { dayInBrazil, formatDate, formatLongDate, formatShortDate, formatTime } from "@/lib/time";
import { getBalance, listLedger, listWithdrawals, OPEN_STATUSES } from "@/lib/wallet";
import { WithdrawForm } from "./withdraw-form";

export const metadata: Metadata = { title: "Carteira" };

const KIND: Record<LedgerEntry["kind"], string> = {
  task: "Tarefa",
  network: "Rede parceira",
  chargeback: "Estorno",
  withdrawal: "Saque",
  refund: "Devolução",
  adjustment: "Ajuste",
};

function groupByDay(entries: LedgerEntry[]) {
  const today = dayInBrazil();
  const yesterday = dayInBrazil(new Date(Date.now() - 86_400_000));
  const groups: { day: string; label: string; entries: LedgerEntry[] }[] = [];
  for (const entry of entries) {
    const day = dayInBrazil(entry.createdAt);
    const last = groups.at(-1);
    if (last?.day === day) last.entries.push(entry);
    else {
      const label = day === today ? "Hoje" : day === yesterday ? "Ontem" : formatLongDate(entry.createdAt);
      groups.push({ day, label, entries: [entry] });
    }
  }
  return groups;
}

export default async function WalletPage() {
  const user = await requireUser("/app/carteira");
  const [settings, quote] = await Promise.all([getSettings(), getQuote()]);
  const [balance, entries, withdrawals] = await Promise.all([
    getBalance(user.id, settings.mode),
    listLedger(user.id, settings.mode),
    listWithdrawals(user.id, settings.mode),
  ]);

  const openWithdrawal = withdrawals.find((item) => (OPEN_STATUSES as readonly string[]).includes(item.status));
  const hasProfile = user.cpf && user.pixKey && user.pixKeyType;
  const canReachMinimum = balance.available >= settings.minWithdrawalMicros;
  const testCredit =
    settings.mode === "test" && !canReachMinimum && !openWithdrawal ? (
      <ActionButton url="/api/carteira/teste">Adicionar US$ 5,00 fictícios</ActionButton>
    ) : null;
  const now = new Date();

  return (
    <>
      <BalanceBand
        balance={balance}
        quote={quote}
        minMicros={settings.minWithdrawalMicros}
        action={testCredit}
      />

      <main className="mx-auto grid w-full max-w-[1180px] gap-14 px-4 py-10 sm:px-6 sm:py-14">
        <h1 className="sr-only">Carteira</h1>

        <section aria-labelledby="sacar">
          <h2 id="sacar" className="text-2xl sm:text-3xl">
            {openWithdrawal ? "Saque em andamento" : "Sacar no Pix"}
          </h2>

          {openWithdrawal ? (
            <div className="mt-6 flex flex-wrap items-center justify-between gap-5 rounded-caixa bg-folha p-5 sm:p-7">
              <div>
                <p className="largo num text-3xl font-extrabold">{formatBrl(openWithdrawal.netCents)}</p>
                <p className="mt-1.5">
                  <WithdrawalStatus status={openWithdrawal.status} />
                </p>
              </div>
              <Link href={`/app/carteira/saques/${openWithdrawal.id}`} className={buttonClass("secondary")}>
                Acompanhar saque
              </Link>
            </div>
          ) : !hasProfile ? (
            <div className="mt-6 rounded-caixa bg-folha p-5 sm:p-7">
              <p className="max-w-[56ch] text-lg">
                Para receber, cadastre seu CPF e uma chave Pix no seu nome. Você faz isso uma vez só.
              </p>
              <Link href="/app/conta" className={`${buttonClass()} mt-5`}>
                Cadastrar CPF e chave Pix
              </Link>
            </div>
          ) : !quote ? (
            <p className="mt-4 max-w-[56ch]">
              A cotação do dólar está fora do ar, então os saques estão pausados. Seu saldo continua guardado. Tente de
              novo em alguns minutos.
            </p>
          ) : !canReachMinimum ? (
            <p className="mt-4 max-w-[56ch]">
              O saque abre quando seu saldo disponível chegar a {formatUsd(settings.minWithdrawalMicros, 2)}. O dinheiro
              vai para a sua chave Pix {maskPixKey(user.pixKeyType!, user.pixKey!)}.
            </p>
          ) : (
            <WithdrawForm
              availableMicros={floorToStep(balance.available)}
              minMicros={settings.minWithdrawalMicros}
              feeCents={settings.withdrawalFeeCents}
              rate={quote.rate}
              rateNote={
                quote.source === "ptax"
                  ? `PTAX de ${formatShortDate(quote.quotedAt)}`
                  : `Definida em ${formatShortDate(quote.quotedAt)}`
              }
              pixLabel={maskPixKey(user.pixKeyType!, user.pixKey!)}
            />
          )}
        </section>

        <div className="grid gap-14 lg:grid-cols-[1.35fr_1fr] lg:gap-20">
          <section aria-labelledby="extrato">
            <h2 id="extrato" className="text-2xl sm:text-3xl">
              Extrato
            </h2>
            {entries.length === 0 ? (
              <p className="mt-4 max-w-[48ch]">
                Cada tarefa concluída vira uma linha aqui.{" "}
                <Link href="/app" className="font-semibold underline underline-offset-4">
                  Fazer a primeira
                </Link>
              </p>
            ) : (
              groupByDay(entries).map((group) => (
                <div key={group.day} className="mt-7">
                  <h3 className="border-b-2 border-carbono pb-2 text-base">{group.label}</h3>
                  <ul>
                    {group.entries.map((entry) => (
                      <li
                        key={entry.id}
                        className="flex items-baseline justify-between gap-5 border-b border-carbono/15 py-3"
                      >
                        <div className="min-w-0">
                          <p className="font-medium">
                            {entry.withdrawalId ? (
                              <Link
                                href={`/app/carteira/saques/${entry.withdrawalId}`}
                                className="underline decoration-carbono/40 underline-offset-4 hover:decoration-carbono"
                              >
                                {entry.description}
                              </Link>
                            ) : (
                              entry.description
                            )}
                          </p>
                          <p className="estreito num text-sm text-carbono-medio">
                            {KIND[entry.kind]} às {formatTime(entry.createdAt)}
                            {entry.availableAt > now ? `, libera em ${formatDate(entry.availableAt)}` : ""}
                          </p>
                        </div>
                        <p
                          className={`num shrink-0 font-bold ${entry.amountMicros > 0 ? "text-pago" : "text-carbono"}`}
                        >
                          {entry.amountMicros > 0 ? "+" : ""}
                          {formatUsd(entry.amountMicros)}
                        </p>
                      </li>
                    ))}
                  </ul>
                </div>
              ))
            )}
          </section>

          <section aria-labelledby="saques">
            <h2 id="saques" className="text-2xl sm:text-3xl">
              Saques
            </h2>
            {withdrawals.length === 0 ? (
              <p className="mt-4 max-w-[40ch]">Nenhum saque ainda. Os comprovantes ficam guardados aqui.</p>
            ) : (
              <ul className="mt-5 border-t-2 border-carbono">
                {withdrawals.map((item) => (
                  <li key={item.id} className="border-b border-carbono/15">
                    <Link
                      href={`/app/carteira/saques/${item.id}`}
                      className="-mx-2 flex items-center justify-between gap-4 rounded-controle px-2 py-3.5 hover:bg-via-media"
                    >
                      <span>
                        <span className="num block font-bold">{formatBrl(item.netCents)}</span>
                        <span className="estreito num text-sm text-carbono-medio">{formatDate(item.requestedAt)}</span>
                      </span>
                      <span className="text-right text-sm">
                        <WithdrawalStatus status={item.status} />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </main>
    </>
  );
}
