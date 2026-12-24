import { z } from "zod";
import { apiUser } from "@/lib/auth";
import { HttpError, readBody, route } from "@/lib/http";
import { beat } from "@/lib/tasks";

const schema = z.object({ rodando: z.boolean() });

export const POST = route<{ id: string }>(async (req, { id }) => {
  const user = await apiUser();
  if (!z.uuid().safeParse(id).success) throw new HttpError(404, "Não encontramos essa tarefa.");
  const { rodando } = await readBody(req, schema);
  return beat(user.id, id, rodando);
});
