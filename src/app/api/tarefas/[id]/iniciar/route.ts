import { z } from "zod";
import { apiUser } from "@/lib/auth";
import { clientIp, HttpError, rateLimit, readBody, route } from "@/lib/http";
import { startTask } from "@/lib/tasks";

const schema = z.object({
  /** Visitas a sites já começam com o relógio andando, porque a aba do app sai da tela. */
  rodando: z.boolean().default(false),
});

export const POST = route<{ id: string }>(async (req, { id }) => {
  const user = await apiUser();
  if (!z.uuid().safeParse(id).success) throw new HttpError(404, "Não encontramos essa tarefa.");
  const { rodando } = await readBody(req, schema);
  await rateLimit(`iniciar:${user.id}`, 60, 600);
  return startTask(user.id, id, { running: rodando, ip: clientIp(req) });
});
