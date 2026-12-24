import "server-only";
import { and, desc, eq, inArray, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { ledger, users, withdrawals, type Mode, type Withdrawal } from "@/db/schema";
import { canPayWithAsaas, fetchTransfer, sendPix, type AsaasTransfer } from "./asaas";
import { getQuote } from "./fx";
import { HttpError } from "./http";
import { formatUsd, MICROS_STEP, usdToBrlCents } from "./money";
import { getSettings } from "./settings";

export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Executor = typeof db | Tx;

export type Balance = { available: number; held: number };

/**
 * Saldo é a soma do extrato. "held" são créditos de parceiros ainda em carência.
 * Usa clock_timestamp() porque now() fica parado no início da transação e deixaria
 * de fora um crédito lançado dentro dela.
 */
export async function getBalance(userId: string, mode: Mode, executor: Executor = db): Promise<Balance> {
  const [row] = await executor
    .select({
      available: sql<string>`coalesce(sum(${ledger.amountMicros}) filter (where ${ledger.availableAt} <= clock_timestamp()), 0)`,
      held: sql<string>`coalesce(sum(${ledger.amountMicros}) filter (where ${ledger.availableAt} > clock_timestamp()), 0)`,
    })
    .from(ledger)
    .where(and(eq(ledger.userId, userId), eq(ledger.mode, mode)));
  return { available: Number(row.available), held: Number(row.held) };
}

export async function listLedger(userId: string, mode: Mode, limit = 60) {
  return db
    .select()
    .from(ledger)
    .where(and(eq(ledger.userId, userId), eq(ledger.mode, mode)))
    .orderBy(desc(ledger.createdAt), desc(ledger.id))
    .limit(limit);
}

export async function listWithdrawals(userId: string, mode: Mode, limit = 20) {
  return db
    .select()
    .from(withdrawals)
    .where(and(eq(withdrawals.userId, userId), eq(withdrawals.mode, mode)))
    .orderBy(desc(withdrawals.requestedAt))
    .limit(limit);
}

export const OPEN_STATUSES = ["requested", "processing"] as const;

export async function requestWithdrawal(userId: string, amountMicros: number): Promise<string> {
  const [settings, quote] = await Promise.all([getSettings(), getQuote()]);
  if (!quote) {
    throw new HttpError(503, "A cotação do dólar está fora do ar. Tente sacar de novo em alguns minutos.");
  }
  if (amountMicros % MICROS_STEP !== 0) throw new HttpError(422, "Use no máximo quatro casas decimais.");

  const id = await db.transaction(async (tx) => {
    // A trava na conta impede que dois pedidos simultâneos gastem o mesmo saldo.
    const [user] = await tx.select().from(users).where(eq(users.id, userId)).for("update");
    if (!user.cpf || !user.pixKey || !user.pixKeyType) {
      throw new HttpError(409, "Cadastre seu CPF e sua chave Pix antes de sacar.", { needsProfile: true });
    }

    const [open] = await tx
      .select({ id: withdrawals.id })
      .from(withdrawals)
      .where(
        and(
          eq(withdrawals.userId, userId),
          eq(withdrawals.mode, settings.mode),
          inArray(withdrawals.status, [...OPEN_STATUSES]),
        ),
      )
      .limit(1);
    if (open) throw new HttpError(409, "Você já tem um saque em andamento. Espere ele terminar para pedir outro.");

    if (amountMicros < settings.minWithdrawalMicros) {
      throw new HttpError(422, `O saque mínimo é ${formatUsd(settings.minWithdrawalMicros, 2)}.`);
    }
    const { available } = await getBalance(userId, settings.mode, tx);
    if (amountMicros > available) {
      throw new HttpError(422, `Seu saldo disponível é ${formatUsd(available)}.`);
    }

    const grossCents = usdToBrlCents(amountMicros, quote.rate);
    const netCents = grossCents - settings.withdrawalFeeCents;
    if (netCents <= 0) throw new HttpError(422, "Esse valor não cobre a taxa do saque.");

    const [created] = await tx
      .insert(withdrawals)
      .values({
        userId,
        mode: settings.mode,
        amountMicros,
        rate: quote.rate.toFixed(4),
        rateSource: quote.source,
        rateQuotedAt: quote.quotedAt,
        grossCents,
        feeCents: settings.withdrawalFeeCents,
        netCents,
        holderName: user.name,
        holderCpf: user.cpf,
        pixKeyType: user.pixKeyType,
        pixKey: user.pixKey,
      })
      .returning({ id: withdrawals.id });
    await tx.insert(ledger).values({
      userId,
      mode: settings.mode,
      kind: "withdrawal",
      amountMicros: -amountMicros,
      description: "Saque por Pix",
      withdrawalId: created.id,
    });
    return created.id;
  });

  if (settings.autoApproveMicros > 0 && amountMicros <= settings.autoApproveMicros) {
    try {
      await payWithdrawal(id, null);
    } catch (error) {
      // Continua na fila para revisão manual.
      console.error("[saque automático]", id, error);
    }
  }
  return id;
}

/** Devolve o valor ao saldo e encerra o saque com o motivo informado. */
async function refund(
  tx: Tx,
  withdrawal: Withdrawal,
  outcome: { status: "failed" | "rejected" | "canceled"; note: string; reviewedBy?: string },
) {
  const now = new Date();
  await tx
    .update(withdrawals)
    .set({
      status: outcome.status,
      note: outcome.note,
      settledAt: now,
      ...(outcome.reviewedBy ? { reviewedBy: outcome.reviewedBy, reviewedAt: now } : {}),
    })
    .where(eq(withdrawals.id, withdrawal.id));
  await tx
    .insert(ledger)
    .values({
      userId: withdrawal.userId,
      mode: withdrawal.mode,
      kind: "refund",
      amountMicros: withdrawal.amountMicros,
      description: "Saque devolvido ao saldo",
      withdrawalId: withdrawal.id,
    })
    .onConflictDoNothing();
}

async function lockWithdrawal(tx: Tx, id: string) {
  const [row] = await tx.select().from(withdrawals).where(eq(withdrawals.id, id)).for("update");
  if (!row) throw new HttpError(404, "Saque não encontrado.");
  return row;
}

export async function cancelWithdrawal(id: string, userId: string) {
  await db.transaction(async (tx) => {
    const row = await lockWithdrawal(tx, id);
    if (row.userId !== userId) throw new HttpError(404, "Saque não encontrado.");
    if (row.status !== "requested") {
      throw new HttpError(409, "Esse saque já saiu para pagamento e não pode mais ser cancelado.");
    }
    await refund(tx, row, { status: "canceled", note: "Cancelado antes do envio." });
  });
}

export async function rejectWithdrawal(id: string, adminId: string, reason: string) {
  await db.transaction(async (tx) => {
    const row = await lockWithdrawal(tx, id);
    if (row.status !== "requested" && row.status !== "processing") {
      throw new HttpError(409, "Esse saque já foi encerrado.");
    }
    await refund(tx, row, {
      status: row.status === "requested" ? "rejected" : "failed",
      note: reason,
      reviewedBy: adminId,
    });
  });
}

/** Aprova e envia. Reserva o saque antes de chamar o Asaas para nunca pagar em dobro. */
export async function payWithdrawal(id: string, adminId: string | null) {
  const [current] = await db.select().from(withdrawals).where(eq(withdrawals.id, id)).limit(1);
  if (!current) throw new HttpError(404, "Saque não encontrado.");
  const simulated = current.mode === "test" && !canPayWithAsaas("test");
  if (!simulated && !canPayWithAsaas(current.mode)) {
    throw new HttpError(409, "O Asaas não está conectado. Pague pelo seu banco e registre o pagamento manual.");
  }

  const now = new Date();
  const [reserved] = await db
    .update(withdrawals)
    .set({
      status: simulated ? "paid" : "processing",
      provider: simulated ? "simulado" : "asaas",
      reviewedBy: adminId,
      reviewedAt: now,
      settledAt: simulated ? now : null,
      note: simulated ? "Pagamento simulado: no modo de teste nenhum Pix é enviado." : null,
    })
    .where(and(eq(withdrawals.id, id), eq(withdrawals.status, "requested")))
    .returning();
  if (!reserved) throw new HttpError(409, "Esse saque já foi tratado.");
  if (simulated) return;

  const result = await sendPix(reserved.mode, {
    withdrawalId: reserved.id,
    netCents: reserved.netCents,
    keyType: reserved.pixKeyType,
    key: reserved.pixKey,
  });

  if (result.ok) {
    await applyTransfer(result.data, reserved.id);
    return;
  }
  if (result.reason === "rejected") {
    await db
      .update(withdrawals)
      .set({ status: "requested", provider: null, note: `O Asaas recusou: ${result.message}` })
      .where(and(eq(withdrawals.id, id), eq(withdrawals.status, "processing")));
    throw new HttpError(502, `O Asaas recusou o envio: ${result.message}`);
  }
  await db
    .update(withdrawals)
    .set({ note: `${result.message} Confira no painel do Asaas antes de fazer qualquer outra coisa.` })
    .where(eq(withdrawals.id, id));
  throw new HttpError(
    502,
    `${result.message} O Pix pode ter saído: confira no painel do Asaas antes de tentar de novo.`,
  );
}

/** Atualiza o saque com o que o Asaas informou, por webhook ou consulta. */
export async function applyTransfer(transfer: AsaasTransfer, withdrawalId?: string) {
  await db.transaction(async (tx) => {
    const reference = withdrawalId ?? transfer.externalReference ?? null;
    const isUuid = reference !== null && /^[0-9a-f-]{36}$/i.test(reference);
    const [row] = await tx
      .select()
      .from(withdrawals)
      .where(
        isUuid
          ? or(eq(withdrawals.id, reference), eq(withdrawals.providerRef, transfer.id))
          : eq(withdrawals.providerRef, transfer.id),
      )
      .for("update");
    if (!row || row.status !== "processing") return;

    const details = {
      providerRef: transfer.id,
      endToEndId: transfer.endToEndIdentifier ?? row.endToEndId,
      receiptUrl: transfer.transactionReceiptUrl ?? row.receiptUrl,
    };
    if (transfer.status === "DONE") {
      await tx
        .update(withdrawals)
        .set({ ...details, status: "paid", settledAt: new Date(), note: null })
        .where(eq(withdrawals.id, row.id));
      return;
    }
    await tx.update(withdrawals).set(details).where(eq(withdrawals.id, row.id));
    if (transfer.status === "FAILED" || transfer.status === "CANCELLED") {
      await refund(tx, row, {
        status: "failed",
        note: transfer.failReason ?? "O banco recusou o Pix. Confira sua chave e peça de novo.",
      });
    }
  });
}

export async function syncWithdrawal(id: string) {
  const [row] = await db.select().from(withdrawals).where(eq(withdrawals.id, id)).limit(1);
  if (!row) throw new HttpError(404, "Saque não encontrado.");
  if (!row.providerRef) {
    throw new HttpError(409, "Esse envio ficou sem confirmação do Asaas. Procure por ele no painel do Asaas.");
  }
  const result = await fetchTransfer(row.mode, row.providerRef);
  if (!result.ok) throw new HttpError(502, result.message);
  await applyTransfer(result.data, row.id);
}

/** Registra um Pix feito fora do app, com o código da transação do banco. */
export async function markPaidManually(id: string, adminId: string, endToEndId: string) {
  const now = new Date();
  const [row] = await db
    .update(withdrawals)
    .set({
      status: "paid",
      provider: "manual",
      endToEndId,
      reviewedBy: adminId,
      reviewedAt: now,
      settledAt: now,
      note: null,
    })
    .where(and(eq(withdrawals.id, id), inArray(withdrawals.status, [...OPEN_STATUSES])))
    .returning({ id: withdrawals.id });
  if (!row) throw new HttpError(409, "Esse saque já foi encerrado.");
}
