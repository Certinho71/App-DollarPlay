import Link from "next/link";
import { ActionButton } from "@/components/action-button";
import { buttonClass } from "@/components/ui";
import type { Campaign } from "@/db/schema";
import { listAdminCampaigns } from "@/lib/admin";
import { requireAdmin } from "@/lib/auth";
import { formatUsd } from "@/lib/money";
import { getSettings } from "@/lib/settings";
import { formatDuration } from "@/lib/time";

const STATUS: Record<Campaign["status"], { label: string; color: string }> = {
  active: { label: "Aberta", color: "text-pago" },
  paused: { label: "Pausada", color: "text-aviso" },
  ended: { label: "Encerrada", color: "text-carbono-medio" },
};

export default async function AdminTasksPage() {
  await requireAdmin();
  const { mode } = await getSettings();
  const list = await listAdminCampaigns(mode);

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-5">
        <div>
          <h1 className="text-3xl sm:text-4xl">Tarefas</h1>
          <p className="mt-3 max-w-[58ch]">
            Cada tarefa é uma campanha que um anunciante paga a você. Ela fecha sozinha quando a verba acaba.
          </p>
        </div>
        <Link href="/app/admin/tarefas/nova" className={buttonClass()}>
          Nova tarefa
        </Link>
      </div>

      {list.length === 0 ? (
        <p className="mt-8 rounded-caixa bg-folha p-6 text-lg font-medium sm:p-8">
          Nenhuma tarefa {mode === "live" ? "no modo real" : "cadastrada"} ainda. Crie a primeira.
        </p>
      ) : (
        <ul className="mt-8 border-t-2 border-carbono">
          {list.map((item) => {
            const used = Math.min(100, (item.spentMicros / item.budgetMicros) * 100);
            return (
              <li
                key={item.id}
                className="grid gap-x-10 gap-y-4 border-b border-carbono/15 py-5 lg:grid-cols-[1fr_15rem_auto] lg:items-center"
              >
                <div>
                  <p className="font-semibold">
                    {item.title} <span className={`${STATUS[item.status].color}`}>({STATUS[item.status].label})</span>
                  </p>
                  <p className="estreito num mt-0.5 text-sm text-carbono-medio">
                    {item.kind === "video" ? "Vídeo" : "Site"} de {formatDuration(item.durationSeconds)}. Anunciante paga{" "}
                    {formatUsd(item.priceMicros)}, pessoa recebe {formatUsd(item.rewardMicros)}.
                  </p>
                </div>
                <div>
                  <p className="num text-sm">
                    {formatUsd(item.spentMicros)} de {formatUsd(item.budgetMicros, 2)}
                  </p>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-via" aria-hidden="true">
                    <div className="h-full bg-carbono" style={{ width: `${used}%` }} />
                  </div>
                </div>
                <div className="flex flex-wrap items-start gap-2">
                  <Link href={`/app/admin/tarefas/${item.id}`} className={buttonClass("secondary", "sm")}>
                    Editar
                  </Link>
                  {item.status === "active" ? (
                    <ActionButton
                      url={`/api/admin/campanhas/${item.id}`}
                      method="PATCH"
                      body={{ status: "paused" }}
                      size="sm"
                    >
                      Pausar
                    </ActionButton>
                  ) : (
                    <ActionButton
                      url={`/api/admin/campanhas/${item.id}`}
                      method="PATCH"
                      body={{ status: "active" }}
                      size="sm"
                    >
                      Reabrir
                    </ActionButton>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
