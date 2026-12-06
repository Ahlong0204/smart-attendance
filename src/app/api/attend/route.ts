import { connection } from "next/server";
import { attend } from "@/lib/attend";
import { submitSurvey } from "@/lib/checkout";

const HTTP: Record<string, number> = {
  bad_request: 400, bad_identity: 400, bad_survey: 400, no_course: 404, not_found: 404,
  out_of_period: 403, not_last_day: 403, bad_token: 403, bad_ticket: 403, device_taken: 403,
  busy: 409, locked: 429, save_failed: 500,
};

export async function POST(request: Request) {
  await connection();
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return Response.json({ status: "error", code: "bad_request", message: "잘못된 요청입니다." }, { status: 400 });
  }

  // 설문 제출: 설문 통행증으로 확인한다 (설문 작성에 걸리는 시간 동안 QR 토큰이 만료되므로)
  const result =
    body.survey !== undefined
      ? await submitSurvey({ courseId: body.courseId, deviceId: body.deviceId, ticket: body.ticket, survey: body.survey })
      : await attend({
          courseId: body.courseId,
          type: body.type,
          token: body.token,
          deviceId: body.deviceId,
          identity:
            body.identity && typeof body.identity === "object"
              ? (body.identity as { name?: unknown; phone4?: unknown })
              : null,
        });

  const status = result.status === "error" ? (HTTP[result.code] ?? 400) : 200;
  return Response.json(result, { status });
}
