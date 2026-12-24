import type { ReactNode } from "react";
import { formatClock } from "@/lib/time";
import { SegmentDisplay } from "./segment-display";

export type MeterState = "livre" | "rodando" | "pausado" | "receber";

const LAMPS: { state: MeterState; label: string }[] = [
  { state: "livre", label: "Livre" },
  { state: "rodando", label: "Rodando" },
  { state: "pausado", label: "Pausado" },
  { state: "receber", label: "A receber" },
];

type Props = {
  micros: number;
  elapsedMs: number;
  rate: number | null;
  state: MeterState;
  /** De 0 a 1: acende a barra de LEDs conforme a tarefa avança. */
  progress?: number;
  wide?: boolean;
  children?: ReactNode;
};

const BAR_LEDS = 30;

const toDisplay = (value: number, digits: number) => value.toFixed(digits).replace(".", ",");

/**
 * O aparelho: valor correndo em dólar, tempo e equivalente em reais.
 * O visor muda várias vezes por segundo, então fica fora do leitor de tela;
 * quem usa o componente descreve o estado em texto.
 */
export function Taximeter({ micros, elapsedMs, rate, state, progress, wide = false, children }: Props) {
  const usd = micros / 1_000_000;
  return (
    <div className="taximetro">
      <div
        aria-hidden="true"
        className={`vidro grid gap-x-8 gap-y-4 px-4 py-4 ${
          wide ? "sm:px-8 sm:py-7 lg:grid-cols-[minmax(0,1fr)_13.5rem] lg:gap-x-12" : ""
        }`}
      >
        <div className="flex items-start gap-3 sm:gap-5">
          <span
            className={`estreito pt-0.5 font-semibold text-led-legenda ${wide ? "text-sm sm:text-2xl" : "text-sm"}`}
          >
            US$
          </span>
          <SegmentDisplay value={toDisplay(usd, 5)} className="h-auto w-full min-w-0" />
        </div>
        <div
          className={`grid grid-cols-2 gap-x-6 border-t border-white/10 pt-3.5 ${
            wide ? "lg:grid-cols-1 lg:content-between lg:gap-y-4 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-10" : ""
          }`}
        >
          <Readout label="Tempo" value={formatClock(elapsedMs)} wide={wide} />
          <Readout
            label="Em reais"
            value={rate === null ? "    " : toDisplay(usd * rate, 4)}
            wide={wide}
          />
        </div>
        {progress === undefined ? null : (
          <div className="flex gap-[3px]">
            {Array.from({ length: BAR_LEDS }, (_, i) => (
              <span
                key={i}
                className={`h-1.5 flex-1 rounded-[1px] ${i < Math.round(progress * BAR_LEDS) ? "bg-led" : "bg-led-apagado"}`}
              />
            ))}
          </div>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-2 pt-3 pb-1.5">
        <ul aria-hidden="true" className="flex flex-wrap gap-x-4 gap-y-1 sm:gap-x-6">
          {LAMPS.map((lamp) => {
            const on = lamp.state === state;
            return (
              <li
                key={lamp.state}
                className={`estreito flex items-center gap-1.5 text-[13px] font-medium ${on ? "text-white" : "text-white/55"}`}
              >
                <span
                  className={`size-2 rounded-full ${on ? "bg-led shadow-[0_0_8px_1px_rgb(255_77_61/0.8)]" : "bg-black/45"}`}
                />
                {lamp.label}
              </li>
            );
          })}
        </ul>
        {children}
      </div>
    </div>
  );
}

function Readout({ label, value, wide }: { label: string; value: string; wide: boolean }) {
  return (
    <div>
      <span className="estreito block text-[13px] font-medium text-led-legenda">{label}</span>
      <SegmentDisplay value={value} className={`mt-1.5 w-auto ${wide ? "h-6 sm:h-9" : "h-6"}`} />
    </div>
  );
}
