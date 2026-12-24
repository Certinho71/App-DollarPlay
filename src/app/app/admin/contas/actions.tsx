"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ActionButton } from "@/components/action-button";
import { CopyButton } from "@/components/copy-field";
import { Button, Field, Notice } from "@/components/ui";
import { api, useSubmit } from "@/lib/api-client";

export function AccountActions({ id, self, blocked }: { id: string; self: boolean; blocked: boolean }) {
  const router = useRouter();
  const { pending, error, submit } = useSubmit();
  const [password, setPassword] = useState<string | null>(null);
  const url = `/api/admin/usuarios/${id}`;

  async function adjust(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const done = await submit(() =>
      api(url, { body: { acao: "ajustar", valor: data.get("valor"), motivo: data.get("motivo") } }),
    );
    if (done) {
      form.reset();
      router.refresh();
    }
  }

  async function resetPassword() {
    const result = await submit(() => api<{ senha: string }>(url, { body: { acao: "senha" } }));
    if (result) setPassword(result.senha);
  }

  return (
    <details className="mt-3">
      <summary className="w-fit font-medium underline decoration-carbono/40 underline-offset-4 hover:decoration-carbono">
        Ações
      </summary>
      <div className="mt-4 grid gap-6 rounded-caixa bg-folha p-5">
        <form onSubmit={adjust} noValidate className="grid gap-4 sm:grid-cols-[10rem_1fr_auto] sm:items-start">
          <Field id={`valor-${id}`} label="Ajustar saldo (US$)" error={error?.fields.valor}>
            {(props) => <input {...props} name="valor" placeholder="0,50 ou -0,50" className="campo num" />}
          </Field>
          <Field id={`motivo-${id}`} label="Motivo" error={error?.fields.motivo}>
            {(props) => <input {...props} name="motivo" placeholder="Aparece no extrato da pessoa" className="campo" />}
          </Field>
          <Button type="submit" tone="secondary" disabled={pending} className="sm:mt-[1.875rem]">
            Lançar ajuste
          </Button>
        </form>

        {self ? null : (
          <div className="flex flex-wrap items-start gap-3">
            <Button tone="secondary" size="sm" disabled={pending} onClick={resetPassword}>
              Gerar senha temporária
            </Button>
            {blocked ? (
              <ActionButton url={url} body={{ acao: "desbloquear" }} size="sm">
                Desbloquear conta
              </ActionButton>
            ) : (
              <ActionButton
                url={url}
                body={{ acao: "bloquear" }}
                size="sm"
                tone="danger"
                confirm="A pessoa sai do app na hora e não consegue mais entrar. O saldo fica guardado."
                confirmLabel="Bloquear"
              >
                Bloquear conta
              </ActionButton>
            )}
          </div>
        )}

        {password ? (
          <Notice tone="ok">
            <span className="flex flex-wrap items-center gap-x-2">
              Senha temporária: <strong className="text-lg">{password}</strong>
              <CopyButton value={password} label="senha temporária" />
            </span>
            Passe para a pessoa e peça para ela trocar na página Conta.
          </Notice>
        ) : null}
        {error && !Object.keys(error.fields).length ? <Notice tone="error">{error.message}</Notice> : null}
      </div>
    </details>
  );
}
