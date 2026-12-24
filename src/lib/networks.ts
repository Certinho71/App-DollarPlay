import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { ledger, networkEvents, users } from "@/db/schema";
import { HttpError } from "./http";
import { floorToStep, MICROS_PER_USD } from "./money";
import { getSettings } from "./settings";

export type NetworkEvent = {
  externalId: string;
  userId: string;
  kind: "credit" | "chargeback";
  payoutMicros: number;
  offerName: string | null;
  isTest: boolean;
};

export type Network = {
  id: string;
  name: string;
  country: string;
  offers: string;
  site: string;
  /** Observação para quem administra. */
  adminNote: string;
  envKeys: string[];
  method: "GET" | "POST";
  /** Texto exato que a rede espera como confirmação. */
  okBody: string;
  postbackQuery: string;
  wallUrl: (userId: string) => string;
  verify: (params: URLSearchParams, headers: Headers) => NetworkEvent;
};

const env = (key: string) => process.env[key]?.trim() ?? "";
const md5 = (text: string) => createHash("md5").update(text).digest("hex");
const sha256 = (text: string) => createHash("sha256").update(text).digest("hex");

function assertSignature(expected: string, received: string | null) {
  const a = Buffer.from(expected.toLowerCase());
  const b = Buffer.from((received ?? "").toLowerCase());
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    throw new HttpError(403, "Assinatura inválida.");
  }
}

function usdToMicros(value: string | null): number {
  const usd = Number(value);
  if (!value || !Number.isFinite(usd)) throw new HttpError(400, "Valor inválido.");
  return Math.round(Math.abs(usd) * MICROS_PER_USD);
}

/** Mesma serialização do http_build_query do PHP, que é a que a ayeT assina. */
export function ayetSignature(params: URLSearchParams, apiKey: string): string {
  const sorted = [...params.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  const query = new URLSearchParams(sorted).toString().replace(/\*/g, "%2A");
  return createHmac("sha256", apiKey).update(query).digest("hex");
}

export const NETWORKS: Network[] = [
  {
    id: "bitcotasks",
    name: "BitcoTasks",
    country: "Internacional",
    offers: "Visitas a sites, vídeos curtos, ofertas e pesquisas",
    site: "https://bitcotasks.com",
    adminNote: "É a rede mais próxima de assistir e visitar. Ela paga você em criptomoeda.",
    envKeys: ["BITCOTASKS_API_KEY", "BITCOTASKS_SECRET_KEY"],
    method: "POST",
    okBody: "ok",
    postbackQuery: "",
    wallUrl: (userId) => `https://bitcotasks.com/offerwall/${env("BITCOTASKS_API_KEY")}/${userId}`,
    verify: (params) => {
      const subId = params.get("subId") ?? "";
      const transId = params.get("transId") ?? "";
      const reward = params.get("reward") ?? "";
      assertSignature(
        md5(subId + transId + reward + env("BITCOTASKS_SECRET_KEY")),
        params.get("signature"),
      );
      return {
        externalId: transId,
        userId: subId,
        kind: params.get("status") === "2" ? "chargeback" : "credit",
        payoutMicros: usdToMicros(params.get("payout")),
        offerName: params.get("offer_name"),
        isTest: params.get("debug") === "1",
      };
    },
  },
  {
    id: "ayet",
    name: "ayeT-Studios",
    country: "Alemanha",
    offers: "Aplicativos, jogos, cadastros e ofertas",
    site: "https://www.ayetstudios.com",
    adminNote: "Crie um placement do tipo Website e ative os avisos de reversão.",
    envKeys: ["AYET_ADSLOT_ID", "AYET_API_KEY"],
    method: "GET",
    okBody: "ok",
    postbackQuery:
      "user={external_identifier}&tx={transaction_id}&payout={payout_usd}&chargeback={is_chargeback}&offer={offer_name}&ip={ip}",
    wallUrl: (userId) =>
      `https://offerwall.ayet.io/offers?adSlot=${encodeURIComponent(env("AYET_ADSLOT_ID"))}&externalIdentifier=${userId}`,
    verify: (params, headers) => {
      assertSignature(ayetSignature(params, env("AYET_API_KEY")), headers.get("x-ayetstudios-security-hash"));
      return {
        // Reversões chegam com o mesmo código da conversão, com "r-" na frente.
        externalId: (params.get("tx") ?? "").replace(/^r-/, ""),
        userId: params.get("user") ?? "",
        kind: params.get("chargeback") === "1" ? "chargeback" : "credit",
        payoutMicros: usdToMicros(params.get("payout")),
        offerName: params.get("offer"),
        isTest: false,
      };
    },
  },
  {
    id: "lootably",
    name: "Lootably",
    country: "Estados Unidos",
    offers: "Vídeos, aplicativos e pesquisas",
    site: "https://lootably.com",
    adminNote: "O segredo fica nas configurações de postback do placement.",
    envKeys: ["LOOTABLY_PLACEMENT_ID", "LOOTABLY_POSTBACK_SECRET"],
    method: "GET",
    okBody: "1",
    postbackQuery:
      "user={userID}&tx={transactionID}&ip={ip}&revenue={revenue}&reward={currencyReward}&status={status}&offer={offerName}&hash={hash}",
    wallUrl: (userId) =>
      `https://wall.lootably.com/?placementID=${encodeURIComponent(env("LOOTABLY_PLACEMENT_ID"))}&sid=${userId}`,
    verify: (params) => {
      const userId = params.get("user") ?? "";
      const signed = userId + (params.get("ip") ?? "") + (params.get("revenue") ?? "") + (params.get("reward") ?? "");
      assertSignature(sha256(signed + env("LOOTABLY_POSTBACK_SECRET")), params.get("hash"));
      return {
        externalId: params.get("tx") ?? "",
        userId,
        kind: params.get("status") === "0" ? "chargeback" : "credit",
        payoutMicros: usdToMicros(params.get("revenue")),
        offerName: params.get("offer"),
        isTest: false,
      };
    },
  },
  {
    id: "cpx",
    name: "CPX Research",
    country: "Alemanha",
    offers: "Pesquisas de opinião pagas",
    site: "https://publisher.cpx-research.com",
    adminNote: "Paga mais por tarefa, mas a pessoa pode ser desclassificada no meio da pesquisa.",
    envKeys: ["CPX_APP_ID", "CPX_SECURE_HASH"],
    method: "GET",
    okBody: "ok",
    postbackQuery:
      "status={status}&trans_id={trans_id}&user_id={user_id}&amount_usd={amount_usd}&hash={secure_hash}&ip={ip_click}",
    wallUrl: (userId) =>
      `https://offers.cpx-research.com/index.php?app_id=${encodeURIComponent(env("CPX_APP_ID"))}` +
      `&ext_user_id=${userId}&secure_hash=${md5(`${userId}-${env("CPX_SECURE_HASH")}`)}`,
    verify: (params) => {
      const transId = params.get("trans_id") ?? "";
      assertSignature(md5(`${transId}-${env("CPX_SECURE_HASH")}`), params.get("hash"));
      return {
        externalId: transId,
        userId: params.get("user_id") ?? "",
        kind: params.get("status") === "2" ? "chargeback" : "credit",
        payoutMicros: usdToMicros(params.get("amount_usd")),
        offerName: "Pesquisa de opinião",
        isTest: false,
      };
    },
  },
];

export const findNetwork = (id: string) => NETWORKS.find((network) => network.id === id);
export const isConfigured = (network: Network) => network.envKeys.every((key) => env(key) !== "");

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Registra o aviso da rede. Avisos repetidos são aceitos e não creditam de novo. */
export async function recordNetworkEvent(
  network: Network,
  event: NetworkEvent,
  raw: Record<string, string>,
) {
  if (!event.externalId) throw new HttpError(400, "Transação sem código.");
  if (!UUID.test(event.userId)) throw new HttpError(400, "Usuário inválido.");
  const [user] = await db.select({ id: users.id }).from(users).where(eq(users.id, event.userId)).limit(1);
  if (!user) throw new HttpError(404, "Usuário não encontrado.");

  const settings = await getSettings();
  await db.transaction(async (tx) => {
    const [original] =
      event.kind === "chargeback"
        ? await tx
            .select({ reward: networkEvents.rewardMicros, mode: networkEvents.mode, availableAt: ledger.availableAt })
            .from(networkEvents)
            .innerJoin(ledger, eq(ledger.networkEventId, networkEvents.id))
            .where(
              and(
                eq(networkEvents.network, network.id),
                eq(networkEvents.externalId, event.externalId),
                eq(networkEvents.kind, "credit"),
              ),
            )
        : [];
    const mode = original?.mode ?? settings.mode;
    const rewardMicros =
      original?.reward ?? floorToStep((event.payoutMicros * settings.userSharePercent) / 100);

    const [saved] = await tx
      .insert(networkEvents)
      .values({
        network: network.id,
        externalId: event.externalId,
        kind: event.kind,
        userId: user.id,
        mode,
        isTest: event.isTest,
        offerName: event.offerName,
        payoutMicros: event.payoutMicros,
        rewardMicros,
        raw,
      })
      .onConflictDoNothing()
      .returning({ id: networkEvents.id });
    if (!saved || event.isTest || rewardMicros === 0) return;
    // Reversão de algo que nunca foi creditado aqui: fica registrada, sem cobrar a pessoa.
    if (event.kind === "chargeback" && !original) return;

    const now = new Date();
    const label = event.offerName ? `${network.name}: ${event.offerName}` : network.name;
    await tx.insert(ledger).values({
      userId: user.id,
      mode,
      kind: event.kind === "credit" ? "network" : "chargeback",
      amountMicros: event.kind === "credit" ? rewardMicros : -rewardMicros,
      description: event.kind === "credit" ? label : `Revertido pela rede. ${label}`,
      networkEventId: saved.id,
      // Sem valor, o banco usa a hora do lançamento e o crédito libera na hora.
      availableAt:
        event.kind === "credit"
          ? settings.networkHoldDays > 0
            ? new Date(now.getTime() + settings.networkHoldDays * 86_400_000)
            : undefined
          : original && original.availableAt > now
            ? original.availableAt
            : undefined,
    });
  });
}
