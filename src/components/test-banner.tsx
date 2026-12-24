import Link from "next/link";
import { getSettings } from "@/lib/settings";

/** Aviso fixo enquanto o app estiver com dinheiro fictício. Some no modo real. */
export async function TestBanner({ admin = false }: { admin?: boolean }) {
  const { mode } = await getSettings();
  if (mode !== "test") return null;
  return (
    <p className="nao-imprimir bg-carbono-fundo px-4 py-2 text-center text-sm text-white">
      <strong className="font-semibold">Modo de teste:</strong> os valores são fictícios e nenhum Pix é enviado.
      {admin ? (
        <>
          {" "}
          <Link
            href="/app/admin/integracoes"
            className="font-semibold whitespace-nowrap underline underline-offset-4"
          >
            Ligar pagamentos reais
          </Link>
        </>
      ) : null}
    </p>
  );
}
