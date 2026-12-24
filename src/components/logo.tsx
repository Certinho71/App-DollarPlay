import { SegmentDisplay } from "./segment-display";

/** A marca é a letra "t" como um visor de sete segmentos a escreve. */
export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <span className="grid h-9 w-8 place-items-center rounded-[8px] bg-vidro shadow-[inset_0_1px_4px_rgb(0_0_0/0.8)]">
        <SegmentDisplay value="t" className="h-[22px] w-auto" />
      </span>
      <span className={`largo text-xl font-extrabold ${compact ? "max-[380px]:sr-only" : ""}`}>Trocado</span>
    </span>
  );
}
