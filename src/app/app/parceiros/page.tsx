import type { Metadata } from "next";
import Link from "next/link";
import { buttonClass } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { isConfigured, NETWORKS } from "@/lib/networks";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "Parceiros" };

export default async function PartnersPage() {
  const user = await requireUser("/app/parceiros");
  const settings = await getSettings();
  const admin = user.role === "admin";
  // No modo de teste as redes ficam visíveis só para quem administra: ofertas de verdade gerariam saldo fictício.
  const networks = settings.mode === "live" || admin ? NETWORKS.filter(isConfigured) : [];
  const hold =
    settings.networkHoldDays === 0
      ? "já libera para saque"
      : `fica ${settings.networkHoldDays === 1 ? "1 dia" : `${settings.networkHoldDays} dias`} em carência antes de liberar para saque`;

  return (
    <main className="mx-auto w-full max-w-[1180px] px-4 pt-7 pb-14 sm:px-6 sm:pt-12">
      <h1 className="text-3xl sm:text-4xl">Redes parceiras</h1>
      <p className="mt-3 max-w-[62ch] text-lg">
        Empresas de fora do Brasil que pagam por vídeos, testes de aplicativos e pesquisas. O crédito aparece no extrato
        assim que a rede confirma e {hold}.
      </p>

      {networks.length > 0 ? (
        <ul className="mt-9 border-t-2 border-carbono">
          {networks.map((network) => (
            <li
              key={network.id}
              className="grid items-center gap-x-8 gap-y-4 border-b border-carbono/20 py-6 sm:grid-cols-[1fr_auto]"
            >
              <div>
                <h2 className="text-xl">{network.name}</h2>
                <p className="mt-1.5">{network.offers}</p>
                <p className="estreito mt-0.5 text-sm text-carbono-medio">{network.country}</p>
              </div>
              <Link href={`/app/parceiros/${network.id}`} className={`${buttonClass()} justify-self-start`}>
                Ver ofertas
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <div className="mt-9 rounded-caixa bg-folha p-6 sm:p-9">
          <h2 className="text-xl">Nenhuma rede conectada ainda</h2>
          <p className="mt-2.5 max-w-[56ch]">
            {admin
              ? "Você conecta cada rede com as chaves que ela entrega depois de aprovar o seu cadastro como publisher."
              : "Enquanto isso, as tarefas de vídeo e de visita a sites continuam abertas."}
          </p>
          <Link
            href={admin ? "/app/admin/integracoes" : "/app"}
            className={`${buttonClass(admin ? "primary" : "secondary")} mt-6`}
          >
            {admin ? "Conectar redes" : "Ver tarefas"}
          </Link>
        </div>
      )}
    </main>
  );
}
