// 5점 문항 평균·분포는 AI가 아니라 이 코드로 계산한다. (브라우저·서버 공용)
import { QUESTIONS, type SurveyAnswers } from "./survey";

export type ScaleStat = {
  key: string;
  label: string;
  n: number;
  mean: number; // 소수 둘째 자리까지
  dist: [number, number, number, number, number]; // 1~5점 응답 수
};

export type SurveyStats = { n: number; scales: ScaleStat[] };

export function computeStats(responses: Partial<SurveyAnswers>[]): SurveyStats {
  const scales: ScaleStat[] = QUESTIONS.filter((q) => q.kind === "scale").map((q) => {
    const dist: ScaleStat["dist"] = [0, 0, 0, 0, 0];
    let sum = 0;
    let n = 0;
    for (const r of responses) {
      const v = r[q.key];
      if (typeof v === "number" && Number.isInteger(v) && v >= 1 && v <= 5) {
        dist[v - 1]++;
        sum += v;
        n++;
      }
    }
    return { key: q.key, label: q.label, n, mean: n ? Math.round((sum / n) * 100) / 100 : 0, dist };
  });
  return { n: responses.length, scales };
}

/** 서술형 문항 키 → 응답 글 목록 (빈 값 제외) */
export function textAnswers(responses: Partial<SurveyAnswers>[], key: "best_subject" | "improvement" | "wish_topic"): string[] {
  return responses.map((r) => r[key]).filter((v): v is string => typeof v === "string" && v.trim() !== "");
}
