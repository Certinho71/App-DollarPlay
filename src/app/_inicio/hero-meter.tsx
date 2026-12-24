"use client";

import { useEffect, useState } from "react";
import { Taximeter } from "@/components/taximeter";

type Kind = "video" | "site";

const LABELS: Record<Kind, string> = { video: "Vídeos", site: "Sites" };

/** Taxímetro de demonstração: roda enquanto a página está aberta, no valor médio das tarefas reais. */
export function HeroMeter({
  perSecond,
  rate,
}: {
  /** Milionésimos de dólar por segundo, por tipo de tarefa. */
  perSecond: Partial<Record<Kind, number>>;
  rate: number | null;
}) {
  const kinds = (Object.keys(LABELS) as Kind[]).filter((kind) => perSecond[kind]);
  const [kind, setKind] = useState<Kind>(kinds[0] ?? "video");
  const [reading, setReading] = useState({ ms: 0, micros: 0 });
  const speed = perSecond[kind] ?? 0;

  useEffect(() => {
    if (!speed) return;
    const step = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 1000 : 100;
    let last = performance.now();
    const timer = setInterval(() => {
      const now = performance.now();
      const delta = document.hidden ? 0 : Math.min(now - last, step * 3);
      last = now;
      if (delta > 0) {
        setReading((prev) => ({ ms: prev.ms + delta, micros: prev.micros + (delta / 1000) * speed }));
      }
    }, step);
    return () => clearInterval(timer);
  }, [speed]);

  return (
    <div>
      <Taximeter micros={reading.micros} elapsedMs={reading.ms} rate={rate} state={speed ? "rodando" : "livre"} wide>
        {kinds.length > 1 ? (
          <div role="group" aria-label="Tipo de tarefa da demonstração" className="flex gap-2">
            {kinds.map((option) => (
              <button
                key={option}
                type="button"
                className="tecla"
                aria-pressed={option === kind}
                onClick={() => setKind(option)}
              >
                {LABELS[option]}
              </button>
            ))}
          </div>
        ) : null}
      </Taximeter>
      {speed ? (
        <p className="mt-3 text-sm">
          Demonstração: o relógio conta desde que você abriu esta página, pelo valor médio das tarefas de{" "}
          {kind === "video" ? "vídeo" : "visita a sites"}.
        </p>
      ) : null}
    </div>
  );
}
