import { connection } from "next/server";
import { attend } from "@/lib/attend";

const HTTP: Record<string, number> = {
  bad_request: 400, bad_identity: 400, no_course: 404, not_found: 404,
  out_of_period: 403, bad_token: 403, device_taken: 403, locked: 429, not_ready: 400, save_failed: 500,
};

export async function POST(request: Request) {
  await connection();
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return Response.json({ status: "error", code: "bad_request", message: "잘못된 요청입니다." }, { status: 400 });
  }

  const result = await attend({
    courseId: body.courseId,
    type: body.type,
    token: body.token,
    deviceId: body.deviceId,
    identity: body.identity && typeof body.identity === "object" ? (body.identity as { name?: unknown; phone4?: unknown }) : null,
  });

  const status = result.status === "error" ? (HTTP[result.code] ?? 400) : 200;
  return Response.json(result, { status });
}
