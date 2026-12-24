import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth-shell";
import { getCurrentUser } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { LoginForm } from "./form";

export const metadata: Metadata = { title: "Entrar" };

/** Só aceita voltar para endereços do próprio app. */
const safeReturn = (value: string | string[] | undefined) =>
  typeof value === "string" && /^\/app(\/|$|\?)/.test(value) ? value : "/app";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ voltar?: string | string[] }>;
}) {
  const returnTo = safeReturn((await searchParams).voltar);
  if (await getCurrentUser()) redirect(returnTo);
  const { supportEmail } = await getSettings();

  return (
    <AuthShell title="Entrar" intro={<p>Seu saldo e suas tarefas de hoje estão onde você deixou.</p>}>
      <LoginForm returnTo={returnTo} />
      <p className="mt-6">
        Ainda não tem conta?{" "}
        <Link href="/cadastro" className="font-semibold underline underline-offset-4">
          Criar conta
        </Link>
      </p>
      {supportEmail ? (
        <p className="mt-2 text-carbono-medio">
          Esqueceu a senha? Escreva para{" "}
          <a href={`mailto:${supportEmail}`} className="font-medium underline underline-offset-4">
            {supportEmail}
          </a>{" "}
          e peça uma senha temporária.
        </p>
      ) : null}
    </AuthShell>
  );
}
