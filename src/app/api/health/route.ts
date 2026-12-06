import { connection } from "next/server";
import { checkDatabase } from "@/lib/health";

export async function GET() {
  await connection(); // 빌드 때가 아니라 요청이 올 때마다 확인
  const health = await checkDatabase();
  return Response.json(health, { status: health.ok ? 200 : 503 });
}
