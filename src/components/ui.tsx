import type { ComponentProps, ReactNode } from "react";

type Tone = "primary" | "secondary" | "quiet" | "light" | "danger";
type Size = "md" | "sm";

const TONES: Record<Tone, string> = {
  primary: "bg-carbono text-white hover:bg-carbono-fundo",
  secondary: "border-[1.5px] border-carbono text-carbono hover:bg-carbono hover:text-white",
  quiet: "text-carbono underline decoration-carbono/40 underline-offset-4 hover:decoration-carbono",
  light: "bg-white text-carbono hover:bg-via-clara",
  danger: "border-[1.5px] border-erro text-erro hover:bg-erro hover:text-white",
};

const SIZES: Record<Size, string> = {
  md: "min-h-12 px-5 text-base",
  sm: "min-h-10 px-3.5 text-[0.9375rem]",
};

export function buttonClass(tone: Tone = "primary", size: Size = "md") {
  const padding = tone === "quiet" ? SIZES[size].replace(/px-\S+/, "px-1") : SIZES[size];
  return `inline-flex items-center justify-center gap-2 rounded-controle font-semibold transition-colors active:translate-y-px disabled:pointer-events-none disabled:opacity-60 ${padding} ${TONES[tone]}`;
}

export function Button({
  tone,
  size,
  className = "",
  type = "button",
  ...props
}: ComponentProps<"button"> & { tone?: Tone; size?: Size }) {
  return <button type={type} className={`${buttonClass(tone, size)} ${className}`} {...props} />;
}

type FieldProps = {
  id: string;
  label: string;
  hint?: ReactNode;
  error?: string;
  children: (props: { id: string; "aria-invalid": boolean; "aria-describedby": string | undefined }) => ReactNode;
};

export function Field({ id, label, hint, error, children }: FieldProps) {
  const describedBy = [error ? `${id}-erro` : null, hint ? `${id}-dica` : null].filter(Boolean).join(" ");
  return (
    <div className="grid content-start gap-1.5">
      <label htmlFor={id} className="font-semibold">
        {label}
      </label>
      {children({ id, "aria-invalid": Boolean(error), "aria-describedby": describedBy || undefined })}
      {error ? (
        <p id={`${id}-erro`} className="text-sm font-medium text-erro">
          {error}
        </p>
      ) : null}
      {hint ? (
        <p id={`${id}-dica`} className="text-sm text-carbono-medio">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

const NOTICE_TONES = {
  error: "border-erro/35 bg-erro/[0.06] text-erro",
  ok: "border-pago/35 bg-pago/[0.07] text-pago",
  info: "border-carbono/25 bg-white text-carbono",
};

export function Notice({
  tone = "info",
  children,
}: {
  tone?: keyof typeof NOTICE_TONES;
  children: ReactNode;
}) {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={`rounded-controle border px-4 py-3 text-[0.9375rem] font-medium ${NOTICE_TONES[tone]}`}
    >
      {children}
    </div>
  );
}
