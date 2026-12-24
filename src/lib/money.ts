export const MICROS_PER_USD = 1_000_000;

/** Menor fração exibida: US$ 0,0001. Créditos são sempre múltiplos dela. */
export const MICROS_STEP = 100;

const twoDigits = new Intl.NumberFormat("pt-BR", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const fourDigits = new Intl.NumberFormat("pt-BR", {
  minimumFractionDigits: 4,
  maximumFractionDigits: 4,
});

const MINUS = "\u2212";
const NBSP = "\u00a0";

export function formatUsd(micros: number, digits: 2 | 4 = 4): string {
  const value = Math.abs(micros) / MICROS_PER_USD;
  const text = (digits === 2 ? twoDigits : fourDigits).format(value);
  return `${micros < 0 ? MINUS : ""}US$${NBSP}${text}`;
}

export function formatBrl(cents: number): string {
  return `${cents < 0 ? MINUS : ""}R$${NBSP}${twoDigits.format(Math.abs(cents) / 100)}`;
}

export function formatRate(rate: number): string {
  return `R$${NBSP}${fourDigits.format(rate)}`;
}

/** Converte dólar em real, arredondando para baixo no centavo. */
export function usdToBrlCents(micros: number, rate: number): number {
  const rateE4 = Math.round(rate * 10_000);
  return Math.floor((micros * rateE4) / 100_000_000);
}

/**
 * Lê um valor digitado no padrão brasileiro ("1,50", "1.250,00") ou com ponto ("0.006").
 * Devolve milionésimos, ou null se o texto não for um valor.
 */
export function parseUsd(input: string): number | null {
  const text = input.replace(/US\$|R\$|\s/g, "");
  if (!text) return null;

  let normalized: string;
  if (/^\d{1,3}(\.\d{3})*,\d+$|^\d+,\d+$/.test(text)) {
    normalized = text.replace(/\./g, "").replace(",", ".");
  } else if (/^[1-9]\d{0,2}(\.\d{3})+$/.test(text)) {
    normalized = text.replace(/\./g, "");
  } else if (/^\d+(\.\d+)?$/.test(text)) {
    normalized = text;
  } else {
    return null;
  }

  const value = Number(normalized);
  return Number.isFinite(value) ? Math.round(value * MICROS_PER_USD) : null;
}

/** Texto para preencher campos de valor: 1500000 vira "1,50". */
export function toInputUsd(micros: number): string {
  const digits = micros % 10_000 === 0 ? twoDigits : fourDigits;
  return digits.format(micros / MICROS_PER_USD).replace(/\./g, "");
}

export function floorToStep(micros: number): number {
  return Math.floor(micros / MICROS_STEP) * MICROS_STEP;
}
