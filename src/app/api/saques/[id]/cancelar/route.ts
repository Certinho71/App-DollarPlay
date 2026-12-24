import { z } from "zod";
import { apiUser } from "@/lib/auth";
import { HttpError, route } from "@/lib/http";
import { cancelWithdrawal } from "@/lib/wallet";

export const POST = route<{ id: string }>(async (_req, { id }) => {
  const user = await apiUser();
  if (!z.uuid().safeParse(id).success) throw new HttpError(404, "Saque não encontrado.");
  await cancelWithdrawal(id, user.id);
  return { ok: true };
});
