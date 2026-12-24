import { CopyButton } from "@/components/copy-field";
import { WithdrawalStatus } from "@/components/withdrawal-status";
import { listAdminWithdrawals } from "@/lib/admin";
import { canPayWithAsaas } from "@/lib/asaas";
import { requireAdmin } from "@/lib/auth";
import { formatCpf, PIX_LABELS } from "@/lib/br";
import { formatBrl, formatRate, formatUsd } from "@/lib/money";
import { getSettings } from "@/lib/settings";
import { formatDate, formatDateTime } from "@/lib/time";
import { WithdrawalActions } from "./actions";

export default async function AdminWithdrawalsPage() {
  await requireAdmin();
  const { mode } = await getSettings();
  const { open, closed } = await listAdminWithdrawals(mode);
  const asaas = canPayWithAsaas(mode);

  return (
    <>
      <h1 className="text-3xl sm:text-4xl">Saques</h1>
      <p className="mt-3 max-w-[62ch]">
        {asaas
          ? mode === "test"
            ? "O Asaas está em sandbox: o envio passa pela API, sem dinheiro real."
            : "Ao aprovar, o Pix sai da sua conta do Asaas."
          : mode === "test"
            ? "No modo de teste, aprovar só simula o pagamento."
            : "O Asaas não está conectado. Pague pelo seu banco e registre o código da transação."}
      </p>

      {open.length === 0 ? (
        <p className="mt-8 rounded-caixa bg-folha p-6 text-lg font-medium sm:p-8">Nenhum saque esperando.</p>
      ) : (
        <ul className="mt-8 grid gap-5">
          {open.map(({ withdrawal, email, since, signals }) => (
            <li key={withdrawal.id} className="rounded-caixa bg-folha p-5 sm:p-7">
              <div className="flex flex-wrap items-start justify-between gap-x-8 gap-y-3">
                <div>
                  <p className="largo num text-3xl leading-none font-extrabold">{formatBrl(withdrawal.netCents)}</p>
                  <p className="num mt-2 text-carbono-medio">
                    {formatUsd(withdrawal.amountMicros)} a {formatRate(Number(withdrawal.rate))}
                    {withdrawal.feeCents > 0 ? `, taxa de ${formatBrl(withdrawal.feeCents)}` : ""}
                  </p>
                </div>
                <div className="sm:text-right">
                  <WithdrawalStatus status={withdrawal.status} />
                  <p className="estreito num text-sm text-carbono-medio">{formatDateTime(withdrawal.requestedAt)}</p>
                </div>
              </div>

              <dl className="mt-5 grid gap-x-10 gap-y-4 border-t border-carbono/15 pt-5 sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <dt className="text-sm text-carbono-medio">Quem pediu</dt>
                  <dd className="font-medium">{withdrawal.holderName}</dd>
                  <dd className="text-sm break-all">{email}</dd>
                  <dd className="num text-sm">CPF {formatCpf(withdrawal.holderCpf)}</dd>
                </div>
                <div>
                  <dt className="text-sm text-carbono-medio">Chave Pix ({PIX_LABELS[withdrawal.pixKeyType]})</dt>
                  <dd className="flex items-center gap-1">
                    <span className="font-medium break-all">{withdrawal.pixKey}</span>
                    <CopyButton value={withdrawal.pixKey} label="chave Pix" />
                  </dd>
                </div>
                <div>
                  <dt className="text-sm text-carbono-medio">Sinais da conta</dt>
                  <dd>Criada em {formatDate(since)}</dd>
                  <dd>
                    {signals.tasksDone === 1 ? "1 tarefa concluída" : `${signals.tasksDone} tarefas concluídas`}
                  </dd>
                  <dd className={signals.sameIpAccounts > 0 ? "font-semibold text-aviso" : ""}>
                    {signals.sameIpAccounts === 0
                      ? "Nenhuma outra conta na mesma rede"
                      : signals.sameIpAccounts === 1
                        ? "Outra conta usa a mesma rede"
                        : `Outras ${signals.sameIpAccounts} contas usam a mesma rede`}
                  </dd>
                </div>
              </dl>

              {withdrawal.note ? <p className="mt-5 font-medium text-aviso">{withdrawal.note}</p> : null}
              <div className="mt-6">
                <WithdrawalActions
                  id={withdrawal.id}
                  status={withdrawal.status}
                  test={mode === "test"}
                  asaas={asaas}
                  hasTransfer={withdrawal.providerRef !== null}
                />
              </div>
            </li>
          ))}
        </ul>
      )}

      {closed.length > 0 ? (
        <section className="mt-14">
          <h2 className="text-2xl">Encerrados</h2>
          <ul className="mt-5 border-t-2 border-carbono">
            {closed.map(({ withdrawal, email }) => (
              <li
                key={withdrawal.id}
                className="grid gap-x-8 gap-y-1 border-b border-carbono/15 py-3.5 sm:grid-cols-[7rem_1fr_auto] sm:items-baseline"
              >
                <p className="num font-bold">{formatBrl(withdrawal.netCents)}</p>
                <div className="min-w-0">
                  <p className="font-medium break-words">
                    {withdrawal.holderName} <span className="font-normal text-carbono-medio">({email})</span>
                  </p>
                  {withdrawal.note ? <p className="text-sm text-carbono-medio">{withdrawal.note}</p> : null}
                </div>
                <div className="text-sm sm:text-right">
                  <WithdrawalStatus status={withdrawal.status} />
                  <p className="num text-carbono-medio">
                    {formatDateTime(withdrawal.settledAt ?? withdrawal.requestedAt)}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </>
  );
}
