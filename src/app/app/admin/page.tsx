import Link from "next/link";
import { Receipt } from "@/components/receipt";
import { buttonClass } from "@/components/ui";
import { getOverview } from "@/lib/admin";
import { requireAdmin } from "@/lib/auth";
import { getQuote } from "@/lib/fx";
import { formatBrl, formatUsd, usdToBrlCents } from "@/lib/money";
import { getSettings } from "@/lib/settings";

const summarize = (total: number, cents: number, one: string, many: string) =>
  total === 0 ? "Nenhum" : `${formatBrl(cents)} em ${total} ${total === 1 ? one : many}`;

export default async function AdminPage() {
  await requireAdmin();
  const [settings, quote] = await Promise.all([getSettings(), getQuote()]);
  const data = await getOverview(settings.mode);
  const test = settings.mode === "test";

  return (
    <>
      <h1 className="text-3xl sm:text-4xl">Resumo</h1>
      <p className="mt-3 max-w-[60ch] text-lg">
        {data.people === 1 ? "1 conta" : `${data.people} contas`} e{" "}
        {data.tasksToday === 1 ? "1 tarefa concluída" : `${data.tasksToday} tarefas concluídas`} hoje.
        {data.queueCount > 0 ? (
          <>
            {" "}
            <Link href="/app/admin/saques" className="font-semibold underline underline-offset-4">
              {data.queueCount === 1 ? "1 saque espera" : `${data.queueCount} saques esperam`} por você
            </Link>
            .
          </>
        ) : null}
      </p>

      {test ? (
        <section className="mt-8 flex flex-wrap items-center justify-between gap-5 rounded-caixa bg-carbono p-6 text-white sm:p-8">
          <div>
            <h2 className="text-xl">O app está em modo de teste</h2>
            <p className="mt-2 max-w-[56ch] text-white/85">
              Tudo funciona, mas com dinheiro fictício. Para pagar de verdade, você precisa de uma conta no Asaas com
              saldo e de anunciantes ou redes que paguem você.
            </p>
          </div>
          <Link href="/app/admin/integracoes" className={buttonClass("light")}>
            Ver o que falta
          </Link>
        </section>
      ) : null}

      <div className="mt-10 grid items-start gap-9 lg:grid-cols-2 lg:gap-12">
        <Receipt
          title="Quanto entrou"
          aside={test ? "Fictício" : "Desde o início"}
          rows={[
            { label: "Anunciantes", value: formatUsd(data.adsMicros) },
            { label: "Redes parceiras", value: formatUsd(data.networksMicros) },
            { label: "Creditado às pessoas", value: formatUsd(-data.creditedMicros) },
            { label: "Fica no app", value: formatUsd(data.marginMicros), strong: true },
          ]}
        />
        <Receipt
          title="Quanto o app deve"
          aside={test ? "Fictício" : "Agora"}
          rows={[
            { label: "Pix já pagos", value: summarize(data.paidCount, data.paidCents, "envio", "envios") },
            { label: "Saques abertos", value: summarize(data.queueCount, data.queueCents, "pedido", "pedidos") },
            {
              label: "Saldos em reais",
              value: quote ? formatBrl(usdToBrlCents(data.owedMicros, quote.rate)) : "Sem cotação",
            },
            { label: "Saldos das contas", value: formatUsd(data.owedMicros), strong: true },
          ]}
        />
      </div>
      <p className="mt-6 max-w-[64ch] text-carbono-medio">
        Mantenha no Asaas pelo menos o valor dos saldos em reais. As redes costumam pagar você depois de já terem gerado
        crédito para as pessoas.
      </p>
    </>
  );
}
