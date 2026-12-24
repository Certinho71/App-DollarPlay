import { GlobeSimpleIcon, PlayIcon } from "@phosphor-icons/react/dist/ssr";
import Link from "next/link";
import { formatUsd } from "@/lib/money";
import type { TaskCard } from "@/lib/tasks";
import { formatDuration } from "@/lib/time";

/** Pede a imagem no tamanho da miniatura quando o servidor de origem permite. */
function thumbnailUrl(url: string) {
  const parsed = new URL(url);
  if (parsed.hostname !== "images.pexels.com") return url;
  parsed.searchParams.set("w", "320");
  parsed.searchParams.set("h", "180");
  return parsed.toString();
}

function TaskThumb({ task }: { task: TaskCard }) {
  if (task.kind === "video" && task.posterUrl) {
    return (
      <span className="relative block aspect-video overflow-hidden rounded-[8px] bg-via-media">
        {/* eslint-disable-next-line @next/next/no-img-element -- miniaturas vêm do servidor de cada anunciante */}
        <img
          src={thumbnailUrl(task.posterUrl)}
          alt=""
          width={320}
          height={180}
          loading="lazy"
          className="size-full object-cover"
        />
        <span className="absolute bottom-1.5 left-1.5 grid size-6 place-items-center rounded-[6px] bg-vidro/85 text-white">
          <PlayIcon size={12} weight="fill" aria-hidden="true" />
        </span>
      </span>
    );
  }
  const Icon = task.kind === "video" ? PlayIcon : GlobeSimpleIcon;
  return (
    <span className="grid aspect-video place-items-center rounded-[8px] bg-via text-carbono">
      <Icon size={30} weight="bold" aria-hidden="true" />
    </span>
  );
}

function RowContent({ task }: { task: TaskCard }) {
  const left = task.dailyLimit - task.doneToday;
  const partial = task.doneToday > 0 && left > 0;
  return (
    <>
      <TaskThumb task={task} />
      <span className="min-w-0">
        <span className="line-clamp-2 leading-snug font-semibold">{task.title}</span>
        <span className="estreito mt-0.5 line-clamp-1 text-sm text-carbono-medio">{task.advertiser}</span>
        {partial ? (
          <span className="block text-sm font-medium text-pago">
            {left === 1 ? "Falta 1 vez hoje" : `Faltam ${left} vezes hoje`}
          </span>
        ) : null}
      </span>
      <span className="num text-right">
        <span className="block font-bold sm:text-lg">{formatUsd(task.rewardMicros)}</span>
        <span className="text-sm text-carbono-medio">
          {left > 0 ? formatDuration(task.durationSeconds) : "Volta amanhã"}
        </span>
      </span>
    </>
  );
}

const GRID =
  "-mx-2 grid grid-cols-[6rem_minmax(0,1fr)_auto] items-center gap-x-3.5 rounded-caixa p-2 sm:-mx-3 sm:grid-cols-[8.5rem_minmax(0,1fr)_auto] sm:gap-x-5 sm:p-3";

export function TaskRow({ task, href }: { task: TaskCard; href?: string }) {
  return (
    <li>
      {href ? (
        <Link href={href} className={`${GRID} transition-colors hover:bg-via-media`}>
          <RowContent task={task} />
        </Link>
      ) : (
        <div className={`${GRID} opacity-70`}>
          <RowContent task={task} />
        </div>
      )}
    </li>
  );
}
