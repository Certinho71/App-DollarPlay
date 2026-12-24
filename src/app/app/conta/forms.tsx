"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { PasswordInput } from "@/components/password-input";
import { Button, Field, Notice } from "@/components/ui";
import type { PixKeyType } from "@/db/schema";
import { api, useSubmit } from "@/lib/api-client";
import { PIX_LABELS } from "@/lib/br";

const KEY_FIELD: Record<PixKeyType, { label: string; placeholder: string; inputMode: "numeric" | "tel" | "email" | "text" }> = {
  cpf: { label: "CPF da chave", placeholder: "000.000.000-00", inputMode: "numeric" },
  celular: { label: "Celular com DDD", placeholder: "11 91234-5678", inputMode: "tel" },
  email: { label: "E-mail da chave", placeholder: "voce@exemplo.com.br", inputMode: "email" },
  aleatoria: { label: "Chave aleatória", placeholder: "123e4567-e89b-12d3-a456-426614174000", inputMode: "text" },
};

const typeCpf = (value: string) =>
  value
    .replace(/\D/g, "")
    .slice(0, 11)
    .replace(/(\d{3})(\d)/, "$1.$2")
    .replace(/(\d{3})\.(\d{3})(\d)/, "$1.$2.$3")
    .replace(/(\d{3})\.(\d{3})\.(\d{3})(\d)/, "$1.$2.$3-$4");

type ProfileProps = {
  name: string;
  cpf: string;
  cpfLocked: boolean;
  pixKeyType: PixKeyType;
  pixKey: string;
};

export function ProfileForm(initial: ProfileProps) {
  const router = useRouter();
  const { pending, error, submit, clear } = useSubmit();
  const [cpf, setCpf] = useState(initial.cpf);
  const [type, setType] = useState<PixKeyType>(initial.pixKeyType);
  const [key, setKey] = useState(initial.pixKeyType === "cpf" ? typeCpf(initial.pixKey) : initial.pixKey);
  const [saved, setSaved] = useState(false);
  const field = KEY_FIELD[type];
  const needsPassword = Boolean(error?.data.needsPassword);

  function changeType(next: PixKeyType) {
    setType(next);
    setKey(next === "cpf" ? cpf : "");
    setSaved(false);
    clear();
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaved(false);
    const data = new FormData(event.currentTarget);
    const done = await submit(() =>
      api("/api/conta", {
        method: "PATCH",
        body: {
          nome: data.get("nome"),
          cpf,
          tipoChave: type,
          chave: key,
          senha: (data.get("senha") as string) || undefined,
        },
      }),
    );
    if (done) {
      setSaved(true);
      router.refresh();
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="mt-7 grid gap-5 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <Field id="nome" label="Nome completo" error={error?.fields.nome}>
          {(props) => <input {...props} name="nome" defaultValue={initial.name} autoComplete="name" className="campo" />}
        </Field>
      </div>
      <Field
        id="cpf"
        label="CPF"
        error={error?.fields.cpf}
        hint={initial.cpfLocked ? "Não muda depois do primeiro saque." : undefined}
      >
        {(props) => (
          <input
            {...props}
            value={cpf}
            onChange={(event) => {
              const next = typeCpf(event.target.value);
              if (type === "cpf" && (key === cpf || key === "")) setKey(next);
              setCpf(next);
            }}
            disabled={initial.cpfLocked}
            inputMode="numeric"
            autoComplete="off"
            placeholder="000.000.000-00"
            className="campo num"
          />
        )}
      </Field>
      <Field id="tipoChave" label="Tipo da chave Pix" error={error?.fields.tipoChave}>
        {(props) => (
          <select
            {...props}
            value={type}
            onChange={(event) => changeType(event.target.value as PixKeyType)}
            className="campo"
          >
            {(Object.keys(PIX_LABELS) as PixKeyType[]).map((option) => (
              <option key={option} value={option}>
                {PIX_LABELS[option]}
              </option>
            ))}
          </select>
        )}
      </Field>
      <div className="sm:col-span-2">
        <Field id="chave" label={field.label} error={error?.fields.chave}>
          {(props) => (
            <input
              {...props}
              value={key}
              onChange={(event) => setKey(type === "cpf" ? typeCpf(event.target.value) : event.target.value)}
              inputMode={field.inputMode}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              placeholder={field.placeholder}
              className="campo num"
            />
          )}
        </Field>
      </div>
      {needsPassword ? (
        <div className="sm:col-span-2">
          <Field id="senha-pix" label="Senha atual" error={error?.fields.senha}>
            {(props) => <PasswordInput {...props} name="senha" autoComplete="current-password" autoFocus />}
          </Field>
        </div>
      ) : null}
      <div className="grid gap-4 sm:col-span-2">
        {error && !Object.keys(error.fields).length ? <Notice tone="error">{error.message}</Notice> : null}
        {saved ? <Notice tone="ok">Dados salvos.</Notice> : null}
        <Button type="submit" disabled={pending} className="justify-self-start">
          Salvar dados
        </Button>
      </div>
    </form>
  );
}

export function PasswordForm() {
  const { pending, error, submit } = useSubmit();
  const [saved, setSaved] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaved(false);
    const form = event.currentTarget;
    const data = new FormData(form);
    const done = await submit(() =>
      api("/api/conta/senha", { body: { atual: data.get("atual"), nova: data.get("nova") } }),
    );
    if (done) {
      setSaved(true);
      form.reset();
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="mt-5 grid gap-5">
      <Field id="atual" label="Senha atual" error={error?.fields.atual}>
        {(props) => <PasswordInput {...props} name="atual" autoComplete="current-password" />}
      </Field>
      <Field id="nova" label="Senha nova" hint="Pelo menos 8 caracteres." error={error?.fields.nova}>
        {(props) => <PasswordInput {...props} name="nova" autoComplete="new-password" />}
      </Field>
      {error && !Object.keys(error.fields).length ? <Notice tone="error">{error.message}</Notice> : null}
      {saved ? <Notice tone="ok">Senha trocada. Os outros aparelhos foram desconectados.</Notice> : null}
      <Button type="submit" tone="secondary" disabled={pending} className="justify-self-start">
        Trocar senha
      </Button>
    </form>
  );
}

export function DeleteAccount() {
  const router = useRouter();
  const { pending, error, submit } = useSubmit();

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const done = await submit(() => api("/api/conta", { method: "DELETE", body: { senha: data.get("senha") } }));
    if (done) {
      router.replace("/");
      router.refresh();
    }
  }

  return (
    <details className="mt-8 border-t border-carbono/20 pt-5">
      <summary className="font-semibold text-erro">Excluir conta</summary>
      <form onSubmit={onSubmit} noValidate className="mt-4 grid gap-5">
        <p>Seus dados saem do cadastro e o saldo que restar é perdido. Saque antes, se puder.</p>
        <Field id="senha-exclusao" label="Senha atual" error={error?.fields.senha}>
          {(props) => <PasswordInput {...props} name="senha" autoComplete="current-password" />}
        </Field>
        {error && !Object.keys(error.fields).length ? <Notice tone="error">{error.message}</Notice> : null}
        <Button type="submit" tone="danger" disabled={pending} className="justify-self-start">
          Excluir minha conta
        </Button>
      </form>
    </details>
  );
}
