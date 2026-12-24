import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { users } from "@/db/schema";
import { apiUser, endOtherSessions, hashPassword, verifyPassword } from "@/lib/auth";
import { HttpError, rateLimit, readBody, route } from "@/lib/http";

const schema = z.object({
  atual: z.string().min(1, "Digite sua senha atual."),
  nova: z.string().min(8, "Use pelo menos 8 caracteres.").max(200, "Essa senha é longa demais."),
});

export const POST = route(async (req) => {
  const user = await apiUser();
  const { atual, nova } = await readBody(req, schema);
  await rateLimit(`senha:${user.id}`, 8, 900);
  if (!(await verifyPassword(atual, user.passwordHash))) {
    const message = "Essa não é a sua senha atual.";
    throw new HttpError(422, message, { fields: { atual: message } });
  }
  await db
    .update(users)
    .set({ passwordHash: await hashPassword(nova) })
    .where(eq(users.id, user.id));
  await endOtherSessions(user.id);
  return { ok: true };
});
