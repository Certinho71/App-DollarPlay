import { ArrowLeftIcon } from "@phosphor-icons/react/dist/ssr";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { findNetwork, isConfigured } from "@/lib/networks";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "Ofertas" };

export default async function PartnerWallPage({ params }: { params: Promise<{ rede: string }> }) {
  const { rede } = await params;
  const user = await requireUser("/app/parceiros");
  const { mode } = await getSettings();
  const network = findNetwork(rede);
  if (!network || !isConfigured(network) || (mode === "test" && user.role !== "admin")) notFound();

  const url = network.wallUrl(user.id);
  return (
    <main className="mx-auto w-full max-w-[1180px] px-4 pt-5 pb-10 sm:px-6 sm:pt-8">
      <Link
        href="/app/parceiros"
        className="inline-flex items-center gap-2 font-semibold underline-offset-4 hover:underline"
      >
        <ArrowLeftIcon size={18} weight="bold" aria-hidden="true" />
        Parceiros
      </Link>
      <div className="mt-4 flex flex-wrap items-end justify-between gap-x-8 gap-y-2">
        <h1 className="text-2xl sm:text-4xl">{network.name}</h1>
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="font-semibold underline underline-offset-4"
        >
          Abrir em outra aba
        </a>
      </div>
      <iframe
        src={url}
        title={`Ofertas da ${network.name}`}
        className="mt-5 h-[78dvh] min-h-[32rem] w-full rounded-caixa bg-folha"
      />
    </main>
  );
}
