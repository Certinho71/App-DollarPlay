import "server-only";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { campaigns, settings } from "@/db/schema";

const still = (path: string) =>
  `https://images.pexels.com/videos/${path}?auto=compress&cs=tinysrgb&fit=crop&h=540&w=960`;
const clip = (id: number, file: string) => `https://videos.pexels.com/video-files/${id}/${id}-${file}.mp4`;

/**
 * Tarefas de exemplo do modo de teste. Os sites e vídeos existem, mas nenhum deles
 * é anunciante: por isso o nome começa com "Exemplo" e o saldo gerado é fictício.
 */
const SAMPLES = [
  {
    seedKey: "video-taxi-japao",
    kind: "video" as const,
    title: "Táxis nas ruas do Japão",
    advertiser: "Exemplo: Pexels",
    description: "Trânsito em um cruzamento movimentado. Vídeo de Tianwang Xiao.",
    url: clip(3360907, "sd_640_360_30fps"),
    posterUrl: still("3360907/free-video-3360907.jpg"),
    durationSeconds: 30,
    priceMicros: 10_000,
    rewardMicros: 6_000,
  },
  {
    seedKey: "video-nova-york",
    kind: "video" as const,
    title: "Uma avenida de Nova York à noite",
    advertiser: "Exemplo: Pexels",
    description: "Carros e vapor subindo do asfalto. Vídeo de Pablo Diaz.",
    url: clip(6755998, "sd_640_360_30fps"),
    posterUrl: still("6755998/new-york-streets-6755998.jpeg"),
    durationSeconds: 30,
    priceMicros: 10_000,
    rewardMicros: 6_000,
  },
  {
    seedKey: "video-asa-aviao",
    kind: "video" as const,
    title: "O voo visto da janela",
    advertiser: "Exemplo: Pexels",
    description: "A asa do avião sobre as nuvens. Vídeo de Camilo Carrò.",
    url: clip(6472910, "sd_960_540_24fps"),
    posterUrl: still("6472910/airplane-airplane-window-sky-6472910.jpeg"),
    durationSeconds: 30,
    priceMicros: 9_000,
    rewardMicros: 5_400,
  },
  {
    seedKey: "video-corrida",
    kind: "video" as const,
    title: "Corrida ao ar livre",
    advertiser: "Exemplo: Pexels",
    description: "Um treino filmado na altura do chão. Vídeo de KoolShooters.",
    url: clip(8520593, "sd_960_394_25fps"),
    posterUrl: still("8520593/achievement-active-active-life-active-wear-8520593.jpeg"),
    durationSeconds: 20,
    priceMicros: 6_500,
    rewardMicros: 3_900,
  },
  {
    seedKey: "video-cafe-servido",
    kind: "video" as const,
    title: "Café servido na xícara",
    advertiser: "Exemplo: Pexels",
    description: "Da jarra para a xícara, sem pressa. Vídeo de Gustavo Fring.",
    url: clip(5101693, "sd_960_540_30fps"),
    posterUrl: still("5101693/pexels-photo-5101693.jpeg"),
    durationSeconds: 15,
    priceMicros: 5_000,
    rewardMicros: 3_000,
  },
  {
    seedKey: "video-cafe-coado",
    kind: "video" as const,
    title: "Preparo de um café coado",
    advertiser: "Exemplo: Pexels",
    description: "O pó indo para o filtro antes da água. Vídeo de Kelly.",
    url: clip(2853791, "sd_960_540_24fps"),
    posterUrl: still("2853791/free-video-2853791.jpg"),
    durationSeconds: 15,
    priceMicros: 5_000,
    rewardMicros: 3_000,
  },
  {
    seedKey: "site-taximetro",
    kind: "site" as const,
    title: "Como funciona um taxímetro",
    advertiser: "Exemplo: Wikipédia",
    description: "Artigo sobre a história e o funcionamento do aparelho.",
    url: "https://pt.wikipedia.org/wiki/Tax%C3%ADmetro",
    posterUrl: null,
    durationSeconds: 20,
    priceMicros: 5_000,
    rewardMicros: 3_000,
  },
  {
    seedKey: "site-nasa",
    kind: "site" as const,
    title: "Imagem astronômica do dia",
    advertiser: "Exemplo: NASA",
    description: "Uma foto do espaço por dia, com explicação de astrônomos.",
    url: "https://apod.nasa.gov/apod/astropix.html",
    posterUrl: null,
    durationSeconds: 20,
    priceMicros: 5_000,
    rewardMicros: 3_000,
  },
  {
    seedKey: "site-arquivo",
    kind: "site" as const,
    title: "Acervo de filmes do Internet Archive",
    advertiser: "Exemplo: Internet Archive",
    description: "Filmes, cinejornais e desenhos antigos para ver de graça.",
    url: "https://archive.org/details/movies",
    posterUrl: null,
    durationSeconds: 20,
    priceMicros: 5_000,
    rewardMicros: 3_000,
  },
  {
    seedKey: "site-banco-central",
    kind: "site" as const,
    title: "Conversor de moedas do Banco Central",
    advertiser: "Exemplo: Banco Central do Brasil",
    description: "A mesma fonte de cotação usada nos saques daqui.",
    url: "https://www.bcb.gov.br/conversao",
    posterUrl: null,
    durationSeconds: 15,
    priceMicros: 4_000,
    rewardMicros: 2_400,
  },
];

/** Cria as configurações e as tarefas de exemplo uma única vez. */
export async function ensureSeed() {
  await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(7302026)`);
    const [row] = await tx.select().from(settings).where(eq(settings.id, 1));
    if (row?.seededAt) return;

    await tx
      .insert(campaigns)
      .values(
        SAMPLES.map((sample) => ({
          ...sample,
          mode: "test" as const,
          budgetMicros: 25_000_000,
          dailyLimit: 2,
        })),
      )
      .onConflictDoNothing();

    const seededAt = new Date();
    await tx
      .insert(settings)
      .values({ id: 1, seededAt })
      .onConflictDoUpdate({ target: settings.id, set: { seededAt } });
  });
}
