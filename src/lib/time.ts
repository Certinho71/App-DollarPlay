const TIME_ZONE = "America/Sao_Paulo";

const isoDay = new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE });
const fullDate = new Intl.DateTimeFormat("pt-BR", {
  timeZone: TIME_ZONE,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});
const shortDate = new Intl.DateTimeFormat("pt-BR", {
  timeZone: TIME_ZONE,
  day: "2-digit",
  month: "2-digit",
});
const longDate = new Intl.DateTimeFormat("pt-BR", {
  timeZone: TIME_ZONE,
  day: "numeric",
  month: "long",
});
const hourMinute = new Intl.DateTimeFormat("pt-BR", {
  timeZone: TIME_ZONE,
  hour: "2-digit",
  minute: "2-digit",
});

/** Dia corrente em Brasília, no formato AAAA-MM-DD. */
export function dayInBrazil(date: Date = new Date()): string {
  return isoDay.format(date);
}

export const formatDate = (date: Date) => fullDate.format(date);
export const formatShortDate = (date: Date) => shortDate.format(date);
export const formatLongDate = (date: Date) => longDate.format(date);
export const formatTime = (date: Date) => hourMinute.format(date);
export const formatDateTime = (date: Date) => `${fullDate.format(date)} às ${hourMinute.format(date)}`;

/** 30 vira "30 s"; 430 vira "7 min 10 s". */
export function formatDuration(totalSeconds: number): string {
  const seconds = Math.max(0, Math.round(totalSeconds));
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  if (minutes === 0) return `${rest}\u00a0s`;
  if (rest === 0) return `${minutes}\u00a0min`;
  return `${minutes}\u00a0min ${rest}\u00a0s`;
}

/** Relógio do visor: 31000 vira "00:31". */
export function formatClock(ms: number): string {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(seconds / 60);
  return `${String(minutes % 100).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}
