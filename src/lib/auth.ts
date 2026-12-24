import "server-only";
import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { and, eq, gt, lt } from "drizzle-orm";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { cache } from "react";
import { db } from "@/db";
import { authSessions, users, type User } from "@/db/schema";
import { clientIp, HttpError } from "./http";

const COOKIE = "trocado_sessao";
const SESSION_DAYS = 30;

const scryptAsync = promisify(scrypt) as (
  password: string,
  salt: Buffer,
  length: number,
) => Promise<Buffer>;

const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await scryptAsync(password.normalize("NFKC"), salt, 64);
  return `${salt.toString("hex")}:${key.toString("hex")}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [salt, key] = stored.split(":");
  if (!salt || !key) return false;
  const expected = Buffer.from(key, "hex");
  const actual = await scryptAsync(password.normalize("NFKC"), Buffer.from(salt, "hex"), 64);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

/** Gasta o mesmo tempo de uma conferência real quando o e-mail não existe. */
export async function fakePasswordCheck() {
  await scryptAsync("senha", randomBytes(16), 64);
}

function cookieOptions(req: NextRequest) {
  const https =
    req.headers.get("x-forwarded-proto")?.split(",")[0] === "https" ||
    req.nextUrl.protocol === "https:";
  // Em HTTPS o cookie também funciona com o app aberto dentro de outra página.
  // As rotas conferem a origem de cada pedido, então isso não abre brecha para outros sites.
  return https
    ? ({ httpOnly: true, path: "/", secure: true, sameSite: "none", partitioned: true } as const)
    : ({ httpOnly: true, path: "/", secure: false, sameSite: "lax" } as const);
}

export async function startAuthSession(userId: string, req: NextRequest) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  await db.delete(authSessions).where(lt(authSessions.expiresAt, new Date()));
  await db
    .insert(authSessions)
    .values({ tokenHash: sha256(token), userId, ip: clientIp(req), expiresAt });
  (await cookies()).set(COOKIE, token, { ...cookieOptions(req), expires: expiresAt });
}

export async function endAuthSession(req: NextRequest) {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await db.delete(authSessions).where(eq(authSessions.tokenHash, sha256(token)));
  jar.set(COOKIE, "", { ...cookieOptions(req), maxAge: 0 });
}

/** Encerra todos os acessos da conta, menos o atual quando ele for informado. */
export async function endOtherSessions(userId: string) {
  const token = (await cookies()).get(COOKIE)?.value;
  const current = token ? sha256(token) : "";
  const rows = await db
    .select({ tokenHash: authSessions.tokenHash })
    .from(authSessions)
    .where(eq(authSessions.userId, userId));
  for (const row of rows) {
    if (row.tokenHash !== current) {
      await db.delete(authSessions).where(eq(authSessions.tokenHash, row.tokenHash));
    }
  }
}

export const getCurrentUser = cache(async (): Promise<User | null> => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const [row] = await db
    .select({ user: users })
    .from(authSessions)
    .innerJoin(users, eq(users.id, authSessions.userId))
    .where(
      and(
        eq(authSessions.tokenHash, sha256(token)),
        gt(authSessions.expiresAt, new Date()),
        eq(users.status, "active"),
      ),
    )
    .limit(1);
  return row?.user ?? null;
});

/** Para páginas: manda para o login quem não entrou. */
export async function requireUser(returnTo = "/app"): Promise<User> {
  const user = await getCurrentUser();
  if (!user) redirect(`/entrar?voltar=${encodeURIComponent(returnTo)}`);
  return user;
}

export async function requireAdmin(): Promise<User> {
  const user = await requireUser("/app/admin");
  if (user.role !== "admin") redirect("/app");
  return user;
}

/** Para rotas de API: responde com erro em vez de redirecionar. */
export async function apiUser(): Promise<User> {
  const user = await getCurrentUser();
  if (!user) throw new HttpError(401, "Sua sessão terminou. Entre de novo para continuar.");
  return user;
}

export async function apiAdmin(): Promise<User> {
  const user = await apiUser();
  if (user.role !== "admin") throw new HttpError(403, "Só a administração pode fazer isso.");
  return user;
}
