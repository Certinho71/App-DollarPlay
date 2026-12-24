import "server-only";
import { eq } from "drizzle-orm";
import { cache } from "react";
import { db } from "@/db";
import { settings, type Settings } from "@/db/schema";
import { ensureSeed } from "./seed";

const read = async () => {
  const [row] = await db.select().from(settings).where(eq(settings.id, 1)).limit(1);
  return row;
};

export const getSettings = cache(async (): Promise<Settings> => {
  const row = await read();
  if (row?.seededAt) return row;
  await ensureSeed();
  return (await read())!;
});
