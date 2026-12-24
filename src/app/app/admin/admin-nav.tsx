"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ITEMS = [
  { href: "/app/admin", label: "Resumo", exact: true },
  { href: "/app/admin/saques", label: "Saques" },
  { href: "/app/admin/tarefas", label: "Tarefas" },
  { href: "/app/admin/contas", label: "Contas" },
  { href: "/app/admin/integracoes", label: "Pagamentos reais" },
  { href: "/app/admin/regras", label: "Regras" },
];

export function AdminNav({ queue }: { queue: number }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Administração" className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <ul className="-ml-3 flex w-max gap-1">
        {ITEMS.map(({ href, label, exact }) => {
          const active = exact ? pathname === href : pathname.startsWith(href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`block border-b-[3px] px-3 py-3 font-semibold whitespace-nowrap ${
                  active ? "border-carbono" : "border-transparent text-carbono-medio hover:text-carbono"
                }`}
              >
                {label}
                {href.endsWith("/saques") && queue > 0 ? <span className="num"> ({queue})</span> : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
