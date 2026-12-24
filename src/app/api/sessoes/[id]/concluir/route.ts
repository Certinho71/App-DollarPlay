import { z } from "zod";
import { apiUser } from "@/lib/auth";
import { HttpError, readBody, route } from "@/lib/http";
import { completeTask } from "@/lib/tasks";

const schema = z.object({ resposta: z.number().int() });

export const POST = route<{ id: string }>(async (req, { id }) => {
  const user = await apiUser();
  if (!z.uuid().safeParse(id).success) throw new HttpError(404, "Não encontramos essa tarefa.");
  const { resposta } = await readBody(req, schema);
  const result = await completeTask(user.id, id, resposta);

  if (result.ok) return result;
  if (result.ended) {
    throw new HttpError(422, "Foram três respostas erradas, então a tarefa terminou sem crédito.", {
      ended: true,
    });
  }
  throw new HttpError(422, "Não era esse número. Tente com este aqui.", { challenge: result.challenge });
});
