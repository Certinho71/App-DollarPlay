import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

/**
 * Valores em dólar são inteiros em milionésimos (1 US$ = 1.000.000).
 * Valores em real são inteiros em centavos.
 *
 * "mode" separa dinheiro fictício ("test") de dinheiro real ("live").
 * Saldo de teste nunca entra na conta do modo real.
 */
const moment = (name: string) => timestamp(name, { withTimezone: true, mode: "date" });
const micros = (name: string) => bigint(name, { mode: "number" });

export const MODES = ["test", "live"] as const;
export type Mode = (typeof MODES)[number];

export const PIX_KEY_TYPES = ["cpf", "celular", "email", "aleatoria"] as const;
export type PixKeyType = (typeof PIX_KEY_TYPES)[number];

export type Challenge = { prompt: string; options: number[]; answer: number };

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  role: text("role", { enum: ["user", "admin"] }).notNull().default("user"),
  status: text("status", { enum: ["active", "blocked", "deleted"] }).notNull().default("active"),
  cpf: text("cpf").unique(),
  pixKeyType: text("pix_key_type", { enum: PIX_KEY_TYPES }),
  pixKey: text("pix_key").unique(),
  acceptedTermsAt: moment("accepted_terms_at").notNull(),
  createdAt: moment("created_at").notNull().defaultNow(),
});

export const authSessions = pgTable(
  "auth_sessions",
  {
    tokenHash: text("token_hash").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    ip: text("ip"),
    expiresAt: moment("expires_at").notNull(),
    createdAt: moment("created_at").notNull().defaultNow(),
  },
  (t) => [index("auth_sessions_user_idx").on(t.userId)],
);

export const campaigns = pgTable(
  "campaigns",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    seedKey: text("seed_key").unique(),
    mode: text("mode", { enum: MODES }).notNull(),
    kind: text("kind", { enum: ["video", "site"] }).notNull(),
    title: text("title").notNull(),
    advertiser: text("advertiser").notNull(),
    description: text("description").notNull().default(""),
    url: text("url").notNull(),
    posterUrl: text("poster_url"),
    durationSeconds: integer("duration_seconds").notNull(),
    /** Quanto o anunciante paga por visualização completa. */
    priceMicros: micros("price_micros").notNull(),
    /** Quanto a pessoa recebe por visualização completa. */
    rewardMicros: micros("reward_micros").notNull(),
    budgetMicros: micros("budget_micros").notNull(),
    spentMicros: micros("spent_micros").notNull().default(0),
    dailyLimit: integer("daily_limit").notNull().default(1),
    status: text("status", { enum: ["active", "paused", "ended"] }).notNull().default("active"),
    createdAt: moment("created_at").notNull().defaultNow(),
    updatedAt: moment("updated_at").notNull().defaultNow(),
  },
  (t) => [index("campaigns_mode_status_idx").on(t.mode, t.status)],
);

export const taskSessions = pgTable(
  "task_sessions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    campaignId: uuid("campaign_id")
      .notNull()
      .references(() => campaigns.id),
    mode: text("mode", { enum: MODES }).notNull(),
    status: text("status", { enum: ["active", "completed", "abandoned", "rejected"] })
      .notNull()
      .default("active"),
    /** Dia no fuso de Brasília: é ele que zera o limite diário. */
    day: date("day", { mode: "string" }).notNull(),
    watchedMs: integer("watched_ms").notNull().default(0),
    running: boolean("running").notNull().default(false),
    lastBeatAt: moment("last_beat_at").notNull().defaultNow(),
    challenge: jsonb("challenge").$type<Challenge>(),
    attempts: integer("attempts").notNull().default(0),
    ip: text("ip"),
    startedAt: moment("started_at").notNull().defaultNow(),
    completedAt: moment("completed_at"),
  },
  (t) => [
    index("task_sessions_user_day_idx").on(t.userId, t.day),
    index("task_sessions_campaign_idx").on(t.campaignId),
  ],
);

export const withdrawals = pgTable(
  "withdrawals",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    mode: text("mode", { enum: MODES }).notNull(),
    status: text("status", {
      enum: ["requested", "processing", "paid", "failed", "rejected", "canceled"],
    })
      .notNull()
      .default("requested"),
    amountMicros: micros("amount_micros").notNull(),
    rate: numeric("rate", { precision: 12, scale: 4 }).notNull(),
    rateSource: text("rate_source", { enum: ["ptax", "manual"] }).notNull(),
    rateQuotedAt: moment("rate_quoted_at").notNull(),
    grossCents: integer("gross_cents").notNull(),
    feeCents: integer("fee_cents").notNull(),
    netCents: integer("net_cents").notNull(),
    holderName: text("holder_name").notNull(),
    holderCpf: text("holder_cpf").notNull(),
    pixKeyType: text("pix_key_type", { enum: PIX_KEY_TYPES }).notNull(),
    pixKey: text("pix_key").notNull(),
    provider: text("provider", { enum: ["asaas", "manual", "simulado"] }),
    providerRef: text("provider_ref"),
    endToEndId: text("end_to_end_id"),
    receiptUrl: text("receipt_url"),
    note: text("note"),
    reviewedBy: uuid("reviewed_by").references(() => users.id),
    requestedAt: moment("requested_at").notNull().defaultNow(),
    reviewedAt: moment("reviewed_at"),
    settledAt: moment("settled_at"),
  },
  (t) => [
    index("withdrawals_user_idx").on(t.userId, t.requestedAt),
    index("withdrawals_status_idx").on(t.mode, t.status),
  ],
);

export const networkEvents = pgTable(
  "network_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    network: text("network").notNull(),
    externalId: text("external_id").notNull(),
    kind: text("kind", { enum: ["credit", "chargeback"] }).notNull(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    mode: text("mode", { enum: MODES }).notNull(),
    isTest: boolean("is_test").notNull().default(false),
    offerName: text("offer_name"),
    payoutMicros: micros("payout_micros").notNull(),
    rewardMicros: micros("reward_micros").notNull(),
    raw: jsonb("raw").$type<Record<string, string>>().notNull(),
    createdAt: moment("created_at").notNull().defaultNow(),
  },
  (t) => [uniqueIndex("network_events_unique_idx").on(t.network, t.externalId, t.kind)],
);

/** Extrato: só recebe linhas novas. O saldo é sempre a soma dele. */
export const ledger = pgTable(
  "ledger",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    mode: text("mode", { enum: MODES }).notNull(),
    kind: text("kind", {
      enum: ["task", "network", "chargeback", "withdrawal", "refund", "adjustment"],
    }).notNull(),
    amountMicros: micros("amount_micros").notNull(),
    description: text("description").notNull(),
    taskSessionId: uuid("task_session_id")
      .unique()
      .references(() => taskSessions.id),
    networkEventId: uuid("network_event_id")
      .unique()
      .references(() => networkEvents.id),
    withdrawalId: uuid("withdrawal_id").references(() => withdrawals.id),
    createdBy: uuid("created_by").references(() => users.id),
    availableAt: moment("available_at").notNull().defaultNow(),
    createdAt: moment("created_at").notNull().defaultNow(),
  },
  (t) => [
    index("ledger_user_idx").on(t.userId, t.mode, t.createdAt),
    // Um saque só pode ser debitado uma vez e devolvido uma vez.
    uniqueIndex("ledger_withdrawal_kind_idx")
      .on(t.withdrawalId, t.kind)
      .where(sql`${t.withdrawalId} is not null`),
  ],
);

export const settings = pgTable("settings", {
  id: integer("id").primaryKey().default(1),
  mode: text("mode", { enum: MODES }).notNull().default("test"),
  minWithdrawalMicros: micros("min_withdrawal_micros").notNull().default(1_000_000),
  withdrawalFeeCents: integer("withdrawal_fee_cents").notNull().default(0),
  userSharePercent: integer("user_share_percent").notNull().default(60),
  networkHoldDays: integer("network_hold_days").notNull().default(7),
  autoApproveMicros: micros("auto_approve_micros").notNull().default(0),
  manualRate: numeric("manual_rate", { precision: 12, scale: 4 }),
  supportEmail: text("support_email"),
  seededAt: moment("seeded_at"),
  updatedAt: moment("updated_at").notNull().defaultNow(),
});

export const fxRates = pgTable("fx_rates", {
  quotedAt: moment("quoted_at").primaryKey(),
  rate: numeric("rate", { precision: 12, scale: 4 }).notNull(),
  fetchedAt: moment("fetched_at").notNull().defaultNow(),
});

export const rateLimits = pgTable("rate_limits", {
  key: text("key").primaryKey(),
  count: integer("count").notNull(),
  resetAt: moment("reset_at").notNull(),
});

export type User = typeof users.$inferSelect;
export type Campaign = typeof campaigns.$inferSelect;
export type Withdrawal = typeof withdrawals.$inferSelect;
export type LedgerEntry = typeof ledger.$inferSelect;
export type Settings = typeof settings.$inferSelect;
