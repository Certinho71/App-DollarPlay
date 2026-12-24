import "server-only";
import { sql } from "drizzle-orm";
import type { NextRequest } from "next/server";
import type { z } from "zod";
import { db } from "@/db";

export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly extra: Record<string, unknown> = {},
  ) {
    super(message);
  }
}

type Result = Response | Record<string, unknown>;

/**
 * Envolve uma rota: barra chamadas de outros sites, transforma erros em JSON
 * e evita vazar detalhes internos.
 */
export function route<P = unknown>(
  handler: (req: NextRequest, params: P) => Promise<Result>,
  options: { external?: boolean } = {},
) {
  return async (req: NextRequest, ctx: { params: Promise<P> }): Promise<Response> => {
    try {
      if (!options.external && req.method !== "GET") assertSameOrigin(req);
      const result = await handler(req, await ctx.params);
      return result instanceof Response ? result : Response.json(result);
    } catch (error) {
      if (error instanceof HttpError) {
        return Response.json({ error: error.message, ...error.extra }, { status: error.status });
      }
      console.error(`[${req.method} ${req.nextUrl.pathname}]`, error);
      return Response.json(
        { error: "Algo falhou do nosso lado. Tente de novo em instantes." },
        { status: 500 },
      );
    }
  };
}

function assertSameOrigin(req: NextRequest) {
  const site = req.headers.get("sec-fetch-site");
  if (site) {
    if (site === "same-origin" || site === "none") return;
    throw new HttpError(403, "Pedido recusado: origem não permitida.");
  }
  const origin = req.headers.get("origin");
  if (!origin) return;
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (new URL(origin).host !== host) {
    throw new HttpError(403, "Pedido recusado: origem não permitida.");
  }
}

export async function readBody<T extends z.ZodType>(req: NextRequest, schema: T): Promise<z.infer<T>> {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    throw new HttpError(400, "Pedido inválido.");
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const fields: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path.join(".");
      fields[key] ??= issue.message;
    }
    throw new HttpError(422, parsed.error.issues[0].message, { fields });
  }
  return parsed.data;
}

export function clientIp(req: NextRequest): string {
  return (
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "desconhecido"
  );
}

/** Endereço público do app, mesmo atrás de proxy. */
export function publicOrigin(headers: Headers): string {
  const host = headers.get("x-forwarded-host") ?? headers.get("host") ?? "localhost:3000";
  const proto =
    headers.get("x-forwarded-proto")?.split(",")[0] ??
    (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");
  return `${proto}://${host}`;
}

export async function rateLimit(key: string, limit: number, windowSeconds: number) {
  const result = await db.execute<{ count: number }>(sql`
    insert into rate_limits (key, count, reset_at)
    values (${key}, 1, now() + make_interval(secs => ${windowSeconds}))
    on conflict (key) do update set
      count = case when rate_limits.reset_at < now() then 1 else rate_limits.count + 1 end,
      reset_at = case when rate_limits.reset_at < now() then excluded.reset_at else rate_limits.reset_at end
    returning count
  `);
  // De vez em quando, descarta contadores vencidos para a tabela não crescer para sempre.
  if (Math.random() < 0.01) {
    await db.execute(sql`delete from rate_limits where reset_at < now() - interval '1 day'`);
  }
  if (Number(result.rows[0].count) > limit) {
    throw new HttpError(429, "Muitas tentativas seguidas. Espere alguns minutos e tente de novo.");
  }
}
