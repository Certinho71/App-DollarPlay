import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/logo";
import { TestBanner } from "@/components/test-banner";
import { formatBrl, formatUsd } from "@/lib/money";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "Regras e privacidade" };
export const dynamic = "force-dynamic";

export default async function RulesPage() {
  const settings = await getSettings();
  const hold =
    settings.networkHoldDays === 0
      ? "liberam na hora"
      : `ficam ${settings.networkHoldDays === 1 ? "1 dia" : `${settings.networkHoldDays} dias`} em carência`;

  const sections = [
    {
      title: "Quem pode participar",
      items: [
        "Pessoas com 18 anos ou mais, com CPF válido.",
        "É uma conta por pessoa. O mesmo CPF ou a mesma chave Pix não podem estar em duas contas.",
        "A chave Pix precisa estar no nome de quem tem a conta.",
      ],
    },
    {
      title: "Como os créditos funcionam",
      items: [
        "O valor e o tempo de cada tarefa aparecem antes de começar.",
        "O tempo é medido no nosso servidor. Sair da tela pausa o relógio, e só uma tarefa roda por vez em cada conta.",
        "No fim, uma pergunta rápida confirma que há uma pessoa ali. Três respostas erradas encerram a tarefa sem crédito.",
        "Cada tarefa tem um limite por dia e termina quando a verba do anunciante acaba.",
        `Ofertas de redes parceiras ${hold}. Se a rede cancelar a conversão, o crédito é estornado.`,
      ],
    },
    {
      title: "Saques",
      items: [
        `O saque mínimo é ${formatUsd(settings.minWithdrawalMicros, 2)}. ${
          settings.withdrawalFeeCents > 0
            ? `A taxa é de ${formatBrl(settings.withdrawalFeeCents)}, descontada do valor sacado.`
            : "Não há taxa."
        }`,
        "A conversão usa a cotação mostrada no pedido, e o valor em reais não muda depois disso.",
        "Pedidos podem passar por revisão. Se um saque for recusado ou falhar, o valor volta ao saldo com o motivo.",
        "Nunca pedimos depósito, compra ou taxa antecipada para liberar um saque.",
      ],
    },
    {
      title: "O que bloqueia uma conta",
      items: [
        "Usar robôs, emuladores ou programas que simulem visualizações.",
        "Criar várias contas, usar dados de outra pessoa ou esconder a origem do acesso para receber tarefas de outro país.",
      ],
    },
    {
      title: "Seus dados",
      items: [
        "Guardamos nome, e-mail, CPF, chave Pix, histórico de tarefas e endereço IP dos acessos. Usamos esses dados para pagar você e evitar fraudes.",
        "Para enviar o Pix, a chave e o valor vão para a instituição de pagamento.",
        "Redes parceiras recebem um código que identifica sua conta, sem nome, e-mail ou CPF. Os sites delas e os dos anunciantes têm políticas próprias.",
        "O único cookie do app é o que mantém você conectado.",
        "Você pode excluir a conta na página Conta. Seus dados saem do cadastro, e os comprovantes dos saques já feitos continuam guardados.",
      ],
    },
  ];

  return (
    <>
      <TestBanner />
      <div className="bg-via">
        <header className="mx-auto max-w-[820px] px-4 pt-4 pb-12 sm:px-6 sm:pb-16">
          <Link href="/" aria-label="Trocado, página inicial" className="inline-block">
            <Logo />
          </Link>
          <h1 className="mt-12 text-4xl sm:text-5xl">Regras e privacidade</h1>
        </header>
      </div>
      <main className="mx-auto grid max-w-[820px] gap-12 px-4 py-12 sm:px-6 sm:py-16">
        {sections.map((section) => (
          <section key={section.title}>
            <h2 className="text-2xl">{section.title}</h2>
            <ul className="mt-4 grid max-w-[68ch] list-disc gap-3 pl-5 marker:text-carbono-medio">
              {section.items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </section>
        ))}
        {settings.supportEmail ? (
          <section>
            <h2 className="text-2xl">Contato</h2>
            <p className="mt-4">
              Escreva para{" "}
              <a href={`mailto:${settings.supportEmail}`} className="font-semibold underline underline-offset-4">
                {settings.supportEmail}
              </a>
              .
            </p>
          </section>
        ) : null}
      </main>
    </>
  );
}
