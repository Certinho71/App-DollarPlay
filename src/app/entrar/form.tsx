"use client";

import { useRouter } from "next/navigation";
import type { FormEvent } from "react";
import { PasswordInput } from "@/components/password-input";
import { Button, Field, Notice } from "@/components/ui";
import { api, useSubmit } from "@/lib/api-client";

export function LoginForm({ returnTo }: { returnTo: string }) {
  const router = useRouter();
  const { pending, error, submit } = useSubmit();

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const done = await submit(() =>
      api("/api/auth/entrar", { body: { email: data.get("email"), senha: data.get("senha") } }),
    );
    if (done) router.replace(returnTo);
  }

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-5">
      {error && !Object.keys(error.fields).length ? <Notice tone="error">{error.message}</Notice> : null}
      <Field id="email" label="E-mail" error={error?.fields.email}>
        {(props) => (
          <input {...props} name="email" type="email" autoComplete="email" inputMode="email" className="campo" />
        )}
      </Field>
      <Field id="senha" label="Senha" error={error?.fields.senha}>
        {(props) => <PasswordInput {...props} name="senha" autoComplete="current-password" />}
      </Field>
      <Button type="submit" disabled={pending}>
        {pending ? "Entrando" : "Entrar"}
      </Button>
    </form>
  );
}
