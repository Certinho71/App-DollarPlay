import { randomInt } from "node:crypto";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { authSessions, ledger, users } from "@/db/schema";
import { apiAdmin, hashPassword } from "@/lib/auth";
import { HttpError, readBody, route } from "@/lib/http";
import { MICROS_STEP, parseUsd } from "@/lib/money";
import { getSettings } from "@/lib/settings";

const schema = z.discriminatedUnion("acao", [
  z.object({ acao: z.literal("bloquear") }),
  z.object({ acao: z.literal("desbloquear") }),
  z.object({ acao: z.literal("senha") }),
  z.object({
    acao: z.literal("ajustar"),
    valor: z.string().trim().min(1, "Digite o valor."),
    motivo: z.string().trim().min(5, "Explique o motivo. Ele aparece no extrato da pessoa.").max(120),
  }),
]);

/** Senha fácil de ditar: sem letras que se confundem com números. */
function temporaryPassword() {
  const alphabet = "abcdefghjkmnpqrstuvwxyz23456789";
  const block = () => Array.from({ length: 4 }, () => alphabet[randomInt(alphabet.length)]).join("");
  return `${block()}-${block()}-${block()}`;
}

export const POST = route<{ id: string }>(async (req, { id }) => {
  const admin = await apiAdmin();
  const [user] = z.uuid().safeParse(id).success
    ? await db.select().from(users).where(eq(users.id, id)).limit(1)
    : [];
  if (!user || user.status === "deleted") throw new HttpError(404, "Conta não encontrada.");
  const body = await readBody(req, schema);

  switch (body.acao) {
    case "bloquear": {
      if (user.id === admin.id) throw new HttpError(409, "Você não pode bloquear a sua própria conta.");
      await db.update(users).set({ status: "blocked" }).where(eq(users.id, id));
      await db.delete(authSessions).where(eq(authSessions.userId, id));
      return { ok: true };
    }
    case "desbloquear": {
      await db.update(users).set({ status: "active" }).where(eq(users.id, id));
      return { ok: true };
    }
    case "senha": {
      if (user.id === admin.id) throw new HttpError(409, "Troque a sua senha na página Conta.");
      const senha = temporaryPassword();
      await db.update(users).set({ passwordHash: await hashPassword(senha) }).where(eq(users.id, id));
      await db.delete(authSessions).where(eq(authSessions.userId, id));
      return { senha };
    }
    case "ajustar": {
      const negative = /^[-\u2212]/.test(body.valor);
      const micros = parseUsd(body.valor.replace(/^[-+\u2212]/, ""));
      if (!micros || micros % MICROS_STEP !== 0) {
        const message = "Digite um valor em dólar, por exemplo 0,50 ou -0,50.";
        throw new HttpError(422, message, { fields: { valor: message } });
      }
      const { mode } = await getSettings();
      await db.insert(ledger).values({
        userId: id,
        mode,
        kind: "adjustment",
        amountMicros: negative ? -micros : micros,
        description: body.motivo,
        createdBy: admin.id,
      });
      return { ok: true };
    }
  }
});
