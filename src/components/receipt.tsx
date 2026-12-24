import type { ReactNode } from "react";

type Row = { label: string; value: ReactNode; strong?: boolean };

/** Recibo de táxi: título, linhas pontilhadas e papel picotado. */
export function Receipt({
  title,
  aside = "Sua via",
  rows,
  children,
}: {
  title: string;
  aside?: ReactNode;
  rows: Row[];
  children?: ReactNode;
}) {
  return (
    <section className="recibo" aria-label={title}>
      <div className="recibo-papel">
        <header className="flex items-baseline justify-between gap-4 border-b-2 border-carbono pb-2.5">
          <h3 className="text-xl">{title}</h3>
          <span className="estreito shrink-0 text-sm font-medium text-carbono-medio">{aside}</span>
        </header>
        <dl className="mt-4 grid gap-2.5">
          {rows.map((row) => (
            <div key={row.label} className="flex items-baseline">
              <dt className={`estreito ${row.strong ? "font-semibold" : "text-carbono-medio"}`}>{row.label}</dt>
              <span className="linha-pontilhada" aria-hidden="true" />
              <dd
                className={`num max-w-[62%] text-right ${
                  row.strong ? "largo text-xl font-bold" : "font-medium break-words"
                }`}
              >
                {row.value}
              </dd>
            </div>
          ))}
        </dl>
        {children}
      </div>
    </section>
  );
}
