import type { AsaasTransfer } from "@/lib/asaas";
import { assertAsaasToken } from "@/lib/asaas-webhook";
import { route } from "@/lib/http";
import { applyTransfer } from "@/lib/wallet";

/** Avisos de transferência do Asaas: concluída, recusada ou cancelada. */
export const POST = route(
  async (req) => {
    assertAsaasToken(req);
    const body = (await req.json().catch(() => null)) as {
      event?: string;
      transfer?: AsaasTransfer;
    } | null;
    if (body?.event?.startsWith("TRANSFER_") && body.transfer?.id) await applyTransfer(body.transfer);
    return { received: true };
  },
  { external: true },
);
