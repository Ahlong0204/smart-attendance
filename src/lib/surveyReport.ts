import "server-only";
import { getSupabase } from "./supabase";
import { fetchAll } from "./db";
import { computeStats, textAnswers } from "./surveyStats";
import type { SurveyAnswers } from "./survey";

/** 과정의 익명 설문 응답을 모두 읽는다 (교육생 정보는 애초에 저장되어 있지 않다). */
export async function loadResponses(courseId: string): Promise<Partial<SurveyAnswers>[]> {
  const db = getSupabase();
  const rows = await fetchAll<{ answers: Partial<SurveyAnswers> }>((a, b) =>
    db.from("survey_responses").select("answers").eq("course_id", courseId).order("id").range(a, b),
  );
  return rows.map((r) => r.answers ?? {});
}

export async function loadStats(courseId: string) {
  const responses = await loadResponses(courseId);
  return {
    responses,
    stats: computeStats(responses),
    texts: {
      best_subject: textAnswers(responses, "best_subject"),
      improvement: textAnswers(responses, "improvement"),
      wish_topic: textAnswers(responses, "wish_topic"),
    },
  };
}
