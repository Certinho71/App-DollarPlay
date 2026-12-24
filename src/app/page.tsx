import { CaretDownIcon } from "@phosphor-icons/react/dist/ssr";
import Link from "next/link";
import { Logo } from "@/components/logo";
import { Receipt } from "@/components/receipt";
import { TaskRow } from "@/components/task-row";
import { TestBanner } from "@/components/test-banner";
import { buttonClass } from "@/components/ui";
import { getCurrentUser } from "@/lib/auth";
import { getQuote } from "@/lib/fx";
import { formatBrl, formatRate, formatUsd } from "@/lib/money";
import { getSettings } from "@/lib/settings";
import { listTasks, type TaskCard } from "@/lib/tasks";
import { formatDuration, formatShortDate } from "@/lib/time";
import { Earnings } from "./_inicio/earnings";
import { HeroMeter } from "./_inicio/hero-meter";

export const dynamic = "force-dynamic";

const WRAP = "mx-auto max-w-[1180px] px-4 sm:px-6";

function perSecond(tasks: TaskCard[], kind: TaskCard["kind"]) {
  const ofKind = tasks.filter((task) => task.kind === kind);
  const seconds = ofKind.reduce((sum, task) => sum + task.durationSeconds, 0);
  const micros = ofKind.reduce((sum, task) => sum + task.rewardMicros, 0);
  return seconds ? micros / seconds : 0;
}

export default async function HomePage() {
  const [settings, quote, user] = await Promise.all([getSettings(), getQuote(), getCurrentUser()]);
  const tasks = await listTasks(settings.mode);

  const slots = tasks.flatMap((task) =>
    Array.from({ length: task.dailyLimit }, () => ({
      rewardMicros: task.rewardMicros,
      seconds: task.durationSeconds,
    })),
  );
  const dayMicros = slots.reduce((sum, slot) => sum + slot.rewardMicros, 0);
  const daySeconds = slots.reduce((sum, slot) => sum + slot.seconds, 0);
  const shortest = Math.min(...tasks.map((task) => task.durationSeconds), Infinity);
  const example = tasks[0];
  const start = user ? "/app" : "/cadastro";
  const minimum = formatUsd(settings.minWithdrawalMicros, 2);
  const fee = settings.withdrawalFeeCents;

  const questions = [
    {
      q: "Preciso pagar alguma coisa para sacar?",
      a: `Não. O cadastro é grátis e ninguém precisa depositar nada. ${
        fee > 0 ? `A taxa do saque, de ${formatBrl(fee)}, sai do próprio valor sacado.` : "O saque também não tem taxa."
      } Se alguém pedir um depósito em nome do Trocado para liberar seu dinheiro, é golpe.`,
    },
    {
      q: "Dá para viver disso?",
      a: `Não dá.${
        dayMicros
          ? ` Fazendo todas as tarefas abertas hoje, o máximo é ${formatUsd(dayMicros)} no dia.`
          : ""
      } Serve como um trocado para o tempo que você já passaria no celular.`,
    },
    {
      q: "Por que o taxímetro para quando eu saio da tela?",
      a: "Porque o anunciante paga pela sua atenção. Nos vídeos, o relógio anda com o vídeo tocando na sua frente. Nos sites, ele anda enquanto a página do anunciante está aberta.",
    },
    {
      q: "Quando o Pix chega?",
      a: "Cada pedido pode passar por uma revisão antes do envio. Depois de aprovado, o valor segue por Pix para a sua chave, e a carteira mostra em que etapa ele está.",
    },
    {
      q: "Posso ter mais de uma conta?",
      a: "Não. É uma conta por CPF, e a chave Pix precisa estar no seu nome. Contas repetidas são bloqueadas.",
    },
    {
      q: "Meu saldo muda quando o dólar muda?",
      a: "O saldo fica em dólar, então o valor em reais acompanha a cotação. Quando você pede o saque, o valor em reais fica travado e não muda mais.",
    },
  ];

  return (
    <>
      <TestBanner admin={user?.role === "admin"} />

      <div className="bg-via">
        <header className={`${WRAP} flex items-center justify-between gap-4 py-4`}>
          <Link href="/" aria-label="Trocado, página inicial">
            <Logo compact />
          </Link>
          <nav aria-label="Nesta página" className="hidden gap-7 font-medium lg:flex">
            {tasks.length > 0 ? (
              <>
                <a href="#tarefas" className="underline-offset-4 hover:underline">
                  Tarefas abertas
                </a>
                <a href="#rende" className="underline-offset-4 hover:underline">
                  Quanto rende
                </a>
              </>
            ) : null}
            <a href="#saque" className="underline-offset-4 hover:underline">
              Saque no Pix
            </a>
            <a href="#duvidas" className="underline-offset-4 hover:underline">
              Dúvidas
            </a>
          </nav>
          <div className="flex items-center gap-1 sm:gap-3">
            {user ? (
              <Link href="/app" className={buttonClass("primary", "sm")}>
                Abrir o app
              </Link>
            ) : (
              <>
                <Link href="/entrar" className={`${buttonClass("quiet", "sm")} no-underline`}>
                  Entrar
                </Link>
                <Link href="/cadastro" className={buttonClass("primary", "sm")}>
                  Criar conta
                </Link>
              </>
            )}
          </div>
        </header>

        <main className={`${WRAP} pt-2 pb-14 sm:pt-4 sm:pb-20`}>
          <HeroMeter
            perSecond={{ video: perSecond(tasks, "video"), site: perSecond(tasks, "site") }}
            rate={quote?.rate ?? null}
          />
          <div className="mt-8 grid gap-6 lg:mt-11 lg:grid-cols-[1.3fr_1fr] lg:items-end lg:gap-16">
            <h1 className="text-[clamp(2.35rem,5.6vw,4.15rem)]">O taxímetro roda, quem recebe é você.</h1>
            <div>
              <p className="max-w-[52ch] text-lg">
                Assista a vídeos e visite sites de anunciantes internacionais. Você vê o valor em dólar antes de
                começar e saca em reais, na sua chave Pix.
              </p>
              <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3">
                <Link href={start} className={buttonClass()}>
                  {user ? "Ir para as tarefas" : "Criar conta grátis"}
                </Link>
                {tasks.length > 0 ? (
                  <a href="#tarefas" className={buttonClass("quiet")}>
                    Ver tarefas abertas
                  </a>
                ) : null}
              </div>
            </div>
          </div>
        </main>
      </div>

      {tasks.length > 0 ? (
        <>
          <section id="tarefas" className={`${WRAP} py-16 sm:py-24`}>
            <div className="grid gap-3 lg:grid-cols-[1.3fr_1fr] lg:items-end lg:gap-16">
              <h2 className="text-3xl sm:text-[2.75rem]">Tarefas abertas agora</h2>
              <p>
                {settings.mode === "test" ? "São exemplos, sem anunciante por trás. " : ""}
                Cada pessoa pode fazer {slots.length} por dia: {formatDuration(daySeconds)} no total, por{" "}
                {formatUsd(dayMicros)}.
              </p>
            </div>
            <ul className="mt-8 grid gap-1 lg:grid-cols-2 lg:gap-x-14">
              {tasks.slice(0, 8).map((task) => (
                <TaskRow key={task.id} task={task} href={user ? `/app/tarefas/${task.id}` : "/cadastro"} />
              ))}
            </ul>
          </section>

          <section id="rende" className="bg-carbono text-white">
            <div className={`${WRAP} py-16 sm:py-24`}>
              <h2 className="max-w-[18ch] text-3xl sm:text-[2.75rem]">Quanto dá no fim do mês</h2>
              <Earnings
                tasks={slots}
                minWithdrawalMicros={settings.minWithdrawalMicros}
                rate={quote?.rate ?? null}
              />
            </div>
          </section>
        </>
      ) : null}

      {example ? (
        <section className={`${WRAP} grid items-center gap-10 py-16 sm:py-24 lg:grid-cols-[1fr_26rem] lg:gap-20`}>
          <div>
            <h2 className="text-3xl sm:text-[2.75rem]">De onde sai o dinheiro</h2>
            <div className="mt-5 grid max-w-[60ch] gap-4 text-lg">
              <p>
                O anunciante paga por visualização completa. Uma parte vem para você, e o restante cobre as taxas, a
                proteção contra robôs e a operação do app.
              </p>
              <p>
                Também entram ofertas de redes parceiras, como pesquisas e testes de aplicativos. Elas costumam pagar
                mais por tarefa
                {settings.networkHoldDays > 0
                  ? `, mas o crédito fica ${settings.networkHoldDays === 1 ? "1 dia" : `${settings.networkHoldDays} dias`} em carência, porque a rede ainda pode cancelar.`
                  : "."}
              </p>
            </div>
          </div>
          <Receipt
            title="A divisão"
            aside="Por visualização"
            rows={[
              { label: "Tarefa", value: example.title },
              { label: "Anunciante paga", value: formatUsd(example.priceMicros) },
              { label: "Trocado fica com", value: formatUsd(example.priceMicros - example.rewardMicros) },
              { label: "Você recebe", value: formatUsd(example.rewardMicros), strong: true },
            ]}
          />
        </section>
      ) : null}

      <section id="saque" className="bg-via-media">
        <div className={`${WRAP} grid gap-10 py-16 sm:py-24 lg:grid-cols-[1fr_1.25fr] lg:gap-20`}>
          <div>
            <h2 className="text-3xl sm:text-[2.75rem]">Do dólar para o seu Pix</h2>
            {quote ? (
              <div className="mt-6">
                <p className="text-carbono-medio">Um dólar vale</p>
                <p className="largo num text-4xl font-extrabold sm:text-5xl">{formatRate(quote.rate)}</p>
                <p className="mt-2 text-carbono-medio">
                  {quote.source === "ptax"
                    ? `PTAX de compra do Banco Central, ${formatShortDate(quote.quotedAt)}`
                    : `Cotação definida pelo Trocado em ${formatShortDate(quote.quotedAt)}`}
                </p>
              </div>
            ) : null}
          </div>
          <ol className="grid gap-0">
            {[
              {
                title: "Complete o cadastro",
                text: "Informe seu CPF e uma chave Pix no seu nome: CPF, celular, e-mail ou chave aleatória.",
              },
              {
                title: `Peça o saque a partir de ${minimum}`,
                text: `O valor em reais aparece antes de você confirmar e fica travado no pedido. ${
                  fee > 0 ? `A taxa é de ${formatBrl(fee)} por saque.` : "Não há taxa de saque."
                }`,
              },
              {
                title: "Acompanhe até cair",
                text: "A carteira mostra cada etapa e guarda o comprovante. Se o banco recusar, o valor volta para o seu saldo.",
              },
            ].map((step, i) => (
              <li
                key={step.title}
                className="grid grid-cols-[2.75rem_1fr] border-t border-carbono/25 py-6 first:border-t-0 first:pt-0 lg:first:pt-1"
              >
                <span className="largo num text-2xl font-extrabold">{i + 1}</span>
                <div>
                  <h3 className="text-xl">{step.title}</h3>
                  <p className="mt-2 max-w-[56ch]">{step.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="duvidas" className={`${WRAP} grid gap-8 py-16 sm:py-24 lg:grid-cols-[1fr_1.9fr] lg:gap-20`}>
        <h2 className="text-3xl sm:text-[2.75rem]">Antes de criar a conta</h2>
        <div>
          {questions.map((item) => (
            <details key={item.q} className="group border-b border-carbono/20 first:border-t">
              <summary className="flex list-none items-center justify-between gap-6 py-5 text-lg font-semibold [&::-webkit-details-marker]:hidden">
                {item.q}
                <CaretDownIcon
                  size={20}
                  weight="bold"
                  aria-hidden="true"
                  className="shrink-0 transition-transform group-open:rotate-180"
                />
              </summary>
              <p className="max-w-[64ch] pb-6">{item.a}</p>
            </details>
          ))}
        </div>
      </section>

      <footer className="bg-via">
        <div className={`${WRAP} flex flex-wrap items-center justify-between gap-8 py-14 sm:py-16`}>
          <h2 className="max-w-[20ch] text-2xl sm:text-4xl">
            {Number.isFinite(shortest)
              ? `A tarefa mais rápida de hoje leva ${formatDuration(shortest)}.`
              : "Entre agora e veja quando a próxima tarefa abrir."}
          </h2>
          <Link href={start} className={buttonClass()}>
            {user ? "Ir para as tarefas" : "Criar conta grátis"}
          </Link>
        </div>
        <div className={WRAP}>
          <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4 border-t border-carbono/25 py-7">
            <Logo />
            <ul className="flex flex-wrap gap-x-7 gap-y-2 font-medium">
              <li>
                <Link href="/regras" className="underline-offset-4 hover:underline">
                  Regras e privacidade
                </Link>
              </li>
              {settings.supportEmail ? (
                <li>
                  <a href={`mailto:${settings.supportEmail}`} className="underline-offset-4 hover:underline">
                    {settings.supportEmail}
                  </a>
                </li>
              ) : null}
            </ul>
          </div>
        </div>
      </footer>
    </>
  );
}
