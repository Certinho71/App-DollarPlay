import { and, count, eq, inArray, ne } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { authSessions, PIX_KEY_TYPES, users, withdrawals } from "@/db/schema";
import { apiUser, endAuthSession, verifyPassword } from "@/lib/auth";
import { normalizeCpf, normalizePixKey } from "@/lib/br";
import { HttpError, rateLimit, readBody, route } from "@/lib/http";
import { OPEN_STATUSES } from "@/lib/wallet";

const fieldError = (field: string, message: string, status = 422) =>
  new HttpError(status, message, { fields: { [field]: message } });

const profileSchema = z.object({
  nome: z.string().trim().min(3, "Escreva seu nome completo.").max(120, "Esse nome é longo demais."),
  cpf: z.string(),
  tipoChave: z.enum(PIX_KEY_TYPES, "Escolha o tipo da chave Pix."),
  chave: z.string().trim().min(1, "Digite sua chave Pix."),
  senha: z.string().optional(),
});

export const PATCH = route(async (req) => {
  const user = await apiUser();
  const body = await readBody(req, profileSchema);

  const cpf = normalizeCpf(body.cpf);
  if (!cpf) throw fieldError("cpf", "Esse CPF não é válido. Confira os números.");
  if (user.cpf && user.cpf !== cpf) {
    const [{ total }] = await db
      .select({ total: count() })
      .from(withdrawals)
      .where(eq(withdrawals.userId, user.id));
    if (total > 0) throw fieldError("cpf", "O CPF não pode mudar depois do primeiro saque.");
  }

  const pix = normalizePixKey(body.tipoChave, body.chave, cpf);
  if (!pix.ok) throw fieldError("chave", pix.error);

  const pixChanged = user.pixKey !== null && user.pixKey !== pix.key;
  if (pixChanged) {
    if (!body.senha) {
      throw new HttpError(422, "Confirme sua senha para trocar a chave Pix.", {
        needsPassword: true,
        fields: { senha: "Confirme sua senha para trocar a chave Pix." },
      });
    }
    await rateLimit(`senha:${user.id}`, 8, 900);
    if (!(await verifyPassword(body.senha, user.passwordHash))) {
      throw new HttpError(422, "Essa não é a sua senha atual.", {
        needsPassword: true,
        fields: { senha: "Essa não é a sua senha atual." },
      });
    }
  }

  const [sameCpf] = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.cpf, cpf), ne(users.id, user.id)))
    .limit(1);
  if (sameCpf) throw fieldError("cpf", "Esse CPF já está em outra conta. É uma conta por pessoa.", 409);
  const [sameKey] = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.pixKey, pix.key), ne(users.id, user.id)))
    .limit(1);
  if (sameKey) throw fieldError("chave", "Essa chave Pix já está em outra conta.", 409);

  await db
    .update(users)
    .set({ name: body.nome, cpf, pixKeyType: body.tipoChave, pixKey: pix.key })
    .where(eq(users.id, user.id));
  return { ok: true };
});

const deleteSchema = z.object({ senha: z.string().min(1, "Digite sua senha para confirmar.") });

export const DELETE = route(async (req) => {
  const user = await apiUser();
  const { senha } = await readBody(req, deleteSchema);
  await rateLimit(`senha:${user.id}`, 8, 900);
  if (!(await verifyPassword(senha, user.passwordHash))) {
    throw fieldError("senha", "Essa não é a sua senha atual.");
  }
  if (user.role === "admin") {
    throw new HttpError(409, "A conta que administra o app não pode ser excluída por aqui.");
  }

  const [open] = await db
    .select({ id: withdrawals.id })
    .from(withdrawals)
    .where(and(eq(withdrawals.userId, user.id), inArray(withdrawals.status, [...OPEN_STATUSES])))
    .limit(1);
  if (open) throw new HttpError(409, "Você tem um saque em andamento. Espere ele terminar para excluir a conta.");

  // Os dados pessoais saem da conta. Os registros de pagamento ficam, sem ligação com o cadastro.
  await endAuthSession(req);
  await db.transaction(async (tx) => {
    await tx.delete(authSessions).where(eq(authSessions.userId, user.id));
    await tx
      .update(users)
      .set({
        name: "Conta excluída",
        email: `excluida-${user.id}`,
        passwordHash: "",
        cpf: null,
        pixKey: null,
        pixKeyType: null,
        status: "deleted",
      })
      .where(eq(users.id, user.id));
  });
  return { ok: true };
});
