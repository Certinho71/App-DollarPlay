import { db } from "@/db";
import { campaigns } from "@/db/schema";
import { apiAdmin } from "@/lib/auth";
import { campaignSchema, toCampaignRow } from "@/lib/campaign-input";
import { readBody, route } from "@/lib/http";
import { getSettings } from "@/lib/settings";

export const POST = route(async (req) => {
  await apiAdmin();
  const data = await readBody(req, campaignSchema);
  const { mode } = await getSettings();
  const [created] = await db
    .insert(campaigns)
    .values({ ...toCampaignRow(data), mode })
    .returning({ id: campaigns.id });
  return { id: created.id };
});
