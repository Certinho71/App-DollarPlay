import "server-only";
import { and, count, desc, eq, ilike, inArray, ne, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { campaigns, ledger, networkEvents, taskSessions, users, withdrawals, type Mode } from "@/db/schema";
import { dayInBrazil } from "./time";
import { OPEN_STATUSES } from "./wallet";

export async function getOverview(mode: Mode) {
  const [[people], [today], [entries], [ads], [networks], [queue], [paid]] = await Promise.all([
    db.select({ total: count() }).from(users).where(ne(users.status, "deleted")),
    db
      .select({ total: count() })
      .from(taskSessions)
      .where(
        and(eq(taskSessions.mode, mode), eq(taskSessions.status, "completed"), eq(taskSessions.day, dayInBrazil())),
      ),
    db
      .select({
        credited: sql<string>`coalesce(sum(${ledger.amountMicros}) filter (where ${ledger.kind} in ('task', 'network', 'chargeback')), 0)`,
        owed: sql<string>`coalesce(sum(${ledger.amountMicros}), 0)`,
      })
      .from(ledger)
      .where(eq(ledger.mode, mode)),
    db
      .select({ total: sql<string>`coalesce(sum(${campaigns.spentMicros}), 0)` })
      .from(campaigns)
      .where(eq(campaigns.mode, mode)),
    db
      .select({
        total: sql<string>`coalesce(sum(case when ${networkEvents.kind} = 'credit' then ${networkEvents.payoutMicros} else -${networkEvents.payoutMicros} end), 0)`,
      })
      .from(networkEvents)
      .where(and(eq(networkEvents.mode, mode), eq(networkEvents.isTest, false))),
    db
      .select({ total: count(), cents: sql<string>`coalesce(sum(${withdrawals.netCents}), 0)` })
      .from(withdrawals)
      .where(and(eq(withdrawals.mode, mode), inArray(withdrawals.status, [...OPEN_STATUSES]))),
    db
      .select({ total: count(), cents: sql<string>`coalesce(sum(${withdrawals.netCents}), 0)` })
      .from(withdrawals)
      .where(and(eq(withdrawals.mode, mode), eq(withdrawals.status, "paid"))),
  ]);

  const revenue = Number(ads.total) + Number(networks.total);
  return {
    people: people.total,
    tasksToday: today.total,
    adsMicros: Number(ads.total),
    networksMicros: Number(networks.total),
    creditedMicros: Number(entries.credited),
    marginMicros: revenue - Number(entries.credited),
    owedMicros: Number(entries.owed),
    queueCount: queue.total,
    queueCents: Number(queue.cents),
    paidCount: paid.total,
    paidCents: Number(paid.cents),
  };
}

type Signals = { tasksDone: number; sameIpAccounts: number };

/** Sinais para revisar um saque: quanto a conta produziu e se divide a rede com outras. */
async function getSignals(userIds: string[]): Promise<Map<string, Signals>> {
  if (userIds.length === 0) return new Map();
  const ids = sql.join(
    userIds.map((id) => sql`${id}::uuid`),
    sql`, `,
  );
  const result = await db.execute<{ user_id: string; done: string; same_ip: string }>(sql`
    select s.user_id,
      count(*) filter (where s.status = 'completed') as done,
      (select count(distinct o.user_id) from task_sessions o
        where o.user_id <> s.user_id
          and o.ip in (select x.ip from task_sessions x where x.user_id = s.user_id)) as same_ip
    from task_sessions s
    where s.user_id in (${ids})
    group by s.user_id
  `);
  return new Map(
    result.rows.map((row) => [
      row.user_id,
      { tasksDone: Number(row.done), sameIpAccounts: Number(row.same_ip) },
    ]),
  );
}

export async function listAdminWithdrawals(mode: Mode) {
  const rows = await db
    .select({ withdrawal: withdrawals, email: users.email, since: users.createdAt })
    .from(withdrawals)
    .innerJoin(users, eq(users.id, withdrawals.userId))
    .where(eq(withdrawals.mode, mode))
    .orderBy(desc(withdrawals.requestedAt))
    .limit(120);

  const isOpen = (status: string) => (OPEN_STATUSES as readonly string[]).includes(status);
  const open = rows.filter((row) => isOpen(row.withdrawal.status)).reverse();
  const signals = await getSignals([...new Set(open.map((row) => row.withdrawal.userId))]);
  return {
    open: open.map((row) => ({
      ...row,
      signals: signals.get(row.withdrawal.userId) ?? { tasksDone: 0, sameIpAccounts: 0 },
    })),
    closed: rows.filter((row) => !isOpen(row.withdrawal.status)),
  };
}

export async function listAdminCampaigns(mode: Mode) {
  return db
    .select()
    .from(campaigns)
    .where(eq(campaigns.mode, mode))
    .orderBy(
      sql`case ${campaigns.status} when 'active' then 0 when 'paused' then 1 else 2 end`,
      desc(campaigns.createdAt),
      campaigns.title,
    );
}

export async function listAdminUsers(mode: Mode, search: string) {
  const term = `%${search.replace(/[%_\\]/g, "\\$&")}%`;
  const digits = search.replace(/\D/g, "");
  return db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      cpf: users.cpf,
      role: users.role,
      status: users.status,
      createdAt: users.createdAt,
      // Nomes de tabela escritos por extenso: numa consulta de uma tabela só, o Drizzle os omite
      // e "id" passaria a ser o da subconsulta.
      balance: sql<string>`(select coalesce(sum(l.amount_micros), 0) from ledger l where l.user_id = "users"."id" and l.mode = ${mode})`,
      tasksDone: sql<string>`(select count(*) from task_sessions s where s.user_id = "users"."id" and s.mode = ${mode} and s.status = 'completed')`,
    })
    .from(users)
    .where(
      and(
        ne(users.status, "deleted"),
        search
          ? or(
              ilike(users.name, term),
              ilike(users.email, term),
              digits.length >= 3 ? ilike(users.cpf, `%${digits}%`) : undefined,
            )
          : undefined,
      ),
    )
    .orderBy(desc(users.createdAt))
    .limit(100);
}

export async function countLiveSources() {
  const [row] = await db
    .select({ total: count() })
    .from(campaigns)
    .where(and(eq(campaigns.mode, "live"), eq(campaigns.status, "active")));
  return row.total;
}
