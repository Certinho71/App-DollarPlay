import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";
import { HttpError } from "./http";

const digest = (value: string) => createHash("sha256").update(value).digest();

export const hasWebhookToken = () => Boolean(process.env.ASAAS_WEBHOOK_TOKEN?.trim());

/** O Asaas envia em todo aviso o token que você cadastrou no painel dele. */
export function assertAsaasToken(req: NextRequest) {
  const expected = process.env.ASAAS_WEBHOOK_TOKEN?.trim();
  if (!expected) throw new HttpError(503, "ASAAS_WEBHOOK_TOKEN não configurado.");
  const received = req.headers.get("asaas-access-token") ?? "";
  if (!timingSafeEqual(digest(expected), digest(received))) {
    throw new HttpError(401, "Token inválido.");
  }
}
