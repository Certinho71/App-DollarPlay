import { CheckCircleIcon, CircleIcon } from "@phosphor-icons/react/dist/ssr";
import { headers } from "next/headers";
import type { ReactNode } from "react";
import { ActionButton } from "@/components/action-button";
import { CopyField } from "@/components/copy-field";
import { countLiveSources } from "@/lib/admin";
import { asaasStatus, fetchAsaasBalance } from "@/lib/asaas";
import { hasWebhookToken } from "@/lib/asaas-webhook";
import { requireAdmin } from "@/lib/auth";
import { publicOrigin } from "@/lib/http";
import { formatBrl } from "@/lib/money";
import { isConfigured, NETWORKS } from "@/lib/networks";
import { getSettings } from "@/lib/settings";

export default async function IntegrationsPage() {
  await requireAdmin();
  const [{ mode }, liveTasks, requestHeaders] = await Promise.all([getSettings(), countLiveSources(), headers()]);
  const origin = publicOrigin(requestHeaders);
  const asaas = asaasStatus();
  const balance = await fetchAsaasBalance(asaas === "production" ? "live" : "test");
  const connected = NETWORKS.filter(isConfigured);
  const live = mode === "live";

  const steps = [
    {
      done: asaas === "production",
      title: "Conta no Asaas, com saldo",
      text: "É dela que sai o Pix. Sem ela, você ainda pode pagar cada saque pelo seu banco e registrar aqui.",
    },
    {
      done: hasWebhookToken(),
      title: "Avisos do Asaas",
      text: "Confirmam sozinhos quando um Pix cai ou é recusado.",
    },
    {
      done: connected.length > 0 || liveTasks > 0,
      title: "Alguém que pague você",
      text: "Uma rede conectada ou um anunciante direto. As tarefas de anunciantes são criadas depois de ligar o modo real.",
    },
  ];

  return (
    <>
      <h1 className="text-3xl sm:text-4xl">Pagamentos reais</h1>
      <p className="mt-3 max-w-[64ch] text-lg">
        O dinheiro que as pessoas sacam sai da sua conta no Asaas, e quem repõe são os anunciantes e as redes. O app faz
        o controle entre os dois.
      </p>

      <section className="mt-9 rounded-caixa bg-folha p-5 sm:p-8">
        <div>
          <h2 className="text-2xl">{live ? "O modo real está ligado" : "Antes de ligar"}</h2>
          <ul className="mt-5 grid gap-5">
            {steps.map((step) => (
              <li key={step.title} className="grid grid-cols-[1.6rem_1fr] gap-x-3">
                {step.done ? (
                  <CheckCircleIcon size={26} weight="fill" className="text-pago" aria-label="Feito" />
                ) : (
                  <CircleIcon size={26} className="text-carbono-medio" aria-label="Falta fazer" />
                )}
                <div>
                  <p className="font-semibold">{step.title}</p>
                  <p className="max-w-[56ch] text-carbono-medio">{step.text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
        <div className="mt-7">
          {live ? (
            <ActionButton
              url="/api/admin/ajustes"
              method="PATCH"
              body={{ modo: "test" }}
              tone="danger"
              confirm="Os saldos reais ficam guardados e voltam quando você religar. Até lá, ninguém consegue sacar."
              confirmLabel="Voltar para teste"
            >
              Voltar ao modo de teste
            </ActionButton>
          ) : (
            <ActionButton
              url="/api/admin/ajustes"
              method="PATCH"
              body={{ modo: "live" }}
              tone="primary"
              confirm={`A partir daqui o saldo é dinheiro de verdade. As tarefas e os saldos de teste somem, e toda conta começa do zero.${
                asaas === "production" ? "" : " Como o Asaas não está conectado, você vai pagar cada saque pelo seu banco."
              }`}
              confirmLabel="Ligar modo real"
            >
              Ligar modo real
            </ActionButton>
          )}
        </div>
      </section>

      <section className="mt-14">
        <h2 className="text-2xl">Asaas, para enviar o Pix</h2>
        <div className="mt-5 grid gap-8 lg:grid-cols-[1fr_1fr] lg:gap-14">
          <div className="grid content-start gap-4">
            <p className="font-semibold">
              {asaas === "production"
                ? "Conectado à conta de produção."
                : asaas === "sandbox"
                  ? "Conectado ao sandbox: os saques de teste passam pela API, sem dinheiro real."
                  : asaas === "invalid"
                    ? "A chave não foi reconhecida."
                    : "Ainda não conectado."}
              {balance !== null ? ` Saldo no Asaas: ${formatBrl(balance)}.` : ""}
            </p>
            {asaas === "invalid" ? (
              <p>
                Ela começa com <Code>$aact_prod_</Code> ou <Code>$aact_hmlg_</Code>. Em um arquivo .env, coloque uma barra
                invertida antes do cifrão: <Code>\$aact_prod_</Code>
              </p>
            ) : null}
            <ol className="grid list-decimal gap-3 pl-5 marker:font-bold">
              <li>
                Crie a chave de API no painel do Asaas e guarde em <Code>ASAAS_API_KEY</Code>, nas variáveis de ambiente
                do projeto.
              </li>
              <li>
                Invente um token longo e guarde em <Code>ASAAS_WEBHOOK_TOKEN</Code>. Use o mesmo token nos dois endereços
                ao lado.
              </li>
              <li>
                No Asaas, cadastre o webhook com os eventos de transferência e ligue a autorização de saques em Mecanismos
                de segurança.
              </li>
              <li>
                Desligue o Token App e o Token SMS para transferências. Com eles ligados, cada Pix espera a sua liberação
                manual.
              </li>
            </ol>
          </div>
          <div className="grid content-start gap-5">
            <CopyField label="Webhook de transferências" value={`${origin}/api/webhooks/asaas`} />
            <CopyField label="Autorização de saques" value={`${origin}/api/webhooks/asaas/autorizacao`} />
          </div>
        </div>
      </section>

      <section className="mt-14">
        <h2 className="text-2xl">Redes que pagam por vídeos, visitas e ofertas</h2>
        <p className="mt-3 max-w-[66ch]">
          Cadastre-se como publisher em cada site. Depois da aprovação, guarde as chaves nas variáveis de ambiente e cole
          o endereço de aviso no painel da rede. Não use AdSense nem vídeos do YouTube: o Google proíbe pagar pessoas para
          ver anúncios e vídeos.
        </p>
        <ul className="mt-6 border-t-2 border-carbono">
          {NETWORKS.map((network) => (
            <li
              key={network.id}
              className="grid gap-x-14 gap-y-4 border-b border-carbono/15 py-6 lg:grid-cols-[1fr_1fr]"
            >
              <div>
                <h3 className="text-lg">
                  <a href={network.site} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">
                    {network.name}
                  </a>{" "}
                  <span className={isConfigured(network) ? "text-pago" : "text-carbono-medio"}>
                    ({isConfigured(network) ? "conectada" : "não conectada"})
                  </span>
                </h3>
                <p className="mt-1.5">{network.offers}.</p>
                <p className="text-carbono-medio">{network.adminNote}</p>
              </div>
              <div className="grid content-start gap-3">
                <p className="text-sm">
                  Variáveis:{" "}
                  {network.envKeys.map((key, i) => (
                    <span key={key}>
                      {i > 0 ? " e " : ""}
                      <Code>{key}</Code>
                    </span>
                  ))}
                </p>
                <CopyField
                  label={`Endereço de aviso (${network.method})`}
                  value={`${origin}/api/postback/${network.id}${network.postbackQuery ? `?${network.postbackQuery}` : ""}`}
                />
              </div>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

function Code({ children }: { children: ReactNode }) {
  return <code className="rounded-[5px] bg-via-media px-1.5 py-0.5 font-mono text-[0.85em] break-all">{children}</code>;
}
