// 설문 문항 정의와 검사 (브라우저·서버 공용)

export const SCALE_LABELS = ["매우 불만족", "불만족", "보통", "만족", "매우 만족"] as const;

export const QUESTIONS = [
  { key: "satisfaction", kind: "scale", label: "① 전반적인 교육 만족도" },
  { key: "usefulness", kind: "scale", label: "② 교육이 내 업무에 도움이 된 정도" },
  { key: "instructor", kind: "scale", label: "③ 강사의 전달력" },
  { key: "operation", kind: "scale", label: "④ 교육 운영(일정·시설) 만족도" },
  { key: "best_subject", kind: "text", label: "⑤ 가장 유익했던 과목" },
  { key: "improvement", kind: "text", label: "⑥ 개선이 필요한 점" },
  { key: "wish_topic", kind: "text", label: "⑦ 앞으로 희망하는 교육 주제" },
] as const;

export const TEXT_MAX = 200;

export type SurveyAnswers = Record<(typeof QUESTIONS)[number]["key"], number | string>;

/** 모든 문항이 필수. 알려진 문항만 골라 담고 나머지는 버린다. */
export function validateSurvey(raw: unknown): { ok: true; answers: SurveyAnswers } | { ok: false; error: string } {
  if (!raw || typeof raw !== "object") return { ok: false, error: "설문 응답이 없습니다." };
  const src = raw as Record<string, unknown>;
  const out: Record<string, number | string> = {};

  for (const q of QUESTIONS) {
    const v = src[q.key];
    if (q.kind === "scale") {
      const n = typeof v === "number" ? v : typeof v === "string" && /^[1-5]$/.test(v) ? Number(v) : NaN;
      if (!Number.isInteger(n) || n < 1 || n > 5) return { ok: false, error: `${q.label}: 1~5점 중에서 골라 주세요.` };
      out[q.key] = n;
    } else {
      const t = typeof v === "string" ? v.normalize("NFC").replace(/[\u0000-\u001f]/g, " ").trim() : "";
      if (!t) return { ok: false, error: `${q.label}: 내용을 입력해 주세요.` };
      if (t.length > TEXT_MAX) return { ok: false, error: `${q.label}: ${TEXT_MAX}자 이내로 입력해 주세요.` };
      out[q.key] = t;
    }
  }
  return { ok: true, answers: out as SurveyAnswers };
}
