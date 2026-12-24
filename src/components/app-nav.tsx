"use client";

import { GearSixIcon, HandshakeIcon, ListChecksIcon, UserIcon, WalletIcon } from "@phosphor-icons/react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const ITEMS = [
  { href: "/app", label: "Tarefas", Icon: ListChecksIcon, match: /^\/app(\/tarefas.*)?$/ },
  { href: "/app/parceiros", label: "Parceiros", Icon: HandshakeIcon, match: /^\/app\/parceiros/ },
  { href: "/app/carteira", label: "Carteira", Icon: WalletIcon, match: /^\/app\/carteira/ },
  { href: "/app/conta", label: "Conta", Icon: UserIcon, match: /^\/app\/conta/ },
];

export function DesktopNav({ admin }: { admin: boolean }) {
  const pathname = usePathname();
  const items = admin
    ? [...ITEMS, { href: "/app/admin", label: "Administração", Icon: GearSixIcon, match: /^\/app\/admin/ }]
    : ITEMS;
  return (
    <nav aria-label="Principal" className="hidden gap-1 lg:flex">
      {items.map(({ href, label, match }) => {
        const active = match.test(pathname);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`rounded-controle px-3.5 py-2 font-semibold transition-colors ${
              active ? "bg-carbono text-white" : "hover:bg-carbono/10"
            }`}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

export function MobileNav() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Principal"
      className="nao-imprimir fixed inset-x-0 bottom-0 z-20 border-t border-carbono/15 bg-folha pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <ul className="mx-auto grid max-w-[34rem] grid-cols-4">
        {ITEMS.map(({ href, label, Icon, match }) => {
          const active = match.test(pathname);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`grid min-h-16 content-center justify-items-center gap-0.5 text-[0.8125rem] ${
                  active ? "font-bold text-carbono" : "font-medium text-carbono-medio"
                }`}
              >
                <Icon size={25} weight={active ? "fill" : "regular"} aria-hidden="true" />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
