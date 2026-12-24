import { count, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { users } from "@/db/schema";
import { hashPassword, startAuthSession } from "@/lib/auth";
import { clientIp, HttpError, rateLimit, readBody, route } from "@/lib/http";

const schema = z.object({
  nome: z.string().trim().min(3, "Escreva seu nome completo.").max(120, "Esse nome é longo demais."),
  email: z.string().trim().toLowerCase().pipe(z.email("Esse e-mail não parece completo.")),
  senha: z
    .string()
    .min(8, "Use pelo menos 8 caracteres na senha.")
    .max(200, "Essa senha é longa demais."),
  aceite: z.literal(true, "Marque a confirmação de idade e das regras para continuar."),
});

export const POST = route(async (req) => {
  const body = await readBody(req, schema);
  await rateLimit(`cadastro:${clientIp(req)}`, 10, 3_600);
  const passwordHash = await hashPassword(body.senha);

  const user = await db.transaction(async (tx) => {
    // A primeira conta criada administra o app. A trava evita dois "primeiros" ao mesmo tempo.
    await tx.execute(sql`select pg_advisory_xact_lock(7302027)`);
    const [{ total }] = await tx.select({ total: count() }).from(users);
    const [created] = await tx
      .insert(users)
      .values({
        name: body.nome,
        email: body.email,
        passwordHash,
        role: total === 0 ? "admin" : "user",
        acceptedTermsAt: new Date(),
      })
      .onConflictDoNothing({ target: users.email })
      .returning({ id: users.id });
    if (!created) {
      const message = "Já existe uma conta com esse e-mail. Entre com a sua senha.";
      throw new HttpError(409, message, { fields: { email: message } });
    }
    return created;
  });

  await startAuthSession(user.id, req);
  return { ok: true };
});
