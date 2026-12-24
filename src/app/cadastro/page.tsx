import { count } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth-shell";
import { db } from "@/db";
import { users } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { formatUsd } from "@/lib/money";
import { getSettings } from "@/lib/settings";
import { SignupForm } from "./form";

export const metadata: Metadata = { title: "Criar conta" };

export default async function SignupPage() {
  if (await getCurrentUser()) redirect("/app");
  const [{ minWithdrawalMicros }, [{ total }]] = await Promise.all([
    getSettings(),
    db.select({ total: count() }).from(users),
  ]);

  return (
    <AuthShell
      title="Criar conta"
      intro={
        total === 0 ? (
          <p>
            Esta é a primeira conta do app, então é ela que vai administrar tarefas, saques e pagamentos. Use o seu
            e-mail.
          </p>
        ) : (
          <p>
            É grátis e a primeira tarefa já está aberta. CPF e chave Pix só entram quando você for sacar, a partir de{" "}
            {formatUsd(minWithdrawalMicros, 2)}.
          </p>
        )
      }
    >
      <SignupForm />
      <p className="mt-6">
        Já tem conta?{" "}
        <Link href="/entrar" className="font-semibold underline underline-offset-4">
          Entrar
        </Link>
      </p>
    </AuthShell>
  );
}
