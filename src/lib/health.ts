import "server-only";
import { getSupabase } from "./supabase";

export type Health = { ok: boolean; message: string };

export async function checkDatabase(): Promise<Health> {
  try {
    const { error } = await getSupabase().from("courses").select("id").limit(1);

    // PGRST205: 아직 테이블이 없음(1단계에서 생성). DB까지는 연결된 상태입니다.
    if (!error || error.code === "PGRST205") {
      return { ok: true, message: "데이터베이스에 연결되었습니다." };
    }

    console.error("DB 확인 실패:", error.code, error.message);
    return { ok: false, message: "데이터베이스가 요청을 거절했습니다. 주소와 키를 확인하세요." };
  } catch (e) {
    console.error("DB 확인 실패:", e);
    return { ok: false, message: e instanceof Error ? e.message : "알 수 없는 오류" };
  }
}
