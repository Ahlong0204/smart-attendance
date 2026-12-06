import "server-only";
import { createHmac, createHash, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { redirect } from "next/navigation";

const COOKIE = "admin_session";
const SESSION_SECONDS = 60 * 60 * 12; // 12시간

function secret() {
  const pw = process.env.ADMIN_PASSWORD;
  if (!pw) throw new Error("ADMIN_PASSWORD 환경변수가 비어 있습니다.");
  return pw;
}

function sign(payload: string) {
  return createHmac("sha256", secret()).update(payload).digest("hex");
}

function safeEqual(a: string, b: string) {
  const ha = createHash("sha256").update(a).digest();
  const hb = createHash("sha256").update(b).digest();
  return timingSafeEqual(ha, hb);
}

export function checkPassword(input: string) {
  return safeEqual(input, secret());
}

/** 로그인 성공 시 호출: httpOnly 쿠키를 발급한다. */
export async function createSession() {
  await connection(); // 현재 시각은 요청이 들어온 뒤에만 읽는다
  const exp = Math.floor(Date.now() / 1000) + SESSION_SECONDS;
  const payload = `admin.${exp}`;
  (await cookies()).set(COOKIE, `${payload}.${sign(payload)}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_SECONDS,
  });
}

export async function destroySession() {
  (await cookies()).delete(COOKIE);
}

export async function isAdmin() {
  await connection(); // 현재 시각은 요청이 들어온 뒤에만 읽는다
  const value = (await cookies()).get(COOKIE)?.value;
  if (!value) return false;
  const parts = value.split(".");
  if (parts.length !== 3 || parts[0] !== "admin") return false;
  const [role, exp, sig] = parts;
  if (!safeEqual(sig, sign(`${role}.${exp}`))) return false;
  return Number(exp) > Date.now() / 1000;
}

/** 담당자만 접근 가능한 화면·서버 액션 맨 앞에서 호출한다. */
export async function requireAdmin() {
  if (!(await isAdmin())) redirect("/login");
}
