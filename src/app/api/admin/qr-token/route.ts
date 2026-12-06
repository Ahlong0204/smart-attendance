import { connection } from "next/server";
import { isAdmin } from "@/lib/auth";
import { isUuid } from "@/lib/attend";
import { issueToken } from "@/lib/qrToken";

/** 강의실 화면 전용: 담당자 로그인 상태에서만 지금 시간창의 QR 토큰을 내준다. */
export async function GET(request: Request) {
  await connection();
  const noStore = { "Cache-Control": "no-store" };

  if (!(await isAdmin())) {
    return Response.json({ error: "unauthorized" }, { status: 401, headers: noStore });
  }

  const params = new URL(request.url).searchParams;
  const courseId = params.get("courseId");
  const type = params.get("type");
  if (!isUuid(courseId) || (type !== "in" && type !== "out")) {
    return Response.json({ error: "bad_request" }, { status: 400, headers: noStore });
  }

  return Response.json(issueToken(courseId, type), { headers: noStore });
}
