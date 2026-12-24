import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { withdrawals } from "@/db/schema";
import type { AsaasTransfer } from "@/lib/asaas";
import { assertAsaasToken } from "@/lib/asaas-webhook";
import { route } from "@/lib/http";

const refuse = (refuseReason: string) => ({ status: "REFUSED", refuseReason });

/**
 * Autorização de saques do Asaas: antes de liberar cada Pix, ele pergunta aqui se o pedido é nosso.
 * Se a chave de API vazar, transferências feitas por fora do app são recusadas.
 */
export const POST = route(
  async (req) => {
    assertAsaasToken(req);
    const body = (await req.json().catch(() => null)) as {
      type?: string;
      transfer?: AsaasTransfer;
    } | null;
    const transfer = body?.transfer;
    if (body?.type !== "TRANSFER" || !transfer) return refuse("Este app só envia saques por Pix.");

    const reference = z.uuid().safeParse(transfer.externalReference);
    if (!reference.success) return refuse("Saque não encontrado neste app.");

    const [row] = await db
      .select()
      .from(withdrawals)
      .where(and(eq(withdrawals.id, reference.data), eq(withdrawals.status, "processing")))
      .limit(1);
    const matches =
      row &&
      row.netCents === Math.round(transfer.value * 100) &&
      (row.providerRef === null || row.providerRef === transfer.id);
    return matches ? { status: "APPROVED" } : refuse("Saque não encontrado neste app.");
  },
  { external: true },
);
