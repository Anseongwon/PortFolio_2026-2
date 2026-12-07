import "server-only";

import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { cache } from "react";
import { cookies } from "next/headers";

import { requireDatabaseConnection } from "@/lib/mongodb";
import { AdminLoginAttempt, AdminSession } from "@/models/AdminSession";

const sessionCookie = "portfolio-admin";
const previousCookie = "portfolio-project-admin";
const sessionAge = 4 * 60 * 60;
const loginWindowMs = 10 * 60 * 1000;
const attemptsPerWindow = 12;
const tokenPattern = /^[A-Za-z0-9_-]{43}$/;

function adminSecret() {
  return process.env.ADMIN_KEY?.trim()
    || process.env.PROJECT_ADMIN_KEY?.trim()
    || process.env.GUESTBOOK_ADMIN_KEY?.trim();
}

export function requiresAdminUsername() {
  return Boolean(process.env.ADMIN_USERNAME?.trim());
}

function equal(left: string, right: string) {
  const digest = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(digest(left), digest(right));
}

function sessionId(token: string, key: string) {
  return createHmac("sha256", key).update(`portfolio-admin:${token}`).digest("hex");
}

function duplicateKey(error: unknown) {
  return typeof error === "object" && error !== null && "code" in error && error.code === 11000;
}

async function allowLoginAttempt(now: number) {
  const window = Math.floor(now / loginWindowMs);
  try {
    await AdminLoginAttempt.findOneAndUpdate(
      { _id: String(window), attempts: { $lt: attemptsPerWindow } },
      { $inc: { attempts: 1 }, $setOnInsert: { expiresAt: new Date((window + 1) * loginWindowMs) } },
      { upsert: true, setDefaultsOnInsert: false },
    ).maxTimeMS(3000);
    return true;
  } catch (error) {
    if (duplicateKey(error)) return false;
    throw error;
  }
}

export const getAdminSession = cache(async (): Promise<{ expiresAt: number } | null> => {
  const key = adminSecret();
  const token = (await cookies()).get(sessionCookie)?.value;
  if (!key || !token || !tokenPattern.test(token)) return null;

  try {
    await requireDatabaseConnection();
    const stored = await AdminSession.findOne({
      _id: sessionId(token, key), expiresAt: { $gt: new Date() },
    }).select("expiresAt").maxTimeMS(3000).lean<{ expiresAt: Date }>();
    return stored ? { expiresAt: stored.expiresAt.getTime() } : null;
  } catch {
    return null;
  }
});

export async function startAdminSession(value: unknown, username: unknown) {
  const key = adminSecret();
  if (!key) return "unavailable" as const;
  try {
    await requireDatabaseConnection();
    if (!await allowLoginAttempt(Date.now())) return "limited" as const;
    const user = process.env.ADMIN_USERNAME?.trim();
    const supplied = typeof value === "string" && value.length <= 1024 ? value.trim() : "";
    const suppliedUsername = typeof username === "string" && username.length <= 160 ? username.trim() : "";
    const passwordMatches = equal(key, supplied);
    const accountMatches = !user || equal(user, suppliedUsername);
    if (!supplied || !passwordMatches || !accountMatches) return "denied" as const;

    const jar = await cookies();
    const previous = jar.get(sessionCookie)?.value;
    if (previous && tokenPattern.test(previous)) {
      await AdminSession.deleteOne({ _id: sessionId(previous, key) }).maxTimeMS(3000);
    }
    const token = randomBytes(32).toString("base64url");
    await AdminSession.create({ _id: sessionId(token, key), expiresAt: new Date(Date.now() + sessionAge * 1000) });
    if (jar.has(previousCookie)) jar.delete(previousCookie);
    jar.set(sessionCookie, token, {
      httpOnly: true, sameSite: "strict", secure: process.env.NODE_ENV === "production",
      path: "/", maxAge: sessionAge,
    });
    return "authenticated" as const;
  } catch {
    return "unavailable" as const;
  }
}

export async function endAdminSession() {
  const jar = await cookies();
  const key = adminSecret();
  const token = jar.get(sessionCookie)?.value;
  if (token && key && tokenPattern.test(token)) {
    try {
      await requireDatabaseConnection();
      await AdminSession.deleteOne({ _id: sessionId(token, key) }).maxTimeMS(3000);
    } catch {
      return false;
    }
  }
  jar.delete(sessionCookie);
  if (jar.has(previousCookie)) jar.delete(previousCookie);
  return true;
}

export async function requireAdminMutation(request: Request) {
  const session = await getAdminSession();
  if (!session) {
    return Response.json({ code: "ADMIN_REQUIRED", message: "관리자 로그인이 필요합니다. 다시 로그인해주세요." }, { status: 401 });
  }

  if (!isSameOriginMutation(request)) {
    return Response.json({ message: "이 사이트에서 요청을 다시 시도해주세요." }, { status: 403 });
  }

  return null;
}

export function isSameOriginMutation(request: Request) {
  const site = request.headers.get("sec-fetch-site");
  return request.headers.get("origin") === new URL(request.url).origin && (!site || site === "same-origin");
}
