import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { campaigns } from "@/db/schema";
import { apiAdmin } from "@/lib/auth";
import { campaignSchema, toCampaignRow } from "@/lib/campaign-input";
import { HttpError, readBody, route } from "@/lib/http";
import { formatUsd } from "@/lib/money";

async function findCampaign(id: string) {
  const [row] = z.uuid().safeParse(id).success
    ? await db.select().from(campaigns).where(eq(campaigns.id, id)).limit(1)
    : [];
  if (!row) throw new HttpError(404, "Tarefa não encontrada.");
  return row;
}

export const PUT = route<{ id: string }>(async (req, { id }) => {
  await apiAdmin();
  const current = await findCampaign(id);
  const data = await readBody(req, campaignSchema);
  if (data.verba < current.spentMicros) {
    const message = `Essa tarefa já consumiu ${formatUsd(current.spentMicros)}. A verba não pode ser menor.`;
    throw new HttpError(422, message, { fields: { verba: message } });
  }
  await db
    .update(campaigns)
    .set({ ...toCampaignRow(data), updatedAt: new Date() })
    .where(eq(campaigns.id, id));
  return { ok: true };
});

const statusSchema = z.object({ status: z.enum(["active", "paused", "ended"]) });

export const PATCH = route<{ id: string }>(async (req, { id }) => {
  await apiAdmin();
  const current = await findCampaign(id);
  const { status } = await readBody(req, statusSchema);
  if (status === "active" && current.budgetMicros - current.spentMicros < current.priceMicros) {
    throw new HttpError(409, "A verba dessa tarefa acabou. Edite e aumente a verba para reabrir.");
  }
  await db.update(campaigns).set({ status, updatedAt: new Date() }).where(eq(campaigns.id, id));
  return { ok: true };
});
