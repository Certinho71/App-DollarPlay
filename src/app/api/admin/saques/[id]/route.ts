import { z } from "zod";
import { apiAdmin } from "@/lib/auth";
import { HttpError, readBody, route } from "@/lib/http";
import { markPaidManually, payWithdrawal, rejectWithdrawal, syncWithdrawal } from "@/lib/wallet";

const schema = z.discriminatedUnion("acao", [
  z.object({ acao: z.literal("pagar") }),
  z.object({ acao: z.literal("consultar") }),
  z.object({
    acao: z.literal("manual"),
    referencia: z.string().trim().min(6, "Cole o código da transação que aparece no comprovante.").max(120),
  }),
  z.object({
    acao: z.literal("recusar"),
    motivo: z.string().trim().min(5, "Explique o motivo. A pessoa vai ler isso.").max(300),
  }),
]);

export const POST = route<{ id: string }>(async (req, { id }) => {
  const admin = await apiAdmin();
  if (!z.uuid().safeParse(id).success) throw new HttpError(404, "Saque não encontrado.");
  const body = await readBody(req, schema);

  switch (body.acao) {
    case "pagar":
      await payWithdrawal(id, admin.id);
      break;
    case "consultar":
      await syncWithdrawal(id);
      break;
    case "manual":
      await markPaidManually(id, admin.id, body.referencia);
      break;
    case "recusar":
      await rejectWithdrawal(id, admin.id, body.motivo);
      break;
  }
  return { ok: true };
});
