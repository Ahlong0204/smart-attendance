"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { getSupabase } from "@/lib/supabase";

export type CourseState = { error?: string };

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const toDay = (s: string) => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)) / 86400000;

export async function createCourse(_prev: CourseState, formData: FormData): Promise<CourseState> {
  await requireAdmin();

  const name = String(formData.get("name") ?? "").trim();
  const start = String(formData.get("start_date") ?? "");
  const end = String(formData.get("end_date") ?? "");
  const days = Number(formData.get("days"));

  if (!name || name.length > 100) return { error: "과정명을 100자 이내로 입력해 주세요." };
  if (!DATE.test(start) || !DATE.test(end)) return { error: "시작일과 종료일을 선택해 주세요." };
  if (toDay(end) < toDay(start)) return { error: "종료일은 시작일보다 빠를 수 없습니다." };
  const span = toDay(end) - toDay(start) + 1;
  if (!Number.isInteger(days) || days < 1 || days > span) {
    return { error: `교육일수는 1 이상 ${span} 이하의 숫자여야 합니다. (시작일~종료일 사이의 날짜 수)` };
  }

  const { data, error } = await getSupabase()
    .from("courses")
    .insert({ name, start_date: start, end_date: end, days })
    .select("id")
    .single();

  if (error || !data) {
    console.error("과정 등록 실패:", error?.code, error?.message);
    if (error?.code === "PGRST205") {
      return { error: "데이터베이스에 테이블이 아직 없습니다. Supabase SQL Editor에서 supabase/schema.sql을 먼저 실행해 주세요." };
    }
    return { error: "과정을 저장하지 못했습니다. 잠시 후 다시 시도해 주세요." };
  }

  revalidatePath("/admin");
  redirect(`/admin/courses/${data.id}`);
}
