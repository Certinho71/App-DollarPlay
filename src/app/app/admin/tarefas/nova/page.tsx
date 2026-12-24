import { requireAdmin } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { CampaignForm } from "../campaign-form";

export default async function NewTaskPage() {
  await requireAdmin();
  const { userSharePercent, mode } = await getSettings();
  return (
    <>
      <h1 className="text-3xl sm:text-4xl">Nova tarefa</h1>
      <p className="mt-3 max-w-[58ch]">
        {mode === "test"
          ? "Ela nasce no modo de teste e gera saldo fictício."
          : "Ela abre para todo mundo assim que você publicar."}
      </p>
      <CampaignForm
        sharePercent={userSharePercent}
        initial={{
          tipo: "video",
          titulo: "",
          anunciante: "",
          descricao: "",
          url: "",
          imagem: "",
          duracao: "30",
          preco: "",
          recompensa: "",
          verba: "",
          limite: "1",
        }}
      />
    </>
  );
}
