import { z } from "zod";
import { apiUser } from "@/lib/auth";
import { HttpError, route } from "@/lib/http";
import { openChallenge } from "@/lib/tasks";

export const POST = route<{ id: string }>(async (_req, { id }) => {
  const user = await apiUser();
  if (!z.uuid().safeParse(id).success) throw new HttpError(404, "Não encontramos essa tarefa.");
  return openChallenge(user.id, id);
});
