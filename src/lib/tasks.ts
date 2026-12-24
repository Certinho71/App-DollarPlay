import "server-only";
import { randomInt } from "node:crypto";
import { and, count, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  campaigns,
  ledger,
  taskSessions,
  users,
  type Campaign,
  type Challenge,
  type Mode,
} from "@/db/schema";
import { HttpError } from "./http";
import { getSettings } from "./settings";
import { dayInBrazil } from "./time";
import { getBalance, type Tx } from "./wallet";

/** Folga para atraso de rede entre o aparelho e o servidor. */
const TOLERANCE_MS = 1_000;
/** O player avisa a cada 2 s. Sem aviso, só este intervalo conta como assistido. */
const MAX_VIDEO_GAP_MS = 6_000;
const MAX_ATTEMPTS = 3;

export type TaskCard = {
  id: string;
  kind: Campaign["kind"];
  title: string;
  advertiser: string;
  description: string;
  url: string;
  posterUrl: string | null;
  durationSeconds: number;
  priceMicros: number;
  rewardMicros: number;
  dailyLimit: number;
  doneToday: number;
};

const hasBudget = sql`${campaigns.budgetMicros} - ${campaigns.spentMicros} >= ${campaigns.priceMicros}`;

const toCard = (c: Campaign, doneToday: number): TaskCard => ({
  id: c.id,
  kind: c.kind,
  title: c.title,
  advertiser: c.advertiser,
  description: c.description,
  url: c.url,
  posterUrl: c.posterUrl,
  durationSeconds: c.durationSeconds,
  priceMicros: c.priceMicros,
  rewardMicros: c.rewardMicros,
  dailyLimit: c.dailyLimit,
  doneToday: Math.min(doneToday, c.dailyLimit),
});

/** Tarefas abertas, da que paga mais por minuto para a que paga menos. */
export async function listTasks(mode: Mode, userId?: string): Promise<TaskCard[]> {
  const [open, done] = await Promise.all([
    db
      .select()
      .from(campaigns)
      .where(and(eq(campaigns.mode, mode), eq(campaigns.status, "active"), hasBudget))
      .orderBy(
        sql`${campaigns.rewardMicros}::float / ${campaigns.durationSeconds} desc`,
        campaigns.createdAt,
        campaigns.title,
      ),
    userId
      ? db
          .select({ campaignId: taskSessions.campaignId, total: count() })
          .from(taskSessions)
          .where(
            and(
              eq(taskSessions.userId, userId),
              eq(taskSessions.day, dayInBrazil()),
              eq(taskSessions.status, "completed"),
            ),
          )
          .groupBy(taskSessions.campaignId)
      : [],
  ]);

  const doneById = new Map(done.map((row) => [row.campaignId, row.total]));
  return open.map((c) => toCard(c, doneById.get(c.id) ?? 0));
}

/** Uma tarefa, mesmo já encerrada: quem acabou de fazê-la ainda precisa ver o recibo. */
export async function findTask(
  mode: Mode,
  campaignId: string,
  userId: string,
): Promise<{ task: TaskCard; closed: string | null } | null> {
  if (!z.uuid().safeParse(campaignId).success) return null;
  const [campaign] = await db
    .select()
    .from(campaigns)
    .where(and(eq(campaigns.id, campaignId), eq(campaigns.mode, mode)))
    .limit(1);
  if (!campaign) return null;

  const task = toCard(campaign, await countDoneToday(db, userId, campaignId, dayInBrazil()));
  const ended =
    campaign.status !== "active" || campaign.budgetMicros - campaign.spentMicros < campaign.priceMicros;
  const closed = ended
    ? "Essa tarefa já terminou."
    : isAvailable(task)
      ? null
      : "Você já fez essa tarefa hoje. Ela volta amanhã.";
  return { task, closed };
}

export const isAvailable = (task: TaskCard) => task.doneToday < task.dailyLimit;

async function countDoneToday(tx: Tx | typeof db, userId: string, campaignId: string, day: string) {
  const [row] = await tx
    .select({ total: count() })
    .from(taskSessions)
    .where(
      and(
        eq(taskSessions.userId, userId),
        eq(taskSessions.campaignId, campaignId),
        eq(taskSessions.day, day),
        eq(taskSessions.status, "completed"),
      ),
    );
  return row.total;
}

const lockUser = (tx: Tx, userId: string) =>
  tx.select({ id: users.id }).from(users).where(eq(users.id, userId)).for("update");

export async function startTask(
  userId: string,
  campaignId: string,
  options: { running: boolean; ip: string },
) {
  const { mode } = await getSettings();
  return db.transaction(async (tx) => {
    await lockUser(tx, userId);
    const [campaign] = await tx
      .select()
      .from(campaigns)
      .where(and(eq(campaigns.id, campaignId), eq(campaigns.mode, mode), eq(campaigns.status, "active"), hasBudget))
      .limit(1);
    if (!campaign) throw new HttpError(409, "Essa tarefa não está mais aberta. Escolha outra da lista.");

    const day = dayInBrazil();
    if ((await countDoneToday(tx, userId, campaignId, day)) >= campaign.dailyLimit) {
      throw new HttpError(409, "Você já fez essa tarefa hoje. Ela volta amanhã.");
    }

    // Uma tarefa por vez: abrir esta encerra qualquer outra que estivesse rodando.
    await tx
      .update(taskSessions)
      .set({ status: "abandoned", running: false })
      .where(and(eq(taskSessions.userId, userId), eq(taskSessions.status, "active")));

    const [session] = await tx
      .insert(taskSessions)
      .values({
        userId,
        campaignId,
        mode,
        day,
        running: options.running,
        lastBeatAt: new Date(),
        ip: options.ip,
      })
      .returning({ id: taskSessions.id });
    return { sessionId: session.id, durationMs: campaign.durationSeconds * 1000 };
  });
}

async function lockSession(tx: Tx, userId: string, sessionId: string) {
  const [row] = await tx
    .select({ session: taskSessions, campaign: campaigns })
    .from(taskSessions)
    .innerJoin(campaigns, eq(campaigns.id, taskSessions.campaignId))
    .where(and(eq(taskSessions.id, sessionId), eq(taskSessions.userId, userId)))
    .for("update", { of: taskSessions });
  if (!row) throw new HttpError(404, "Não encontramos essa tarefa.");
  if (row.session.status === "abandoned") {
    throw new HttpError(409, "Esta tarefa foi encerrada porque outra foi aberta na sua conta.", {
      ended: true,
    });
  }
  if (row.session.status === "rejected") {
    throw new HttpError(409, "Esta tarefa foi encerrada sem crédito.", { ended: true });
  }
  return row;
}

type LockedRow = Awaited<ReturnType<typeof lockSession>>;

/** Soma o tempo desde o último aviso, pelo relógio do servidor. */
function watchedUntil({ session, campaign }: LockedRow, now: Date): number {
  if (!session.running) return session.watchedMs;
  const gap = Math.max(0, now.getTime() - session.lastBeatAt.getTime());
  const counted = campaign.kind === "video" ? Math.min(gap, MAX_VIDEO_GAP_MS) : gap;
  return Math.min(session.watchedMs + counted, campaign.durationSeconds * 1000);
}

/** O aparelho avisa se o relógio está rodando ou parado. */
export async function beat(userId: string, sessionId: string, running: boolean) {
  return db.transaction(async (tx) => {
    const row = await lockSession(tx, userId, sessionId);
    const now = new Date();
    const watchedMs = watchedUntil(row, now);
    if (row.session.status === "active") {
      await tx
        .update(taskSessions)
        .set({ watchedMs, running, lastBeatAt: now })
        .where(eq(taskSessions.id, sessionId));
    }
    return { watchedMs };
  });
}

const TENS = ["", "", "vinte", "trinta", "quarenta", "cinquenta", "sessenta", "setenta", "oitenta", "noventa"];
const UNITS = ["", "um", "dois", "três", "quatro", "cinco", "seis", "sete", "oito", "nove"];

function makeChallenge(): Challenge {
  const pick = () => randomInt(2, 10) * 10 + randomInt(1, 10);
  const answer = pick();
  const options = new Set([answer]);
  const swapped = (answer % 10) * 10 + Math.floor(answer / 10);
  if (swapped > 20) options.add(swapped);
  while (options.size < 4) options.add(pick());

  const shuffled = [...options];
  for (let i = shuffled.length - 1; i > 0; i -= 1) {
    const j = randomInt(0, i + 1);
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return {
    prompt: `${TENS[Math.floor(answer / 10)]} e ${UNITS[answer % 10]}`,
    options: shuffled,
    answer,
  };
}

const publicChallenge = ({ prompt, options }: Challenge) => ({ prompt, options });

/** Libera a confirmação quando o tempo contado no servidor chega ao fim. */
export async function openChallenge(userId: string, sessionId: string) {
  return db.transaction(async (tx) => {
    const row = await lockSession(tx, userId, sessionId);
    if (row.session.status !== "active") throw new HttpError(409, "Esta tarefa já foi concluída.");

    const now = new Date();
    const watchedMs = watchedUntil(row, now);
    const missingMs = row.campaign.durationSeconds * 1000 - TOLERANCE_MS - watchedMs;
    if (missingMs > 0) {
      await tx
        .update(taskSessions)
        .set({ watchedMs, lastBeatAt: now })
        .where(eq(taskSessions.id, sessionId));
      return { watchedMs, challenge: null };
    }

    const challenge = row.session.challenge ?? makeChallenge();
    await tx
      .update(taskSessions)
      .set({ watchedMs, running: false, lastBeatAt: now, challenge })
      .where(eq(taskSessions.id, sessionId));
    return { watchedMs, challenge: publicChallenge(challenge) };
  });
}

type CompleteResult =
  | { ok: true; rewardMicros: number; availableMicros: number; completedAt: Date }
  | { ok: false; ended: true }
  | { ok: false; ended: false; challenge: ReturnType<typeof publicChallenge> };

/** Confere a resposta e credita. Chamar duas vezes não paga duas vezes. */
export async function completeTask(
  userId: string,
  sessionId: string,
  answer: number,
): Promise<CompleteResult> {
  return db.transaction(async (tx): Promise<CompleteResult> => {
    await lockUser(tx, userId);
    const { session, campaign } = await lockSession(tx, userId, sessionId);

    if (session.status === "completed") {
      const { available } = await getBalance(userId, session.mode, tx);
      return {
        ok: true,
        rewardMicros: campaign.rewardMicros,
        availableMicros: available,
        completedAt: session.completedAt ?? new Date(),
      };
    }
    if (!session.challenge) throw new HttpError(409, "O tempo da tarefa ainda não terminou.");

    if (answer !== session.challenge.answer) {
      const attempts = session.attempts + 1;
      if (attempts >= MAX_ATTEMPTS) {
        await tx
          .update(taskSessions)
          .set({ attempts, status: "rejected" })
          .where(eq(taskSessions.id, sessionId));
        return { ok: false, ended: true };
      }
      const challenge = makeChallenge();
      await tx
        .update(taskSessions)
        .set({ attempts, challenge })
        .where(eq(taskSessions.id, sessionId));
      return { ok: false, ended: false, challenge: publicChallenge(challenge) };
    }

    const [fresh] = await tx
      .select()
      .from(campaigns)
      .where(eq(campaigns.id, campaign.id))
      .for("update");
    const left = fresh.budgetMicros - fresh.spentMicros;
    if (fresh.status !== "active" || left < fresh.priceMicros) {
      throw new HttpError(409, "A verba dessa tarefa acabou enquanto você fazia. Ela não foi creditada.", {
        ended: true,
      });
    }
    if ((await countDoneToday(tx, userId, campaign.id, session.day)) >= fresh.dailyLimit) {
      throw new HttpError(409, "Você já fez essa tarefa hoje. Ela volta amanhã.", { ended: true });
    }

    const completedAt = new Date();
    await tx
      .update(taskSessions)
      .set({ status: "completed", completedAt, challenge: null })
      .where(eq(taskSessions.id, sessionId));
    await tx.insert(ledger).values({
      userId,
      mode: session.mode,
      kind: "task",
      amountMicros: fresh.rewardMicros,
      description: fresh.title,
      taskSessionId: sessionId,
    });
    await tx
      .update(campaigns)
      .set({
        spentMicros: fresh.spentMicros + fresh.priceMicros,
        status: left - fresh.priceMicros < fresh.priceMicros ? "ended" : fresh.status,
        updatedAt: completedAt,
      })
      .where(eq(campaigns.id, campaign.id));

    const { available } = await getBalance(userId, session.mode, tx);
    return { ok: true, rewardMicros: fresh.rewardMicros, availableMicros: available, completedAt };
  });
}
