"use client";

import { useCallback, useState } from "react";

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly data: Record<string, unknown> = {},
  ) {
    super(message);
  }

  get fields(): Record<string, string> {
    return (this.data.fields as Record<string, string> | undefined) ?? {};
  }
}

type Options = { method?: string; body?: unknown; keepalive?: boolean };

export async function api<T = { ok: true }>(url: string, options: Options = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      method: options.method ?? "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(options.body ?? {}),
      keepalive: options.keepalive,
    });
  } catch {
    throw new ApiError("Sem conexão. Confira sua internet e tente de novo.", 0);
  }
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    throw new ApiError(
      typeof data.error === "string" ? data.error : "Algo falhou do nosso lado. Tente de novo em instantes.",
      res.status,
      data,
    );
  }
  return data as T;
}

/** Estado de envio para formulários e botões de ação. */
export function useSubmit() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);

  const submit = useCallback(async <T,>(action: () => Promise<T>): Promise<T | undefined> => {
    setPending(true);
    setError(null);
    try {
      return await action();
    } catch (cause) {
      setError(cause instanceof ApiError ? cause : new ApiError("Algo falhou. Tente de novo.", 0));
      return undefined;
    } finally {
      setPending(false);
    }
  }, []);

  return { pending, error, submit, clear: useCallback(() => setError(null), []) };
}
