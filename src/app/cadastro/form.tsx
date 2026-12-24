"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { FormEvent } from "react";
import { PasswordInput } from "@/components/password-input";
import { Button, Field, Notice } from "@/components/ui";
import { api, useSubmit } from "@/lib/api-client";

export function SignupForm() {
  const router = useRouter();
  const { pending, error, submit } = useSubmit();

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const done = await submit(() =>
      api("/api/auth/cadastro", {
        body: {
          nome: data.get("nome"),
          email: data.get("email"),
          senha: data.get("senha"),
          aceite: data.get("aceite") === "on",
        },
      }),
    );
    if (done) router.replace("/app");
  }

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-5">
      {error && !Object.keys(error.fields).length ? <Notice tone="error">{error.message}</Notice> : null}
      <Field id="nome" label="Nome completo" error={error?.fields.nome}>
        {(props) => <input {...props} name="nome" autoComplete="name" className="campo" />}
      </Field>
      <Field id="email" label="E-mail" error={error?.fields.email}>
        {(props) => (
          <input {...props} name="email" type="email" autoComplete="email" inputMode="email" className="campo" />
        )}
      </Field>
      <Field id="senha" label="Senha" hint="Pelo menos 8 caracteres." error={error?.fields.senha}>
        {(props) => <PasswordInput {...props} name="senha" autoComplete="new-password" />}
      </Field>
      <div>
        <label className="grid cursor-pointer grid-cols-[1.4rem_1fr] items-start gap-3">
          <input
            type="checkbox"
            name="aceite"
            className="mt-1 size-5 accent-carbono"
            aria-invalid={Boolean(error?.fields.aceite)}
            aria-describedby={error?.fields.aceite ? "aceite-erro" : undefined}
          />
          <span>
            Tenho 18 anos ou mais e aceito as{" "}
            <Link href="/regras" target="_blank" className="font-semibold underline underline-offset-4">
              regras e a política de privacidade
            </Link>
            .
          </span>
        </label>
        {error?.fields.aceite ? (
          <p id="aceite-erro" className="mt-1.5 text-sm font-medium text-erro">
            {error.fields.aceite}
          </p>
        ) : null}
      </div>
      <Button type="submit" disabled={pending}>
        {pending ? "Criando conta" : "Criar conta"}
      </Button>
    </form>
  );
}
