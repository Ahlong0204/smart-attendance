import "server-only";
import { createHmac, timingSafeEqual } from "crypto";

// 설문 통행증: QR 스캔 + 본인확인을 통과한 교육생에게 서버가 발급하는 서명값.
// 설문을 쓰는 데 1~3분이 걸려 QR 토큰(60초)이 만료되므로, 설문 제출은 이 통행증으로 받는다.
// 통행증은 (과정, 교육생, 기기)에 묶여 있어 다른 사람·다른 기기에서는 쓸 수 없다.
const TTL_MS = 20 * 60 * 1000;

function secret() {
  const s = process.env.QR_SECRET;
  if (!s || s.length < 16) throw new Error("QR_SECRET 환경변수가 없거나 너무 짧습니다.");
  return s;
}

function mac(courseId: string, traineeId: string, deviceId: string, exp: number): Buffer {
  return createHmac("sha256", secret()).update(`survey|${courseId}|${traineeId}|${deviceId}|${exp}`).digest().subarray(0, 16);
}

export function issueTicket(courseId: string, traineeId: string, deviceId: string, nowMs: number = Date.now()): string {
  const exp = nowMs + TTL_MS;
  return `${traineeId}.${exp}.${mac(courseId, traineeId, deviceId, exp).toString("base64url")}`;
}

/** 올바른 통행증이면 교육생 ID를, 아니면 null을 돌려준다. */
export function verifyTicket(courseId: string, deviceId: string, ticket: unknown, nowMs: number = Date.now()): string | null {
  if (typeof ticket !== "string" || ticket.length > 120) return null;
  const parts = ticket.split(".");
  if (parts.length !== 3) return null;
  const [traineeId, expStr, sig] = parts;
  const exp = Number(expStr);
  if (!/^[0-9a-f-]{36}$/i.test(traineeId) || !Number.isFinite(exp) || exp < nowMs) return null;

  let given: Buffer;
  try {
    given = Buffer.from(sig, "base64url");
  } catch {
    return null;
  }
  const expected = mac(courseId, traineeId, deviceId, exp);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  return traineeId;
}
