"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button, buttonClass, Field, Notice } from "@/components/ui";
import { api, useSubmit } from "@/lib/api-client";
import { floorToStep, formatUsd, parseUsd, toInputUsd } from "@/lib/money";

export type CampaignValues = {
  tipo: "video" | "site";
  titulo: string;
  anunciante: string;
  descricao: string;
  url: string;
  imagem: string;
  duracao: string;
  preco: string;
  recompensa: string;
  verba: string;
  limite: string;
};

export function CampaignForm({
  id,
  initial,
  sharePercent,
}: {
  id?: string;
  initial: CampaignValues;
  sharePercent: number;
}) {
  const router = useRouter();
  const { pending, error, submit } = useSubmit();
  const [values, setValues] = useState(initial);
  const [rewardTouched, setRewardTouched] = useState(Boolean(id));
  const fields = error?.fields ?? {};

  const set = (key: keyof CampaignValues) => (event: { target: { value: string } }) => {
    const value = event.target.value;
    setValues((current) => {
      const next = { ...current, [key]: value } as CampaignValues;
      if (key === "preco" && !rewardTouched) {
        const price = parseUsd(value);
        next.recompensa = price ? toInputUsd(floorToStep((price * sharePercent) / 100)) : "";
      }
      return next;
    });
    if (key === "recompensa") setRewardTouched(true);
  };

  const price = parseUsd(values.preco) ?? 0;
  const reward = parseUsd(values.recompensa) ?? 0;
  const budget = parseUsd(values.verba) ?? 0;
  const views = price > 0 ? Math.floor(budget / price) : 0;

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const done = await submit(() =>
      api(id ? `/api/admin/campanhas/${id}` : "/api/admin/campanhas", {
        method: id ? "PUT" : "POST",
        body: values,
      }),
    );
    if (done) {
      router.push("/app/admin/tarefas");
      router.refresh();
    }
  }

  const video = values.tipo === "video";
  return (
    <form onSubmit={onSubmit} noValidate className="mt-8 grid max-w-3xl gap-6 sm:grid-cols-2">
      <Field id="tipo" label="Tipo" error={fields.tipo}>
        {(props) => (
          <select {...props} value={values.tipo} onChange={set("tipo")} className="campo">
            <option value="video">Assistir a um vídeo</option>
            <option value="site">Visitar um site</option>
          </select>
        )}
      </Field>
      <Field id="anunciante" label="Anunciante" error={fields.anunciante}>
        {(props) => <input {...props} value={values.anunciante} onChange={set("anunciante")} className="campo" />}
      </Field>
      <div className="sm:col-span-2">
        <Field id="titulo" label="Título da tarefa" error={fields.titulo}>
          {(props) => <input {...props} value={values.titulo} onChange={set("titulo")} className="campo" />}
        </Field>
      </div>
      <div className="sm:col-span-2">
        <Field id="descricao" label="Descrição (opcional)" error={fields.descricao}>
          {(props) => <input {...props} value={values.descricao} onChange={set("descricao")} className="campo" />}
        </Field>
      </div>
      <div className="sm:col-span-2">
        <Field
          id="url"
          label={video ? "Endereço do arquivo de vídeo" : "Endereço do site"}
          hint={
            video
              ? "Link direto para um arquivo MP4 hospedado pelo anunciante. O YouTube não serve: ele proíbe recompensa por visualização."
              : "O site abre em outra aba. Quem anuncia precisa aceitar visitas incentivadas."
          }
          error={fields.url}
        >
          {(props) => (
            <input
              {...props}
              type="url"
              value={values.url}
              onChange={set("url")}
              placeholder="https://"
              className="campo"
            />
          )}
        </Field>
      </div>
      {video ? (
        <div className="sm:col-span-2">
          <Field id="imagem" label="Imagem de capa (opcional)" error={fields.imagem}>
            {(props) => (
              <input
                {...props}
                type="url"
                value={values.imagem}
                onChange={set("imagem")}
                placeholder="https://"
                className="campo"
              />
            )}
          </Field>
        </div>
      ) : null}
      <Field id="duracao" label="Duração em segundos" error={fields.duracao}>
        {(props) => (
          <input {...props} inputMode="numeric" value={values.duracao} onChange={set("duracao")} className="campo num" />
        )}
      </Field>
      <Field id="limite" label="Vezes por dia, por pessoa" error={fields.limite}>
        {(props) => (
          <input {...props} inputMode="numeric" value={values.limite} onChange={set("limite")} className="campo num" />
        )}
      </Field>
      <Field id="preco" label="Anunciante paga por visualização (US$)" error={fields.preco}>
        {(props) => (
          <input
            {...props}
            inputMode="decimal"
            value={values.preco}
            onChange={set("preco")}
            placeholder="0,0100"
            className="campo num"
          />
        )}
      </Field>
      <Field
        id="recompensa"
        label="Pessoa recebe (US$)"
        hint={rewardTouched ? undefined : `Calculado com o repasse de ${sharePercent}%.`}
        error={fields.recompensa}
      >
        {(props) => (
          <input
            {...props}
            inputMode="decimal"
            value={values.recompensa}
            onChange={set("recompensa")}
            placeholder="0,0060"
            className="campo num"
          />
        )}
      </Field>
      <Field id="verba" label="Verba total (US$)" error={fields.verba}>
        {(props) => (
          <input
            {...props}
            inputMode="decimal"
            value={values.verba}
            onChange={set("verba")}
            placeholder="25,00"
            className="campo num"
          />
        )}
      </Field>
      <div className="self-end pb-1">
        {views > 0 && reward > 0 && reward <= price ? (
          <p className="num">
            Dá {views.toLocaleString("pt-BR")} visualizações. Você fica com {formatUsd(price - reward)} em cada uma.
          </p>
        ) : null}
      </div>
      <div className="grid gap-4 sm:col-span-2">
        {error && !Object.keys(fields).length ? <Notice tone="error">{error.message}</Notice> : null}
        <div className="flex flex-wrap gap-x-5 gap-y-3">
          <Button type="submit" disabled={pending}>
            {id ? "Salvar tarefa" : "Publicar tarefa"}
          </Button>
          <Link href="/app/admin/tarefas" className={buttonClass("quiet")}>
            Voltar sem salvar
          </Link>
        </div>
      </div>
    </form>
  );
}
