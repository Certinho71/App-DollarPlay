import { GlobeSimpleIcon, PlayIcon } from "@phosphor-icons/react/dist/ssr";
import type { Metadata } from "next";
import Link from "next/link";
import { BalanceBand } from "@/components/balance-band";
import { TaskRow } from "@/components/task-row";
import { buttonClass } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { getQuote } from "@/lib/fx";
import { formatUsd } from "@/lib/money";
import { isConfigured, NETWORKS } from "@/lib/networks";
import { getSettings } from "@/lib/settings";
import { isAvailable, listTasks, type TaskCard } from "@/lib/tasks";
import { formatDuration } from "@/lib/time";
import { getBalance } from "@/lib/wallet";

export const metadata: Metadata = { title: "Tarefas" };

const FILTERS = [
  { value: undefined, label: "Todas" },
  { value: "video", label: "Vídeos" },
  { value: "site", label: "Sites" },
] as const;

export default async function TasksPage({
  searchParams,
}: {
  searchParams: Promise<{ tipo?: string | string[] }>;
}) {
  const user = await requireUser("/app");
  const [{ tipo }, settings, quote] = await Promise.all([searchParams, getSettings(), getQuote()]);
  const [balance, tasks] = await Promise.all([
    getBalance(user.id, settings.mode),
    listTasks(settings.mode, user.id),
  ]);

  const kind = tipo === "video" || tipo === "site" ? tipo : undefined;
  const visible = kind ? tasks.filter((task) => task.kind === kind) : tasks;
  // As que ainda não foram feitas hoje vêm antes das que só faltam repetir.
  const open = visible
    .filter(isAvailable)
    .sort((a, b) => Number(a.doneToday > 0) - Number(b.doneToday > 0));
  const done = visible.filter((task) => !isAvailable(task));
  const [first, ...rest] = open;

  const leftToday = tasks.reduce(
    (sum, task) => {
      const times = task.dailyLimit - task.doneToday;
      return {
        count: sum.count + times,
        micros: sum.micros + times * task.rewardMicros,
        seconds: sum.seconds + times * task.durationSeconds,
      };
    },
    { count: 0, micros: 0, seconds: 0 },
  );

  return (
    <>
      <BalanceBand
        balance={balance}
        quote={quote}
        minMicros={settings.minWithdrawalMicros}
        action={
          balance.available >= settings.minWithdrawalMicros ? (
            <Link href="/app/carteira" className={buttonClass()}>
              Sacar no Pix
            </Link>
          ) : null
        }
      />

      <main className="mx-auto w-full max-w-[1180px] px-4 py-9 sm:px-6 sm:py-12">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
          <div>
            <h1 className="text-3xl sm:text-4xl">Tarefas de hoje</h1>
            {leftToday.count > 0 ? (
              <p className="mt-2 text-carbono-medio">
                {leftToday.count === 1 ? "Resta 1" : `Restam ${leftToday.count}`}, somando{" "}
                {formatDuration(leftToday.seconds)} e {formatUsd(leftToday.micros)}.
              </p>
            ) : null}
          </div>
          {tasks.length > 0 ? (
            <nav aria-label="Filtrar tarefas" className="flex gap-1 rounded-[13px] bg-via-media p-1">
              {FILTERS.map(({ value, label }) => (
                <Link
                  key={label}
                  href={value ? `/app?tipo=${value}` : "/app"}
                  scroll={false}
                  aria-current={value === kind ? "true" : undefined}
                  className={`rounded-controle px-4 py-2 font-semibold transition-colors ${
                    value === kind ? "bg-carbono text-white" : "hover:bg-white/70"
                  }`}
                >
                  {label}
                </Link>
              ))}
            </nav>
          ) : null}
        </div>

        {first ? (
          <Featured task={first} />
        ) : (
          <Empty
            anyTask={tasks.length > 0}
            admin={user.role === "admin"}
            partners={settings.mode === "live" && NETWORKS.some(isConfigured)}
          />
        )}

        {rest.length > 0 ? (
          <ul className="mt-6 grid gap-1 lg:grid-cols-2 lg:gap-x-14">
            {rest.map((task) => (
              <TaskRow key={task.id} task={task} href={`/app/tarefas/${task.id}`} />
            ))}
          </ul>
        ) : null}

        {done.length > 0 ? (
          <section className="mt-12">
            <h2 className="text-xl">Feitas hoje</h2>
            <ul className="mt-4 grid gap-1 lg:grid-cols-2 lg:gap-x-14">
              {done.map((task) => (
                <TaskRow key={task.id} task={task} />
              ))}
            </ul>
          </section>
        ) : null}
      </main>
    </>
  );
}

function Featured({ task }: { task: TaskCard }) {
  const video = task.kind === "video";
  return (
    <Link
      href={`/app/tarefas/${task.id}`}
      className="group mt-7 grid overflow-hidden rounded-caixa bg-folha shadow-[0_20px_34px_-26px_rgb(17_27_74/0.65)] md:grid-cols-[1.35fr_1fr]"
    >
      <span className="relative block aspect-video bg-via md:aspect-auto md:min-h-72">
        {video && task.posterUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- imagem vem do servidor do anunciante
          <img src={task.posterUrl} alt="" className="absolute inset-0 size-full object-cover" />
        ) : (
          <span className="absolute inset-0 grid place-items-center">
            <GlobeSimpleIcon size={96} weight="thin" aria-hidden="true" />
          </span>
        )}
        {video ? (
          <span className="absolute bottom-4 left-4 grid size-14 place-items-center rounded-[14px] bg-vidro/85 text-white transition-transform group-hover:scale-105">
            <PlayIcon size={26} weight="fill" aria-hidden="true" />
          </span>
        ) : null}
      </span>
      <span className="flex flex-col p-5 sm:p-7">
        <span className="largo text-xl leading-tight font-bold sm:text-2xl">{task.title}</span>
        <span className="mt-1.5 text-carbono-medio">{task.advertiser}</span>
        <span className="mt-auto flex flex-wrap items-end justify-between gap-4 pt-6">
          <span>
            <span className="largo num block text-3xl leading-none font-extrabold">
              {formatUsd(task.rewardMicros)}
            </span>
            <span className="mt-1.5 block text-carbono-medio">
              por {formatDuration(task.durationSeconds)} {video ? "de vídeo" : "no site"}
            </span>
          </span>
          <span className={buttonClass()}>Começar</span>
        </span>
      </span>
    </Link>
  );
}

function Empty({ anyTask, admin, partners }: { anyTask: boolean; admin: boolean; partners: boolean }) {
  return (
    <div className="mt-7 rounded-caixa bg-folha p-7 sm:p-10">
      <h2 className="text-2xl">{anyTask ? "Você fez tudo por hoje" : "Nenhuma tarefa aberta agora"}</h2>
      <p className="mt-3 max-w-[52ch]">
        {anyTask
          ? "As tarefas voltam a abrir à meia-noite, no horário de Brasília."
          : "Elas aparecem aqui assim que um anunciante abre uma campanha."}
      </p>
      <div className="mt-6 flex flex-wrap gap-3 empty:hidden">
        {admin && !anyTask ? (
          <Link href="/app/admin/tarefas/nova" className={buttonClass()}>
            Criar tarefa
          </Link>
        ) : null}
        {partners ? (
          <Link href="/app/parceiros" className={buttonClass("secondary")}>
            Ver ofertas dos parceiros
          </Link>
        ) : null}
      </div>
    </div>
  );
}
