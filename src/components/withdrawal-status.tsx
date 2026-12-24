import { CheckCircleIcon, ClockIcon, XCircleIcon } from "@phosphor-icons/react/dist/ssr";
import type { Withdrawal } from "@/db/schema";

export const STATUS_TEXT: Record<Withdrawal["status"], string> = {
  requested: "Em revisão",
  processing: "A caminho",
  paid: "Pago",
  failed: "Falhou, valor devolvido",
  rejected: "Recusado, valor devolvido",
  canceled: "Cancelado",
};

const LOOK: Record<Withdrawal["status"], { Icon: typeof ClockIcon; color: string }> = {
  requested: { Icon: ClockIcon, color: "text-aviso" },
  processing: { Icon: ClockIcon, color: "text-aviso" },
  paid: { Icon: CheckCircleIcon, color: "text-pago" },
  failed: { Icon: XCircleIcon, color: "text-erro" },
  rejected: { Icon: XCircleIcon, color: "text-erro" },
  canceled: { Icon: XCircleIcon, color: "text-carbono-medio" },
};

export function WithdrawalStatus({ status }: { status: Withdrawal["status"] }) {
  const { Icon, color } = LOOK[status];
  return (
    <span className={`inline-flex items-center gap-1.5 font-semibold ${color}`}>
      <Icon size={18} weight="fill" aria-hidden="true" />
      {STATUS_TEXT[status]}
    </span>
  );
}
