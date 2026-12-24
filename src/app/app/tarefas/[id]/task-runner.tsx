"use client";

import {
  ArrowSquareOutIcon,
  PauseIcon,
  PlayIcon,
  SpeakerHighIcon,
  SpeakerSlashIcon,
} from "@phosphor-icons/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Receipt } from "@/components/receipt";
import { Taximeter, type MeterState } from "@/components/taximeter";
import { Button, buttonClass, Notice } from "@/components/ui";
import { api, ApiError } from "@/lib/api-client";
import { formatBrl, formatUsd } from "@/lib/money";
import type { TaskCard } from "@/lib/tasks";
import { formatDateTime, formatDuration } from "@/lib/time";

type Phase =
  | "idle"
  | "starting"
  | "running"
  | "paused"
  | "checking"
  | "confirm"
  | "receipt"
  | "ended";

type Challenge = { prompt: string; options: number[] };
type Completion = { rewardMicros: number; availableMicros: number; completedAt: string };

const METER: Record<Phase, MeterState> = {
  idle: "livre",
  starting: "livre",
  running: "rodando",
  paused: "pausado",
  checking: "receber",
  confirm: "receber",
  receipt: "livre",
  ended: "livre",
};

const BEAT_EVERY_MS = 2_000;
const TOLERANCE_MS = 1_000;

type Props = {
  task: TaskCard;
  /** Motivo para a tarefa não poder ser feita agora, ou null. */
  closed: string | null;
  rate: number | null;
  next: { id: string; title: string } | null;
};

export function TaskRunner({ task, closed, rate, next }: Props) {
  const router = useRouter();
  const isVideo = task.kind === "video";
  const durationMs = task.durationSeconds * 1000;

  const [phase, setPhaseState] = useState<Phase>("idle");
  const [ms, setMs] = useState(0);
  const [message, setMessage] = useState<string | null>(null);
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [completion, setCompletion] = useState<Completion | null>(null);
  const [sending, setSending] = useState(false);
  const [muted, setMuted] = useState(false);

  const video = useRef<HTMLVideoElement>(null);
  const phaseRef = useRef<Phase>("idle");
  const session = useRef<string | null>(null);
  const clock = useRef({ base: 0, since: 0, running: false });
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const leftAt = useRef(0);
  const seenHidden = useRef(false);

  const setPhase = useCallback((value: Phase) => {
    phaseRef.current = value;
    setPhaseState(value);
  }, []);

  /* Relógio local. O servidor mede o tempo por conta própria; este só alimenta o visor. */
  const readClock = useCallback(() => {
    const { base, since, running } = clock.current;
    return Math.min(durationMs, base + (running ? performance.now() - since : 0));
  }, [durationMs]);

  const startClock = useCallback(() => {
    clock.current = { base: readClock(), since: performance.now(), running: true };
  }, [readClock]);

  const stopClock = useCallback(
    (at?: number) => {
      const base = at ?? readClock();
      clock.current = { base, since: 0, running: false };
      setMs(base);
    },
    [readClock],
  );

  /* Os avisos ao servidor seguem em fila, na ordem em que aconteceram. */
  const enqueue = useCallback(<T,>(action: () => Promise<T>): Promise<T> => {
    const result = queue.current.then(action);
    queue.current = result.catch(() => undefined);
    return result;
  }, []);

  const signal = useCallback(
    (running: boolean, keepalive = false) =>
      enqueue(async () =>
        session.current
          ? api<{ watchedMs: number }>(`/api/sessoes/${session.current}/sinal`, {
              body: { rodando: running },
              keepalive,
            })
          : null,
      ),
    [enqueue],
  );

  const fail = useCallback(
    (cause: unknown) => {
      const error = cause instanceof ApiError ? cause : new ApiError("Algo falhou. Tente de novo.", 0);
      stopClock();
      setMessage(error.message);
      if (error.data.ended) setPhase("ended");
      else if (session.current) setPhase("paused");
      else setPhase(error.status === 0 || error.status >= 500 ? "idle" : "ended");
      video.current?.pause();
    },
    [setPhase, stopClock],
  );

  const run = useCallback(() => {
    if (!session.current) return;
    startClock();
    setMessage(null);
    setPhase("running");
    signal(true).catch(fail);
  }, [fail, setPhase, signal, startClock]);

  const halt = useCallback(
    (reason: string) => {
      if (phaseRef.current !== "running") return;
      stopClock();
      setMessage(reason);
      setPhase("paused");
      signal(false).catch(fail);
    },
    [fail, setPhase, signal, stopClock],
  );

  const askForMore = useCallback(
    (watchedMs: number) => {
      stopClock(watchedMs);
      setMessage(`Faltam ${formatDuration(Math.ceil((durationMs - watchedMs) / 1000))} com o site aberto.`);
      setPhase("paused");
    },
    [durationMs, setPhase, stopClock],
  );

  const finish = useCallback(async () => {
    stopClock();
    setPhase("checking");
    video.current?.pause();
    try {
      const result = await enqueue(() =>
        api<{ watchedMs: number; challenge: Challenge | null }>(`/api/sessoes/${session.current}/desafio`),
      );
      if (result.challenge) {
        stopClock(durationMs);
        setMessage(null);
        setChallenge(result.challenge);
        setPhase("confirm");
      } else if (isVideo) {
        // O servidor contou menos tempo que o aparelho: o vídeo continua de onde parou.
        stopClock(result.watchedMs);
        await video.current?.play();
      } else {
        askForMore(result.watchedMs);
      }
    } catch (cause) {
      fail(cause);
    }
  }, [askForMore, durationMs, enqueue, fail, isVideo, setPhase, stopClock]);

  const returnFromSite = useCallback(async () => {
    stopClock();
    setPhase("checking");
    try {
      const result = await signal(false);
      if (!result) return;
      if (result.watchedMs >= durationMs - TOLERANCE_MS) await finish();
      else askForMore(result.watchedMs);
    } catch (cause) {
      fail(cause);
    }
  }, [askForMore, durationMs, fail, finish, setPhase, signal, stopClock]);

  /* Visor */
  useEffect(() => {
    const timer = setInterval(() => {
      if (!clock.current.running) return;
      const value = readClock();
      setMs(value);
      if (isVideo && value >= durationMs && phaseRef.current === "running") void finish();
    }, 100);
    return () => clearInterval(timer);
  }, [durationMs, finish, isVideo, readClock]);

  /* Vídeo: avisa o servidor de tempos em tempos e para quando a aba sai da tela. */
  useEffect(() => {
    if (!isVideo) return;
    const onVisibility = () => {
      if (document.hidden) video.current?.pause();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [isVideo]);

  useEffect(() => {
    if (!isVideo || phase !== "running") return;
    const timer = setInterval(() => {
      signal(true)
        .then((result) => {
          if (result && clock.current.running && Math.abs(result.watchedMs - readClock()) > 1_500) {
            clock.current = { base: result.watchedMs, since: performance.now(), running: true };
          }
        })
        .catch(fail);
    }, BEAT_EVERY_MS);
    return () => clearInterval(timer);
  }, [fail, isVideo, phase, readClock, signal]);

  /* Site: o relógio anda enquanto a pessoa está na outra aba e para quando ela volta. */
  useEffect(() => {
    if (isVideo || phase !== "running") return;
    const title = document.title;
    const timer = setInterval(() => {
      if (document.hidden) seenHidden.current = true;
      const away = document.hidden || (!seenHidden.current && !document.hasFocus());
      const left = Math.ceil((durationMs - readClock()) / 1000);
      document.title = left > 0 ? `${left} s | Trocado` : "Pode voltar | Trocado";
      if (!away && performance.now() - leftAt.current > 1_500) {
        clearInterval(timer);
        void returnFromSite();
      }
    }, 300);
    return () => {
      clearInterval(timer);
      document.title = title;
    };
  }, [durationMs, isVideo, phase, readClock, returnFromSite]);

  /* Sair da página para o relógio. */
  useEffect(
    () => () => {
      if (phaseRef.current === "running") signal(false, true).catch(() => undefined);
    },
    [signal],
  );

  async function playVideo() {
    const player = video.current;
    if (!player) return;
    setMessage(null);

    // O play precisa acontecer dentro do toque para o navegador liberar o som.
    const playing = player.play().catch(() => {
      player.muted = true;
      setMuted(true);
      return player.play().catch(() => undefined);
    });
    if (session.current) return;

    setPhase("starting");
    try {
      const { sessionId } = await enqueue(() =>
        api<{ sessionId: string }>(`/api/tarefas/${task.id}/iniciar`, { body: { rodando: false } }),
      );
      session.current = sessionId;
      await playing;
      if (!player.paused && player.readyState >= 3) run();
    } catch (cause) {
      fail(cause);
    }
  }

  function openSite() {
    leftAt.current = performance.now();
    seenHidden.current = false;
    setMessage(null);
    startClock();
    setPhase("running");
    if (session.current) {
      signal(true, true).catch(fail);
      return;
    }
    enqueue(async () => {
      const { sessionId } = await api<{ sessionId: string }>(`/api/tarefas/${task.id}/iniciar`, {
        body: { rodando: true },
        keepalive: true,
      });
      session.current = sessionId;
    }).catch(fail);
  }

  async function answer(option: number) {
    setSending(true);
    setMessage(null);
    try {
      const result = await api<Completion>(`/api/sessoes/${session.current}/concluir`, {
        body: { resposta: option },
      });
      setCompletion(result);
      setPhase("receipt");
      router.refresh();
    } catch (cause) {
      const error = cause instanceof ApiError ? cause : new ApiError("Algo falhou. Tente de novo.", 0);
      setMessage(error.message);
      if (error.data.ended) setPhase("ended");
      else if (error.data.challenge) setChallenge(error.data.challenge as Challenge);
    } finally {
      setSending(false);
    }
  }

  /* No celular, a confirmação e o recibo ficam abaixo do aparelho: a página rola até eles. */
  const outcome = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (phase === "confirm" || phase === "receipt" || phase === "ended") {
      outcome.current?.scrollIntoView({ block: "nearest" });
    }
  }, [phase]);

  const micros = task.rewardMicros * (ms / durationMs);
  const complete = ms >= durationMs;
  const locked = closed !== null && phase === "idle";
  // Nos sites, as instruções ficam ao lado do botão de abrir, que é onde a pessoa está olhando.
  const hintInPanel = !isVideo && !locked && (phase === "idle" || phase === "running" || phase === "paused");
  const hint =
    phase === "idle"
      ? (message ??
        (isVideo
          ? "O relógio anda enquanto o vídeo toca na sua tela."
          : `O site abre em outra aba. Fique nele por ${formatDuration(task.durationSeconds)} e volte para receber.`))
      : phase === "starting"
        ? "Preparando o vídeo."
        : phase === "running"
          ? complete
            ? "Tempo completo. Volte para receber."
            : isVideo
              ? "Rodando. Deixe o vídeo na tela até o fim."
              : "Rodando. O relógio conta enquanto você está no site."
          : phase === "paused"
            ? (message ?? "Relógio parado.")
            : phase === "checking"
              ? "Conferindo o tempo."
              : null;

  return (
    <>
      <div className="mt-4 flex flex-wrap items-end justify-between gap-x-8 gap-y-3 sm:mt-5">
        <div>
          <h1 className="text-2xl sm:text-4xl">{task.title}</h1>
          <p className="mt-1.5 text-carbono-medio">{task.advertiser}</p>
        </div>
        <p className="num text-lg">
          <strong className="largo font-extrabold">{formatUsd(task.rewardMicros)}</strong> por{" "}
          {formatDuration(task.durationSeconds)}
        </p>
      </div>

      <div className="mt-5 grid items-start gap-5 sm:mt-7 lg:grid-cols-[minmax(0,1fr)_24rem] lg:gap-8">
        <div>
          {isVideo ? (
            <div className="relative aspect-video overflow-hidden rounded-caixa bg-vidro">
              <video
                ref={video}
                src={task.url}
                poster={task.posterUrl ?? undefined}
                playsInline
                loop
                muted={muted}
                preload="metadata"
                disablePictureInPicture
                className="size-full object-cover"
                onPlaying={() => {
                  if (["starting", "paused", "checking"].includes(phaseRef.current)) run();
                }}
                onPause={() => halt("Vídeo pausado. O relógio volta quando você continuar.")}
                onWaiting={() => halt("O vídeo está carregando. O relógio espera por ele.")}
                onRateChange={(event) => {
                  if (event.currentTarget.playbackRate !== 1) event.currentTarget.playbackRate = 1;
                }}
                onError={() => {
                  if (phaseRef.current !== "idle") fail(new ApiError("O vídeo não carregou. Tente outra tarefa.", 0));
                }}
              />
              {(phase === "idle" || phase === "paused") && !locked ? (
                <button
                  type="button"
                  onClick={playVideo}
                  className="absolute inset-0 grid place-items-center bg-vidro/35 text-white transition-colors hover:bg-vidro/25"
                >
                  <span className="flex items-center gap-3 rounded-caixa bg-carbono py-3.5 pr-6 pl-5 text-lg font-bold">
                    <PlayIcon size={24} weight="fill" aria-hidden="true" />
                    {phase === "idle" ? "Começar" : "Continuar"}
                  </span>
                </button>
              ) : null}
              {phase === "running" || phase === "starting" ? (
                <div className="absolute inset-x-3 bottom-3 flex justify-between">
                  <PlayerButton label="Pausar" onClick={() => video.current?.pause()}>
                    <PauseIcon size={22} weight="fill" aria-hidden="true" />
                  </PlayerButton>
                  <PlayerButton label={muted ? "Ligar o som" : "Tirar o som"} onClick={() => setMuted(!muted)}>
                    {muted ? (
                      <SpeakerSlashIcon size={22} weight="bold" aria-hidden="true" />
                    ) : (
                      <SpeakerHighIcon size={22} weight="bold" aria-hidden="true" />
                    )}
                  </PlayerButton>
                </div>
              ) : null}
            </div>
          ) : (
            <div
              className={`grid min-h-64 content-center justify-items-start gap-5 rounded-caixa bg-via p-6 sm:min-h-96 sm:p-10 ${
                hintInPanel || locked ? "" : "max-lg:hidden"
              }`}
            >
              <div>
                <p className="largo max-w-full text-[clamp(1.4rem,4.6vw,2.75rem)] leading-tight font-extrabold break-words">
                  {new URL(task.url).hostname.replace(/^www\./, "")}
                </p>
                <p className="mt-2 max-w-[46ch]">{task.description}</p>
              </div>
              {hintInPanel ? (
                <>
                  <a
                    href={task.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={openSite}
                    className={buttonClass()}
                  >
                    <ArrowSquareOutIcon size={20} weight="bold" aria-hidden="true" />
                    {phase === "idle" ? "Abrir site" : "Voltar ao site"}
                  </a>
                  <p aria-live="polite" className={`max-w-[46ch] ${message ? "font-semibold" : ""}`}>
                    {hint}
                  </p>
                </>
              ) : null}
            </div>
          )}
          {isVideo && task.description ? <p className="mt-3 max-w-[62ch]">{task.description}</p> : null}
        </div>

        <div className="grid gap-4">
          <Taximeter
            micros={micros}
            elapsedMs={ms}
            rate={rate}
            state={METER[phase]}
            progress={ms / durationMs}
          />

          <div ref={outcome} aria-live="polite" className="grid scroll-mb-24 gap-4 lg:scroll-mb-6">
            {locked ? <Notice>{closed}</Notice> : null}
            {phase === "ended" ? <Notice tone="error">{message ?? "Esta tarefa foi encerrada."}</Notice> : null}
            {hint && !hintInPanel && !locked ? (
              message ? (
                <Notice tone={phase === "idle" ? "error" : "info"}>{hint}</Notice>
              ) : (
                <p>{hint}</p>
              )
            ) : null}

            {phase === "confirm" && challenge ? (
              <section className="rounded-caixa bg-folha p-5 shadow-[0_16px_30px_-24px_rgb(17_27_74/0.65)]">
                <h2 className="text-lg">Confirme que é você</h2>
                <p className="mt-2">
                  Toque no número <strong className="font-bold">{challenge.prompt}</strong>.
                </p>
                {message ? <p className="mt-2 font-medium text-erro">{message}</p> : null}
                <div className="mt-4 grid grid-cols-2 gap-2.5">
                  {challenge.options.map((option) => (
                    <button
                      key={option}
                      type="button"
                      disabled={sending}
                      onClick={() => answer(option)}
                      className="largo num min-h-16 rounded-controle border-[1.5px] border-carbono text-2xl font-extrabold transition-colors hover:bg-carbono hover:text-white active:translate-y-px disabled:opacity-60"
                    >
                      {option}
                    </button>
                  ))}
                </div>
              </section>
            ) : null}

            {phase === "receipt" && completion ? (
              <div className="saida-do-recibo -mt-5">
                <div className="imprimindo px-3 pt-1 pb-5">
                  <Receipt
                    title="Caiu no saldo"
                    rows={[
                      { label: "Tarefa", value: task.title },
                      { label: "Tempo", value: formatDuration(task.durationSeconds) },
                      { label: "Data", value: formatDateTime(new Date(completion.completedAt)) },
                      ...(rate
                        ? [
                            {
                              label: "Em reais",
                              value: formatBrl(Math.round((completion.rewardMicros * rate) / 10_000)),
                            },
                          ]
                        : []),
                      { label: "Você recebeu", value: formatUsd(completion.rewardMicros), strong: true },
                      { label: "Saldo", value: formatUsd(completion.availableMicros) },
                    ]}
                  />
                </div>
              </div>
            ) : null}

            {phase === "receipt" || phase === "ended" || locked ? (
              <NextStep next={next} currentId={task.id} />
            ) : null}
          </div>
        </div>
      </div>
    </>
  );
}

function NextStep({ next, currentId }: { next: Props["next"]; currentId: string }) {
  if (!next) {
    return (
      <Link href="/app/carteira" className={buttonClass()}>
        Ver carteira
      </Link>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
      {next.id === currentId ? (
        <Button onClick={() => window.location.reload()}>Fazer de novo</Button>
      ) : (
        <Link href={`/app/tarefas/${next.id}`} className={buttonClass()}>
          Próxima tarefa
        </Link>
      )}
      <Link href="/app/carteira" className={buttonClass("quiet")}>
        Ver carteira
      </Link>
    </div>
  );
}

function PlayerButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="grid size-12 place-items-center rounded-controle bg-vidro/80 text-white transition-colors hover:bg-vidro focus-visible:outline-white"
    >
      {children}
    </button>
  );
}
