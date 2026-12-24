import { z } from "zod";
import { apiUser } from "@/lib/auth";
import { HttpError, rateLimit, readBody, route } from "@/lib/http";
import { parseUsd } from "@/lib/money";
import { requestWithdrawal } from "@/lib/wallet";

const schema = z.object({ valor: z.string().trim().min(1, "Digite quanto quer sacar.") });

export const POST = route(async (req) => {
  const user = await apiUser();
  const { valor } = await readBody(req, schema);
  await rateLimit(`saque:${user.id}`, 20, 3_600);

  const amountMicros = parseUsd(valor);
  if (!amountMicros) throw new HttpError(422, "Digite um valor em dólar, por exemplo 1,50.");
  const id = await requestWithdrawal(user.id, amountMicros);
  return { id };
});
