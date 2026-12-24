import { ArrowLeftIcon } from "@phosphor-icons/react/dist/ssr";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getQuote } from "@/lib/fx";
import { getSettings } from "@/lib/settings";
import { findTask, isAvailable, listTasks } from "@/lib/tasks";
import { TaskRunner } from "./task-runner";

export const metadata: Metadata = { title: "Tarefa" };

export default async function TaskPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/app/tarefas/${id}`);
  const [settings, quote] = await Promise.all([getSettings(), getQuote()]);
  const [found, tasks] = await Promise.all([
    findTask(settings.mode, id, user.id),
    listTasks(settings.mode, user.id),
  ]);
  if (!found) notFound();
  const { task, closed } = found;

  const next =
    tasks
      .filter((item) => item.id !== id && isAvailable(item))
      .sort((a, b) => Number(a.doneToday > 0) - Number(b.doneToday > 0))[0] ?? (closed ? null : task);

  return (
    <main className="mx-auto w-full max-w-[1180px] px-4 pt-5 pb-12 sm:px-6 sm:pt-8">
      <Link href="/app" className="inline-flex items-center gap-2 font-semibold underline-offset-4 hover:underline">
        <ArrowLeftIcon size={18} weight="bold" aria-hidden="true" />
        Tarefas
      </Link>
      <TaskRunner
        task={task}
        closed={closed}
        rate={quote?.rate ?? null}
        next={next ? { id: next.id, title: next.title } : null}
      />
    </main>
  );
}
