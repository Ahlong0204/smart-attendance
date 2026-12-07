import { connection } from "next/server";
import { isAdmin } from "@/lib/auth";
import { isUuid } from "@/lib/attend";
import { GeminiError, generateReport } from "@/lib/gemini";
import { loadStats } from "@/lib/surveyReport";
import { todayKST } from "@/lib/kst";

export const maxDuration = 60; // Gemini 응답을 기다리는 시간 확보

const headers = { "Cache-Control": "no-store" };
const err = (message: string, status: number) => Response.json({ error: message }, { status, headers });

/** AI 설문 분석: 서술형 응답만 Gemini에 보내고, 5점 문항 통계는 코드로 계산한다. (담당자 전용) */
export async function POST(request: Request) {
  await connection();
  if (!(await isAdmin())) return err("로그인이 필요합니다. 다시 로그인해 주세요.", 401);

  let courseId: unknown;
  try {
    courseId = (await request.json()).courseId;
  } catch {
    return err("잘못된 요청입니다.", 400);
  }
  if (!isUuid(courseId)) return err("잘못된 요청입니다.", 400);

  let data;
  try {
    data = await loadStats(courseId);
  } catch (e) {
    console.error("설문 응답 조회 실패:", e instanceof Error ? e.message : e);
    return err("설문 응답을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.", 500);
  }

  const { stats, texts } = data;
  if (stats.n === 0) return err("아직 제출된 설문 응답이 없어 분석할 수 없습니다.", 400);
  if (texts.best_subject.length + texts.improvement.length + texts.wish_topic.length === 0) {
    return err("분석할 서술형 응답이 없습니다.", 400);
  }

  try {
    const { report, droppedQuotes, model } = await generateReport(texts);
    return Response.json(
      { stats, report, meta: { model, n: stats.n, generatedAt: todayKST(), droppedQuotes } },
      { headers },
    );
  } catch (e) {
    if (e instanceof GeminiError) return err(e.userMessage, e.httpStatus);
    console.error("AI 분석 실패:", e instanceof Error ? e.message : e);
    return err("AI 분석 중 알 수 없는 오류가 발생했습니다. 다시 시도해 주세요.", 500);
  }
}
