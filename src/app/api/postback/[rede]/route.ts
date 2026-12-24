import { HttpError, route } from "@/lib/http";
import { findNetwork, isConfigured, recordNetworkEvent } from "@/lib/networks";

/** Recebe das redes parceiras o aviso de que alguém concluiu (ou perdeu) uma oferta. */
const receive = route<{ rede: string }>(
  async (req, { rede }) => {
    const network = findNetwork(rede);
    if (!network) throw new HttpError(404, "Rede desconhecida.");
    if (!isConfigured(network)) throw new HttpError(503, "Rede ainda não configurada.");

    const params = new URLSearchParams(req.nextUrl.search);
    if (req.method === "POST") {
      const type = req.headers.get("content-type") ?? "";
      if (type.includes("application/json")) {
        const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
        for (const [key, value] of Object.entries(body)) params.set(key, String(value));
      } else if (type.includes("multipart/form-data")) {
        for (const [key, value] of await req.formData()) params.set(key, String(value));
      } else {
        for (const [key, value] of new URLSearchParams(await req.text())) params.set(key, value);
      }
    }

    const event = network.verify(params, req.headers);
    await recordNetworkEvent(network, event, Object.fromEntries(params));
    return new Response(network.okBody, { headers: { "Content-Type": "text/plain" } });
  },
  { external: true },
);

export { receive as GET, receive as POST };
