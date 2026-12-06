import { connection } from "next/server";
import { findByDevice, isDeviceId, isUuid } from "@/lib/attend";
import { verifyToken } from "@/lib/qrToken";

/** 이 기기가 이미 등록된 기기인지 알려 준다. QR 토큰이 유효할 때만 응답한다. */
export async function POST(request: Request) {
  await connection();

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return Response.json({ state: "error" }, { status: 400 });
  }
  const { courseId, deviceId, type, token } = body;
  if (!isUuid(courseId) || !isDeviceId(deviceId) || (type !== "in" && type !== "out")) {
    return Response.json({ state: "error" }, { status: 400 });
  }
  if (!verifyToken(courseId, type, token)) return Response.json({ state: "expired" }, { status: 403 });

  const t = await findByDevice(courseId, deviceId);
  return Response.json(t ? { state: "registered", name: t.name, org: t.org } : { state: "unregistered" });
}
