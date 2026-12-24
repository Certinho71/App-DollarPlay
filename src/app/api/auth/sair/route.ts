import { endAuthSession } from "@/lib/auth";
import { route } from "@/lib/http";

export const POST = route(async (req) => {
  await endAuthSession(req);
  return { ok: true };
});
