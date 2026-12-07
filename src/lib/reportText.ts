// 보고서를 텍스트 파일로 만든다 (브라우저에서 사용)
import type { Report } from "./gemini";
import type { SurveyStats } from "./surveyStats";

export const AI_NOTICE = "AI 생성 초안 - 담당자 검토 필요";

export type ReportMeta = { model: string; n: number; generatedAt: string; droppedQuotes: number };

export function buildReportText(courseName: string, stats: SurveyStats, report: Report, meta: ReportMeta): string {
  const L: string[] = [];
  const hr = "=".repeat(60);
  L.push(hr, "AI 설문 분석 보고서 (초안)", hr);
  L.push(`과정: ${courseName}`, `작성일: ${meta.generatedAt}   응답 수: ${meta.n}건   AI 모델: ${meta.model}`);
  L.push(`※ ${AI_NOTICE}`, "");

  L.push("[1] 5점 문항 결과 (AI가 아니라 프로그램이 계산한 값)");
  L.push("문항 | 응답수 | 평균 | 1점 | 2점 | 3점 | 4점 | 5점");
  for (const s of stats.scales) L.push(`${s.label} | ${s.n} | ${s.mean.toFixed(2)} | ${s.dist.join(" | ")}`);
  L.push("");

  L.push("[2] 전체 요약 (AI)");
  report.summary.forEach((s, i) => L.push(`${i + 1}. ${s}`));
  L.push("");

  const themes = (title: string, list: Report["satisfaction_factors"]) => {
    L.push(title);
    if (list.length === 0) L.push("  (해당 응답이 없습니다)");
    list.forEach((t, i) => {
      L.push(`  ${i + 1}. ${t.theme} (${t.count}건)`);
      t.evidence.forEach((e) => L.push(`     - "${e}"`));
    });
    L.push("");
  };
  themes("[3] 만족 요인 (언급 많은 순, 건수는 AI가 분류한 추정치)", report.satisfaction_factors);
  themes("[4] 개선 요구 (언급 많은 순, 건수는 AI가 분류한 추정치)", report.improvements);

  L.push("[5] 희망 교육 주제 (언급 많은 순)");
  if (report.wish_topics.length === 0) L.push("  (해당 응답이 없습니다)");
  report.wish_topics.forEach((t, i) => L.push(`  ${i + 1}. ${t.topic} (${t.count}건)`));
  L.push("");

  L.push("[6] 차기 교육 운영 개선 제안 (AI)");
  report.proposals.forEach((p, i) => L.push(`  ${i + 1}. ${p.title}`, `     ${p.detail}`));
  L.push("", hr, `※ ${AI_NOTICE}. 건수와 분류는 AI의 추정이므로 원문 응답과 대조해 확인하세요.`, hr, "");
  return L.join("\r\n");
}
