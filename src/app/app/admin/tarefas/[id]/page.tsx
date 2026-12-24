import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import { campaigns } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { toInputUsd } from "@/lib/money";
import { getSettings } from "@/lib/settings";
import { CampaignForm } from "../campaign-form";

export default async function EditTaskPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const [row] = z.uuid().safeParse(id).success
    ? await db.select().from(campaigns).where(eq(campaigns.id, id)).limit(1)
    : [];
  if (!row) notFound();
  const { userSharePercent } = await getSettings();

  return (
    <>
      <h1 className="text-3xl sm:text-4xl">Editar tarefa</h1>
      <CampaignForm
        id={row.id}
        sharePercent={userSharePercent}
        initial={{
          tipo: row.kind,
          titulo: row.title,
          anunciante: row.advertiser,
          descricao: row.description,
          url: row.url,
          imagem: row.posterUrl ?? "",
          duracao: String(row.durationSeconds),
          preco: toInputUsd(row.priceMicros),
          recompensa: toInputUsd(row.rewardMicros),
          verba: toInputUsd(row.budgetMicros),
          limite: String(row.dailyLimit),
        }}
      />
    </>
  );
}
