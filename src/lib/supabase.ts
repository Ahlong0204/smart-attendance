import "server-only";
import { createClient } from "@supabase/supabase-js";

// 서버 전용: 비밀 키를 쓰므로 브라우저 코드에서 불러오면 안 됩니다.
export function getSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !key) {
    throw new Error("Supabase 환경변수가 비어 있습니다.");
  }
  if (key.startsWith("sb_publishable_")) {
    throw new Error("비밀 키(sb_secret_) 자리에 공개 키(sb_publishable_)가 들어 있습니다.");
  }

  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
