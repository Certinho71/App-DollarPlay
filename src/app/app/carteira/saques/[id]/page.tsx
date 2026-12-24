import { ArrowLeftIcon } from "@phosphor-icons/react/dist/ssr";
import { and, eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { ActionButton } from "@/components/action-button";
import { PrintButton } from "@/components/print-button";
import { Receipt } from "@/components/receipt";
import { buttonClass } from "@/components/ui";
import { WithdrawalStatus } from "@/components/withdrawal-status";
import { db } from "@/db";
import { withdrawals, type Withdrawal } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { maskCpf, maskPixKey } from "@/lib/br";
import { formatBrl, formatRate, formatUsd } from "@/lib/money";
import { formatDateTime, formatShortDate } from "@/lib/time";

export const metadata: Metadata = { title: "Comprovante de saque" };

const EXPLAIN: Record<Withdrawal["status"], string> = {
  requested: "Seu pedido está na fila de revisão. Até ele sair para pagamento, você pode cancelar.",
  processing: "O Pix foi enviado e estamos esperando a confirmação do banco.",
  paid: "O Pix foi concluído. Guarde este comprovante se precisar.",
  failed: "O Pix não foi concluído e o valor voltou para o seu saldo.",
  rejected: "O pedido não foi aprovado e o valor voltou para o seu saldo.",
  canceled: "O pedido foi cancelado e o valor voltou para o seu saldo.",
};

export default async function WithdrawalPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/app/carteira/saques/${id}`);
  const [row] = z.uuid().safeParse(id).success
    ? await db
        .select()
        .from(withdrawals)
        .where(and(eq(withdrawals.id, id), eq(withdrawals.userId, user.id)))
        .limit(1)
    : [];
  if (!row) notFound();

  const paid = row.status === "paid";
  // Observações internas de um envio em aberto ficam só na administração.
  const reason = row.status === "failed" || row.status === "rejected" ? row.note : null;
  return (
    <main className="mx-auto w-full max-w-[1000px] px-4 pt-5 pb-14 sm:px-6 sm:pt-8">
      <Link
        href="/app/carteira"
        className="nao-imprimir inline-flex items-center gap-2 font-semibold underline-offset-4 hover:underline"
      >
        <ArrowLeftIcon size={18} weight="bold" aria-hidden="true" />
        Carteira
      </Link>

      <div className="mt-6 grid items-start gap-9 lg:grid-cols-[1fr_27rem] lg:gap-16">
        <div>
          <h1 className="text-3xl sm:text-4xl">Saque de {formatBrl(row.netCents)}</h1>
          <p className="mt-4 text-lg">
            <WithdrawalStatus status={row.status} />
          </p>
          <p className="mt-2 max-w-[46ch]">{row.provider === "simulado" ? row.note : EXPLAIN[row.status]}</p>
          {reason ? <p className="mt-4 max-w-[46ch] font-medium">Motivo: {reason}</p> : null}

          <div className="nao-imprimir mt-7 flex flex-wrap items-start gap-3">
            {row.receiptUrl ? (
              <a href={row.receiptUrl} target="_blank" rel="noopener noreferrer" className={buttonClass()}>
                Comprovante do banco
              </a>
            ) : null}
            {paid ? <PrintButton /> : null}
            {row.status === "requested" ? (
              <ActionButton
                url={`/api/saques/${row.id}/cancelar`}
                tone="danger"
                confirm="O valor volta inteiro para o seu saldo em dólar. Quer cancelar?"
                confirmLabel="Cancelar saque"
              >
                Cancelar saque
              </ActionButton>
            ) : null}
          </div>
        </div>

        <Receipt
          title="Recibo de saque"
          aside={row.mode === "test" ? "Fictício" : "Sua via"}
          rows={[
            { label: "Pedido em", value: formatDateTime(row.requestedAt) },
            ...(row.settledAt
              ? [{ label: paid ? "Pago em" : "Encerrado em", value: formatDateTime(row.settledAt) }]
              : []),
            { label: "Nome", value: row.holderName },
            { label: "CPF", value: maskCpf(row.holderCpf) },
            { label: "Chave Pix", value: maskPixKey(row.pixKeyType, row.pixKey) },
            { label: "Saiu do saldo", value: formatUsd(row.amountMicros) },
            {
              label: row.rateSource === "ptax" ? `PTAX de ${formatShortDate(row.rateQuotedAt)}` : "Cotação",
              value: formatRate(Number(row.rate)),
            },
            { label: "Taxa", value: row.feeCents > 0 ? formatBrl(row.feeCents) : "Sem taxa" },
            { label: paid ? "Você recebeu" : "Valor do Pix", value: formatBrl(row.netCents), strong: true },
          ]}
        >
          {row.endToEndId ? (
            <p className="estreito mt-5 text-sm text-carbono-medio">
              Código da transação
              <span className="mt-0.5 block font-medium break-all text-carbono">{row.endToEndId}</span>
            </p>
          ) : null}
          <p className="estreito mt-5 text-sm text-carbono-medio">
            Pedido
            <span className="mt-0.5 block font-medium break-all text-carbono">{row.id}</span>
          </p>
        </Receipt>
      </div>
    </main>
  );
}
