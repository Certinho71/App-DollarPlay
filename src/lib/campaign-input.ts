import "server-only";
import { z } from "zod";
import { MICROS_STEP, parseUsd } from "./money";

const httpsUrl = (message: string) =>
  z
    .string()
    .trim()
    .refine((value) => {
      try {
        return new URL(value).protocol === "https:";
      } catch {
        return false;
      }
    }, message);

const isYouTube = (value: string) =>
  /(^|\.)(youtube\.com|youtu\.be|youtube-nocookie\.com)$/.test(new URL(value).hostname);

const money = z.string().transform((text, ctx) => {
  const micros = parseUsd(text);
  if (micros === null || micros < MICROS_STEP || micros % MICROS_STEP !== 0) {
    ctx.addIssue({ code: "custom", message: "Digite um valor em dólar, por exemplo 0,0100." });
    return z.NEVER;
  }
  return micros;
});

export const campaignSchema = z
  .object({
    tipo: z.enum(["video", "site"], "Escolha entre vídeo e site."),
    titulo: z.string().trim().min(3, "Dê um título à tarefa.").max(90, "Use até 90 caracteres."),
    anunciante: z.string().trim().min(2, "Informe quem paga pela tarefa.").max(80, "Use até 80 caracteres."),
    descricao: z.string().trim().max(200, "Use até 200 caracteres.").default(""),
    url: httpsUrl("Use um endereço completo, começando com https://."),
    imagem: z.union([z.literal(""), httpsUrl("Use um endereço completo, começando com https://.")]).default(""),
    duracao: z.coerce
      .number("Informe a duração em segundos.")
      .int("Use segundos inteiros.")
      .min(5, "O mínimo é 5 segundos.")
      .max(600, "O máximo é 600 segundos."),
    preco: money,
    recompensa: money,
    verba: money,
    limite: z.coerce
      .number("Informe quantas vezes por dia.")
      .int("Use um número inteiro.")
      .min(1, "O mínimo é 1.")
      .max(50, "O máximo é 50."),
  })
  .superRefine((data, ctx) => {
    if (isYouTube(data.url)) {
      ctx.addIssue({
        code: "custom",
        path: ["url"],
        message: "O YouTube proíbe dar recompensa por visualização. Use um vídeo hospedado pelo anunciante.",
      });
    }
    if (data.recompensa > data.preco) {
      ctx.addIssue({
        code: "custom",
        path: ["recompensa"],
        message: "A recompensa não pode ser maior do que o anunciante paga.",
      });
    }
    if (data.verba < data.preco) {
      ctx.addIssue({
        code: "custom",
        path: ["verba"],
        message: "A verba precisa cobrir pelo menos uma visualização.",
      });
    }
  });

export const toCampaignRow = (data: z.infer<typeof campaignSchema>) => ({
  kind: data.tipo,
  title: data.titulo,
  advertiser: data.anunciante,
  description: data.descricao,
  url: data.url,
  posterUrl: data.imagem || null,
  durationSeconds: data.duracao,
  priceMicros: data.preco,
  rewardMicros: data.recompensa,
  budgetMicros: data.verba,
  dailyLimit: data.limite,
});
