import { requireAdmin } from "@/lib/auth";
import { toInputUsd } from "@/lib/money";
import { getSettings } from "@/lib/settings";
import { RulesForm } from "./form";

export default async function AdminRulesPage() {
  await requireAdmin();
  const settings = await getSettings();
  return (
    <>
      <h1 className="text-3xl sm:text-4xl">Regras</h1>
      <p className="mt-3 max-w-[58ch]">Valem para todo mundo assim que você salvar. Saques já pedidos não mudam.</p>
      <RulesForm
        initial={{
          saqueMinimo: toInputUsd(settings.minWithdrawalMicros),
          taxa: toInputUsd(settings.withdrawalFeeCents * 10_000),
          repasse: String(settings.userSharePercent),
          carencia: String(settings.networkHoldDays),
          automatico: toInputUsd(settings.autoApproveMicros),
          cotacaoManual: settings.manualRate ? Number(settings.manualRate).toFixed(4).replace(".", ",") : "",
          suporte: settings.supportEmail ?? "",
        }}
      />
    </>
  );
}
