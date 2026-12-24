import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { users } from "@/db/schema";
import { fakePasswordCheck, startAuthSession, verifyPassword } from "@/lib/auth";
import { clientIp, HttpError, rateLimit, readBody, route } from "@/lib/http";

const schema = z.object({
  email: z.string().trim().toLowerCase().min(1, "Digite seu e-mail."),
  senha: z.string().min(1, "Digite sua senha."),
});

export const POST = route(async (req) => {
  const { email, senha } = await readBody(req, schema);
  await rateLimit(`entrar:${clientIp(req)}:${email}`, 8, 900);

  const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  let valid = false;
  if (user && user.status !== "deleted") valid = await verifyPassword(senha, user.passwordHash);
  else await fakePasswordCheck();

  if (!user || !valid) throw new HttpError(401, "E-mail ou senha não conferem.");
  if (user.status === "blocked") {
    throw new HttpError(403, "Essa conta está bloqueada. Fale com a administração do app.");
  }

  await startAuthSession(user.id, req);
  return { ok: true };
});
