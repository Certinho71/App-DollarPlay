import "server-only";
import { desc } from "drizzle-orm";
import { after } from "next/server";
import { cache } from "react";
import { db } from "@/db";
import { fxRates } from "@/db/schema";
import { getSettings } from "./settings";

export type Quote = { rate: number; source: "ptax" | "manual"; quotedAt: Date };

const PTAX =
  "https://olinda.bcb.gov.br/olinda/servico/PTAX/versao/v1/odata/" +
  "CotacaoDolarPeriodo(dataInicial=@dataInicial,dataFinalCotacao=@dataFinalCotacao)";

const DAY = 86_400_000;
const REFRESH_AFTER = 30 * 60_000;
/** A PTAX não sai em fim de semana nem feriado. Depois disto, a cotação é velha demais para pagar. */
const MAX_AGE = 7 * DAY;
const RETRY_AFTER = 60_000;

const usDate = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/Sao_Paulo",
  month: "2-digit",
  day: "2-digit",
  year: "numeric",
});

async function fetchPtax(): Promise<Quote> {
  const from = usDate.format(new Date(Date.now() - 10 * DAY)).replace(/\//g, "-");
  const to = usDate.format(new Date()).replace(/\//g, "-");
  const url =
    `${PTAX}?@dataInicial='${from}'&@dataFinalCotacao='${to}'` +
    "&$top=1&$orderby=dataHoraCotacao%20desc&$format=json";
  const res = await fetch(url, { signal: AbortSignal.timeout(6_000), cache: "no-store" });
  if (!res.ok) throw new Error(`PTAX respondeu ${res.status}`);

  const data = (await res.json()) as {
    value?: { cotacaoCompra: number; dataHoraCotacao: string }[];
  };
  const last = data.value?.[0];
  if (!last || !(last.cotacaoCompra > 0)) throw new Error("PTAX sem cotação no período");

  return {
    // PTAX de compra: quanto se paga em reais por quem está vendendo dólares.
    rate: last.cotacaoCompra,
    source: "ptax",
    quotedAt: new Date(`${last.dataHoraCotacao.slice(0, 19).replace(" ", "T")}-03:00`),
  };
}

let running: Promise<Quote | null> | null = null;
let lastFailure = 0;

function refresh(): Promise<Quote | null> {
  if (Date.now() - lastFailure < RETRY_AFTER) return Promise.resolve(null);
  running ??= (async () => {
    try {
      const quote = await fetchPtax();
      const fetchedAt = new Date();
      await db
        .insert(fxRates)
        .values({ quotedAt: quote.quotedAt, rate: quote.rate.toFixed(4), fetchedAt })
        .onConflictDoUpdate({
          target: fxRates.quotedAt,
          set: { rate: quote.rate.toFixed(4), fetchedAt },
        });
      return quote;
    } catch (error) {
      lastFailure = Date.now();
      console.error("[cotação]", error);
      return null;
    } finally {
      running = null;
    }
  })();
  return running;
}

/** Cotação em vigor, ou null quando não há nenhuma recente o bastante para usar em saque. */
export const getQuote = cache(async (): Promise<Quote | null> => {
  const settings = await getSettings();
  if (settings.manualRate) {
    return { rate: Number(settings.manualRate), source: "manual", quotedAt: settings.updatedAt };
  }

  const [last] = await db.select().from(fxRates).orderBy(desc(fxRates.quotedAt)).limit(1);
  if (!last || Date.now() - last.quotedAt.getTime() > MAX_AGE) return refresh();

  if (Date.now() - last.fetchedAt.getTime() > REFRESH_AFTER) {
    after(async () => {
      await refresh();
    });
  }
  return { rate: Number(last.rate), source: "ptax", quotedAt: last.quotedAt };
});
