import "server-only";
import type { Mode, PixKeyType } from "@/db/schema";

/**
 * Envio de Pix pela API do Asaas.
 * Referência: https://docs.asaas.com/reference/transfer-to-another-institution-account-or-pix-key
 */
type AsaasEnv = "sandbox" | "production";
type AsaasConfig = { env: AsaasEnv; baseUrl: string; key: string };

export type AsaasTransfer = {
  id: string;
  status: string;
  value: number;
  failReason?: string | null;
  endToEndIdentifier?: string | null;
  transactionReceiptUrl?: string | null;
  externalReference?: string | null;
};

export type AsaasStatus = AsaasEnv | "missing" | "invalid";

function readConfig(): AsaasConfig | "missing" | "invalid" {
  const key = process.env.ASAAS_API_KEY?.trim();
  if (!key) return "missing";
  if (key.startsWith("$aact_prod_")) {
    return { env: "production", baseUrl: "https://api.asaas.com/v3", key };
  }
  if (key.startsWith("$aact_hmlg_")) {
    return { env: "sandbox", baseUrl: "https://api-sandbox.asaas.com/v3", key };
  }
  return "invalid";
}

export function asaasStatus(): AsaasStatus {
  const config = readConfig();
  return typeof config === "string" ? config : config.env;
}

/** O modo real só usa a chave de produção, e o modo de teste só usa a de sandbox. */
function configFor(mode: Mode): AsaasConfig | null {
  const config = readConfig();
  if (typeof config === "string") return null;
  return config.env === (mode === "live" ? "production" : "sandbox") ? config : null;
}

export const canPayWithAsaas = (mode: Mode) => configFor(mode) !== null;

const KEY_TYPES: Record<PixKeyType, string> = {
  cpf: "CPF",
  celular: "PHONE",
  email: "EMAIL",
  aleatoria: "EVP",
};

type CallResult<T> =
  | { ok: true; data: T }
  /** "rejected": o Asaas recusou, nada saiu. "unknown": pode ter saído, é preciso conferir. */
  | { ok: false; reason: "rejected" | "unknown"; message: string };

async function call<T>(
  config: AsaasConfig,
  path: string,
  init: RequestInit = {},
  timeoutMs = 20_000,
): Promise<CallResult<T>> {
  let res: Response;
  try {
    res = await fetch(`${config.baseUrl}${path}`, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        "User-Agent": "Trocado",
        access_token: config.key,
      },
      cache: "no-store",
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch {
    return { ok: false, reason: "unknown", message: "O Asaas não respondeu a tempo." };
  }

  const data = (await res.json().catch(() => null)) as
    | (T & { errors?: { description?: string }[] })
    | null;
  if (res.ok && data) return { ok: true, data };
  if (res.status >= 400 && res.status < 500) {
    return {
      ok: false,
      reason: "rejected",
      message: data?.errors?.[0]?.description ?? `O Asaas respondeu com erro ${res.status}.`,
    };
  }
  return { ok: false, reason: "unknown", message: `O Asaas respondeu com erro ${res.status}.` };
}

export async function sendPix(
  mode: Mode,
  input: { withdrawalId: string; netCents: number; keyType: PixKeyType; key: string },
): Promise<CallResult<AsaasTransfer>> {
  const config = configFor(mode);
  if (!config) return { ok: false, reason: "rejected", message: "O Asaas não está configurado." };
  return call<AsaasTransfer>(config, "/transfers", {
    method: "POST",
    body: JSON.stringify({
      value: input.netCents / 100,
      operationType: "PIX",
      pixAddressKey: input.key,
      pixAddressKeyType: KEY_TYPES[input.keyType],
      description: "Saque Trocado",
      externalReference: input.withdrawalId,
    }),
  });
}

export async function fetchTransfer(mode: Mode, id: string): Promise<CallResult<AsaasTransfer>> {
  const config = configFor(mode);
  if (!config) return { ok: false, reason: "rejected", message: "O Asaas não está configurado." };
  return call<AsaasTransfer>(config, `/transfers/${encodeURIComponent(id)}`);
}

export async function fetchAsaasBalance(mode: Mode): Promise<number | null> {
  const config = configFor(mode);
  if (!config) return null;
  const result = await call<{ balance: number }>(config, "/finance/balance", {}, 5_000);
  return result.ok ? Math.round(result.data.balance * 100) : null;
}
