import type { PixKeyType } from "@/db/schema";

export const PIX_LABELS: Record<PixKeyType, string> = {
  cpf: "CPF",
  celular: "Celular",
  email: "E-mail",
  aleatoria: "Chave aleatória",
};

const onlyDigits = (value: string) => value.replace(/\D/g, "");

export function normalizeCpf(value: string): string | null {
  const digits = onlyDigits(value);
  if (digits.length !== 11 || /^(\d)\1{10}$/.test(digits)) return null;

  const checkDigit = (length: number) => {
    let sum = 0;
    for (let i = 0; i < length; i += 1) sum += Number(digits[i]) * (length + 1 - i);
    const rest = (sum * 10) % 11;
    return rest === 10 ? 0 : rest;
  };

  return checkDigit(9) === Number(digits[9]) && checkDigit(10) === Number(digits[10])
    ? digits
    : null;
}

export function formatCpf(digits: string): string {
  return digits.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
}

export function maskCpf(digits: string): string {
  return `•••.${digits.slice(3, 6)}.${digits.slice(6, 9)}-••`;
}

type PixResult = { ok: true; key: string } | { ok: false; error: string };

/** Valida e padroniza a chave Pix. A chave do tipo CPF precisa ser o CPF da própria conta. */
export function normalizePixKey(type: PixKeyType, raw: string, ownerCpf: string): PixResult {
  const value = raw.trim();
  switch (type) {
    case "cpf": {
      const cpf = normalizeCpf(value);
      if (!cpf) return { ok: false, error: "Esse CPF não é válido. Confira os números." };
      if (cpf !== ownerCpf) return { ok: false, error: "A chave CPF precisa ser o seu próprio CPF." };
      return { ok: true, key: cpf };
    }
    case "celular": {
      const digits = onlyDigits(value).replace(/^55(?=\d{11}$)/, "");
      return /^[1-9]{2}9\d{8}$/.test(digits)
        ? { ok: true, key: digits }
        : { ok: false, error: "Informe o celular com DDD, por exemplo 11 91234-5678." };
    }
    case "email": {
      const email = value.toLowerCase();
      return email.length <= 77 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)
        ? { ok: true, key: email }
        : { ok: false, error: "Esse e-mail não parece completo." };
    }
    case "aleatoria": {
      const key = value.toLowerCase();
      return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(key)
        ? { ok: true, key }
        : { ok: false, error: "Copie a chave aleatória inteira, com os traços." };
    }
  }
}

export function maskPixKey(type: PixKeyType, key: string): string {
  switch (type) {
    case "cpf":
      return maskCpf(key);
    case "celular":
      return `(${key.slice(0, 2)}) •••••-${key.slice(-4)}`;
    case "email": {
      const [name, domain] = key.split("@");
      return `${name.slice(0, 2)}•••@${domain}`;
    }
    case "aleatoria":
      return `${key.slice(0, 4)}••••${key.slice(-4)}`;
  }
}
