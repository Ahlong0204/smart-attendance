"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { getSupabase } from "@/lib/supabase";
import { checkRoster, decodeCsv, keyOf, type RosterResult } from "@/lib/roster";
import { todayKST } from "@/lib/kst";
import { fetchAll } from "@/lib/db";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_BYTES = 500_000;

async function readAndCheck(courseId: string, formData: FormData): Promise<RosterResult> {
  if (!UUID.test(courseId)) return { ok: false, error: "잘못된 과정입니다." };

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { ok: false, error: "CSV 파일을 선택해 주세요." };
  if (file.size > MAX_BYTES) return { ok: false, error: "파일이 너무 큽니다. (500KB 이하)" };

  const db = getSupabase();
  const { data: course } = await db.from("courses").select("id").eq("id", courseId).maybeSingle();
  if (!course) return { ok: false, error: "과정을 찾을 수 없습니다." };

  let existing: { name: string; phone_last4: string }[];
  try {
    existing = await fetchAll((from, to) =>
      db.from("trainees").select("name, phone_last4").eq("course_id", courseId).order("id").range(from, to),
    );
  } catch (e) {
    console.error("명단 조회 실패:", e instanceof Error ? e.message : e);
    return { ok: false, error: "기존 명단을 불러오지 못했습니다." };
  }

  const set = new Set(existing.map((t) => keyOf(t.name, t.phone_last4)));
  return checkRoster(decodeCsv(await file.arrayBuffer()), set);
}

/** 1단계: 저장하지 않고 검사 결과만 돌려준다 (미리보기). */
export async function previewRoster(courseId: string, formData: FormData): Promise<RosterResult> {
  await requireAdmin();
  return readAndCheck(courseId, formData);
}

/** 2단계: 오류가 하나도 없을 때만 저장한다. (파일을 서버에서 다시 검사) */
export async function saveRoster(
  courseId: string,
  formData: FormData,
): Promise<{ ok: true; count: number } | { ok: false; error: string }> {
  await requireAdmin();

  const result = await readAndCheck(courseId, formData);
  if (!result.ok) return result;
  if (result.errorCount > 0) return { ok: false, error: "오류가 있는 행이 있어 저장하지 않았습니다." };

  const db = getSupabase();
  const records = result.rows.map((r) => ({
    course_id: courseId,
    name: r.name,
    org: r.org,
    phone_last4: r.phone,
  }));

  // 한 번에 저장: 중간에 실패해도 일부만 저장되지 않는다.
  const { error } = await db.from("trainees").insert(records);
  if (error) {
    console.error("명단 저장 실패:", error.code, error.message);
    return { ok: false, error: "저장 중 오류가 발생했습니다. 다시 시도해 주세요." };
  }

  revalidatePath(`/admin/courses/${courseId}`);
  return { ok: true, count: records.length };
}

/** 시험·정정용: 교육생의 기기 등록을 지워 다음 출결 때 다시 본인확인하게 한다. */
export async function resetDevice(courseId: string, traineeId: string): Promise<void> {
  await requireAdmin();
  if (!UUID.test(courseId) || !UUID.test(traineeId)) return;

  const { error } = await getSupabase()
    .from("trainees")
    .update({ device_id: null, registered_at: null })
    .eq("id", traineeId)
    .eq("course_id", courseId);
  if (error) console.error("기기 초기화 실패:", error.code, error.message);

  revalidatePath(`/admin/courses/${courseId}`);
}

/**
 * 시연·정정용: 교육생의 '오늘 퇴교 기록'과 '설문 완료 표시'를 지운다.
 * - 설문 응답은 익명이라 누구의 것인지 알 수 없으므로 지워지지 않는다(다시 제출하면 응답이 하나 더 쌓임).
 * - 취소한 사실은 경고 목록에 남긴다.
 */
export async function cancelTodayCheckout(courseId: string, traineeId: string): Promise<void> {
  await requireAdmin();
  if (!UUID.test(courseId) || !UUID.test(traineeId)) return;

  const db = getSupabase();
  const { data: t } = await db.from("trainees").select("id, name").eq("id", traineeId).eq("course_id", courseId).maybeSingle();
  if (!t) return;

  const today = todayKST();
  const { error: e1 } = await db
    .from("attendance")
    .delete()
    .eq("trainee_id", traineeId)
    .eq("course_id", courseId)
    .eq("date", today)
    .eq("type", "out");
  const { error: e2 } = await db.from("survey_completions").delete().eq("trainee_id", traineeId).eq("course_id", courseId);
  if (e1 || e2) {
    console.error("퇴교 기록 취소 실패:", e1?.code ?? e2?.code);
    return;
  }

  await db.from("warnings").insert({
    course_id: courseId,
    trainee_id: traineeId,
    type: "admin_reset",
    detail: `담당자가 ${t.name}님의 오늘(${today}) 퇴교 기록과 설문 완료 표시를 취소함`,
  });

  revalidatePath(`/admin/courses/${courseId}`);
}
