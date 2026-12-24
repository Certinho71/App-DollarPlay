import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { MODES, settings } from "@/db/schema";
import { apiAdmin } from "@/lib/auth";
import { readBody, route } from "@/lib/http";
import { MICROS_STEP, parseUsd } from "@/lib/money";
import { getSettings } from "@/lib/settings";

const usd = (min: number, message: string) =>
  z.string().transform((text, ctx) => {
    const micros = parseUsd(text);
    if (micros === null || micros < min || micros % MICROS_STEP !== 0) {
      ctx.addIssue({ code: "custom", message });
      return z.NEVER;
    }
    return micros;
  });

const rulesSchema = z.object({
  saqueMinimo: usd(10_000, "O saque mínimo precisa ser de pelo menos US$ 0,01."),
  taxa: z.string().transform((text, ctx) => {
    const micros = parseUsd(text);
    if (micros === null || micros % 10_000 !== 0) {
      ctx.addIssue({ code: "custom", message: "Digite a taxa em reais, por exemplo 0,00." });
      return z.NEVER;
    }
    return micros / 10_000;
  }),
  repasse: z.coerce
    .number("Informe a porcentagem.")
    .int("Use um número inteiro.")
    .min(1, "O mínimo é 1%.")
    .max(100, "O máximo é 100%."),
  carencia: z.coerce
    .number("Informe os dias.")
    .int("Use dias inteiros.")
    .min(0, "O mínimo é 0.")
    .max(90, "O máximo é 90 dias."),
  automatico: usd(0, "Digite um valor em dólar, ou 0,00 para revisar todos."),
  cotacaoManual: z
    .string()
    .trim()
    .transform((text, ctx) => {
      if (!text) return null;
      const micros = parseUsd(text);
      if (micros === null || micros < 1_000_000 || micros > 100_000_000) {
        ctx.addIssue({ code: "custom", message: "Digite quantos reais vale um dólar, por exemplo 5,6629." });
        return z.NEVER;
      }
      return (micros / 1_000_000).toFixed(4);
    }),
  suporte: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.union([z.literal(""), z.email("Esse e-mail não parece completo.")])),
});

export const PUT = route(async (req) => {
  await apiAdmin();
  await getSettings();
  const data = await readBody(req, rulesSchema);
  await db
    .update(settings)
    .set({
      minWithdrawalMicros: data.saqueMinimo,
      withdrawalFeeCents: data.taxa,
      userSharePercent: data.repasse,
      networkHoldDays: data.carencia,
      autoApproveMicros: data.automatico,
      manualRate: data.cotacaoManual,
      supportEmail: data.suporte || null,
      updatedAt: new Date(),
    })
    .where(eq(settings.id, 1));
  return { ok: true };
});

export const PATCH = route(async (req) => {
  await apiAdmin();
  await getSettings();
  const { modo } = await readBody(req, z.object({ modo: z.enum(MODES) }));
  await db.update(settings).set({ mode: modo, updatedAt: new Date() }).where(eq(settings.id, 1));
  return { ok: true };
});
