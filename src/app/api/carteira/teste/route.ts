import { db } from "@/db";
import { ledger } from "@/db/schema";
import { apiUser } from "@/lib/auth";
import { HttpError, rateLimit, route } from "@/lib/http";
import { MICROS_PER_USD } from "@/lib/money";
import { getSettings } from "@/lib/settings";

/** Saldo fictício para experimentar o saque. Só existe no modo de teste. */
export const POST = route(async () => {
  const user = await apiUser();
  const { mode } = await getSettings();
  if (mode !== "test") throw new HttpError(403, "O modo de teste está desligado.");
  await rateLimit(`credito-teste:${user.id}`, 10, 86_400);
  await db.insert(ledger).values({
    userId: user.id,
    mode: "test",
    kind: "adjustment",
    amountMicros: 5 * MICROS_PER_USD,
    description: "Saldo fictício para testar o saque",
    createdBy: user.id,
  });
  return { ok: true };
});
