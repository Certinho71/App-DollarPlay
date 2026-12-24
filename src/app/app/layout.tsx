import { GearSixIcon } from "@phosphor-icons/react/dist/ssr";
import Link from "next/link";
import type { ReactNode } from "react";
import { DesktopNav, MobileNav } from "@/components/app-nav";
import { Logo } from "@/components/logo";
import { TestBanner } from "@/components/test-banner";
import { getCurrentUser } from "@/lib/auth";
import { formatUsd } from "@/lib/money";
import { getSettings } from "@/lib/settings";
import { getBalance } from "@/lib/wallet";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const user = await getCurrentUser();
  // Cada página manda para o login e lembra para onde voltar.
  if (!user) return children;

  const admin = user.role === "admin";
  const { mode } = await getSettings();
  const { available } = await getBalance(user.id, mode);

  return (
    <div className="flex min-h-dvh flex-col pb-[calc(4rem+env(safe-area-inset-bottom))] lg:pb-0">
      <TestBanner admin={admin} />
      <header className="nao-imprimir bg-via">
        <div className="mx-auto flex max-w-[1180px] items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <Link href="/app" aria-label="Trocado, tarefas">
            <Logo compact />
          </Link>
          <DesktopNav admin={admin} />
          <div className="-mr-2 flex items-center gap-2">
            <Link
              href="/app/carteira"
              className="num rounded-controle px-2 py-2 font-bold underline-offset-4 hover:underline"
            >
              <span className="sr-only">Saldo disponível: </span>
              {formatUsd(available)}
            </Link>
            {admin ? (
              <Link
                href="/app/admin"
                aria-label="Administração"
                className="grid size-11 place-items-center rounded-controle hover:bg-carbono/10 lg:hidden"
              >
                <GearSixIcon size={24} weight="bold" aria-hidden="true" />
              </Link>
            ) : null}
          </div>
        </div>
      </header>
      {children}
      <MobileNav />
    </div>
  );
}
