import "server-only";
import { getSupabase } from "./supabase";

export type Summary = {
  done: number; // 완료한 출결 횟수
  total: number; // 교육일수 × 2
  rate: number; // 출석률(%)
  surveyDone: boolean;
  eligible: boolean; // 수료 요건 충족 (출석률 80% 이상 AND 설문 완료)
  lastDay: boolean;
};

/** 출석률 = 완료한 출결 횟수 ÷ (교육일수 × 2) × 100 (100%를 넘지 않게 제한) */
export function calcSummary(rawDone: number, days: number, surveyDone: boolean, lastDay: boolean): Summary {
  const total = days * 2;
  const done = Math.min(rawDone, total);
  const rate = total > 0 ? (done * 100) / total : 0;
  return { done, total, rate, surveyDone, eligible: done * 5 >= total * 4 && surveyDone, lastDay };
}

export async function getSummary(courseId: string, traineeId: string, days: number, lastDay: boolean): Promise<Summary> {
  const db = getSupabase();
  const [{ count }, { data: sc }] = await Promise.all([
    db.from("attendance").select("id", { count: "exact", head: true }).eq("trainee_id", traineeId).eq("course_id", courseId),
    db.from("survey_completions").select("trainee_id").eq("trainee_id", traineeId).eq("course_id", courseId).maybeSingle(),
  ]);
  return calcSummary(count ?? 0, days, !!sc, lastDay);
}
