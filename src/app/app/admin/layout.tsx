import type { Metadata } from "next";
import type { ReactNode } from "react";
import { getOverview } from "@/lib/admin";
import { requireAdmin } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { AdminNav } from "./admin-nav";

export const metadata: Metadata = { title: "Administração" };

export default async function AdminLayout({ children }: { children: ReactNode }) {
  await requireAdmin();
  const { mode } = await getSettings();
  const { queueCount } = await getOverview(mode);

  return (
    <>
      <div className="border-b border-carbono/20 bg-via-media">
        <div className="mx-auto max-w-[1180px] px-4 sm:px-6">
          <AdminNav queue={queueCount} />
        </div>
      </div>
      <main className="mx-auto w-full max-w-[1180px] px-4 pt-8 pb-16 sm:px-6 sm:pt-12">{children}</main>
    </>
  );
}
