import { count, eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { ActionButton } from "@/components/action-button";
import { buttonClass } from "@/components/ui";
import { db } from "@/db";
import { withdrawals } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { formatCpf } from "@/lib/br";
import { DeleteAccount, PasswordForm, ProfileForm } from "./forms";

export const metadata: Metadata = { title: "Conta" };

export default async function AccountPage() {
  const user = await requireUser("/app/conta");
  const [{ total }] = await db
    .select({ total: count() })
    .from(withdrawals)
    .where(eq(withdrawals.userId, user.id));

  return (
    <main className="mx-auto w-full max-w-[1180px] px-4 pt-7 pb-14 sm:px-6 sm:pt-12">
      <h1 className="text-3xl sm:text-4xl">Conta</h1>
      <p className="mt-2 text-carbono-medio">{user.email}</p>

      <div className="mt-9 grid items-start gap-12 lg:grid-cols-[1.35fr_1fr] lg:gap-20">
        <section aria-labelledby="dados" className="rounded-caixa bg-folha p-5 sm:p-8">
          <h2 id="dados" className="text-2xl">
            Dados para receber
          </h2>
          <p className="mt-2 max-w-[54ch] text-carbono-medio">
            O Pix sai para esta chave. Ela precisa estar no seu nome, ou o banco pode recusar.
          </p>
          <ProfileForm
            name={user.name}
            cpf={user.cpf ? formatCpf(user.cpf) : ""}
            cpfLocked={total > 0 && user.cpf !== null}
            pixKeyType={user.pixKeyType ?? "cpf"}
            pixKey={user.pixKey ?? ""}
          />
        </section>

        <div className="grid gap-12">
          <section aria-labelledby="senha">
            <h2 id="senha" className="text-2xl">
              Senha
            </h2>
            <PasswordForm />
          </section>

          <section aria-labelledby="sessao">
            <h2 id="sessao" className="text-2xl">
              Acesso
            </h2>
            <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-3">
              <ActionButton url="/api/auth/sair" goTo="/">
                Sair da conta
              </ActionButton>
              <Link href="/regras" className={buttonClass("quiet")}>
                Regras e privacidade
              </Link>
            </div>
            {user.role === "admin" ? null : <DeleteAccount />}
          </section>
        </div>
      </div>
    </main>
  );
}
