import "server-only";
import { createHmac, timingSafeEqual } from "crypto";

export const WINDOW_SECONDS = 30;
const WINDOW_MS = WINDOW_SECONDS * 1000;

export type AttendType = "in" | "out";

function secret() {
  const s = process.env.QR_SECRET;
  if (!s || s.length < 16) throw new Error("QR_SECRET 환경변수가 없거나 너무 짧습니다.");
  return s;
}

export const windowNumber = (nowMs: number) => Math.floor(nowMs / WINDOW_MS);

/** 토큰 = HMAC(QR_SECRET, 과정ID + 구분 + 30초 시간창 번호) 의 앞 16바이트 */
function mac(courseId: string, type: AttendType, win: number): Buffer {
  return createHmac("sha256", secret()).update(`${courseId}|${type}|${win}`).digest().subarray(0, 16);
}

/** 지금 시간창의 토큰과, 그 시간창이 끝날 때까지 남은 시간(ms) */
export function issueToken(courseId: string, type: AttendType, nowMs: number = Date.now()) {
  return {
    token: mac(courseId, type, windowNumber(nowMs)).toString("base64url"),
    remainingMs: WINDOW_MS - (nowMs % WINDOW_MS),
  };
}

/** 현재 또는 직전 시간창의 토큰만 인정한다. */
export function verifyToken(courseId: string, type: AttendType, token: unknown, nowMs: number = Date.now()): boolean {
  if (typeof token !== "string" || token.length < 16 || token.length > 64) return false;
  let given: Buffer;
  try {
    given = Buffer.from(token, "base64url");
  } catch {
    return false;
  }
  if (given.length !== 16) return false;

  const win = windowNumber(nowMs);
  // 두 시간창을 모두 비교해 처리 시간이 달라지지 않게 한다
  const current = timingSafeEqual(given, mac(courseId, type, win));
  const previous = timingSafeEqual(given, mac(courseId, type, win - 1));
  return current || previous;
}
