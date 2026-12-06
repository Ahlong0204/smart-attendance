import { connection } from "next/server";
import { findByDevice, isDeviceId, isUuid } from "@/lib/attend";
import { attendOpen } from "@/lib/attendGuard";

/** 이 기기가 이미 등록된 기기인지 알려 준다. (등록돼 있으면 이름·소속만 돌려줌) */
export async function POST(request: Request) {
  await connection();
  if (!attendOpen()) return Response.json({ state: "closed" }, { status: 403 });

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return Response.json({ state: "error" }, { status: 400 });
  }
  if (!isUuid(body.courseId) || !isDeviceId(body.deviceId)) return Response.json({ state: "error" }, { status: 400 });

  const t = await findByDevice(body.courseId, body.deviceId);
  return Response.json(t ? { state: "registered", name: t.name, org: t.org } : { state: "unregistered" });
}
