// 시연용 가상 데이터 생성 (모두 가상 인물·가상 응답)
//   만들기:      npm run seed:demo
//   지우고 다시: npm run seed:demo -- --reset
import { createClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";

const COURSE_NAME = "[시연] 재난안전 기본과정 (3일)";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) { console.error("환경변수가 없습니다. .env.local을 확인하세요."); process.exit(1); }
const db = createClient(url, key, { auth: { persistSession: false } });

const kstDate = (d) => new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Seoul" }).format(d);
const today = kstDate(new Date());
const addDays = (s, n) => new Date(Date.parse(s + "T00:00:00Z") + n * 86400000).toISOString().slice(0, 10);
const D1 = addDays(today, -2), D2 = addDays(today, -1), D3 = today;

// 같은 값이 나오는 간단한 난수 (실행할 때마다 같은 시연 데이터)
let seed = 20261207;
const rnd = () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const between = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const at = (date, h, m) => new Date(`${date}T${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(between(0, 59)).padStart(2, "0")}+09:00`).toISOString();

if (process.argv.includes("--reset")) {
  const { error } = await db.from("courses").delete().like("name", "[시연]%");
  if (error) { console.error("기존 시연 데이터를 지우지 못했습니다:", error.message); process.exit(1); }
  console.log("기존 시연 과정을 지웠습니다.");
} else {
  const { data: ex } = await db.from("courses").select("id").like("name", "[시연]%").limit(1);
  if (ex?.length) { console.log("이미 시연 과정이 있습니다. 다시 만들려면: npm run seed:demo -- --reset"); process.exit(0); }
}

// ---- 명단 (sample 폴더의 가상 30명)
const lines = readFileSync(new URL("../sample/교육생명단_가상30명.csv", import.meta.url), "utf8").replace(/^﻿/, "").trim().split(/\r?\n/).slice(1);
const roster = lines.map((l) => { const [name, org, phone] = l.split(","); return { name: name.trim(), org: org.trim(), phone_last4: phone.trim() }; });
if (roster.length !== 30) { console.error(`명단이 30명이 아닙니다(${roster.length}명).`); process.exit(1); }

// ---- 과정 + 교육생
const { data: course, error: ce } = await db.from("courses").insert({ name: COURSE_NAME, start_date: D1, end_date: D3, days: 3 }).select("id").single();
if (ce) { console.error("과정 생성 실패:", ce.message); process.exit(1); }
const devices = roster.map(() => randomUUID());
const { data: trainees, error: te } = await db.from("trainees").insert(
  roster.map((r, i) => ({ course_id: course.id, ...r, device_id: devices[i], registered_at: at(D1, 8, between(40, 59)) })),
).select("id, name");
if (te) { console.error("교육생 저장 실패:", te.message); process.exit(1); }
const byName = new Map(trainees.map((t) => [t.name, t.id]));
const ids = roster.map((r) => byName.get(r.name));

// ---- 출결: 1~2일차 가상 기록 (일부러 결석·지각 섞음) + 오늘(3일차) 전원 입교·퇴교
// 빠진 칸: 4명은 1칸(5/6=83.3% 수료 가능), 3명은 2칸(66.7%), 1명은 3칸(50%)
const missing = { 3: ["D1out"], 8: ["D2out"], 14: ["D1in"], 21: ["D2in"], 5: ["D1in", "D1out"], 12: ["D1out", "D2out"], 26: ["D2in", "D2out"], 17: ["D1in", "D1out", "D2out"] };
const att = [];
roster.forEach((_, i) => {
  const miss = new Set(missing[i] ?? []);
  for (const [tag, date] of [["D1", D1], ["D2", D2]]) {
    if (!miss.has(tag + "in")) att.push({ trainee_id: ids[i], course_id: course.id, date, type: "in", device_id: devices[i], created_at: rnd() < 0.6 ? at(date, 8, between(45, 59)) : at(date, 9, between(0, 9)) });
    if (!miss.has(tag + "out")) att.push({ trainee_id: ids[i], course_id: course.id, date, type: "out", device_id: devices[i], created_at: at(date, 17, between(50, 59)) });
  }
  const now = Date.now();
  att.push({ trainee_id: ids[i], course_id: course.id, date: D3, type: "in", device_id: devices[i], created_at: new Date(now - between(150, 240) * 60000).toISOString() });
  att.push({ trainee_id: ids[i], course_id: course.id, date: D3, type: "out", device_id: devices[i], created_at: new Date(now - between(2, 60) * 60000).toISOString() });
});
{ const { error } = await db.from("attendance").insert(att); if (error) { console.error("출결 저장 실패:", error.message); process.exit(1); } }

// ---- 설문: 완료 표시 30건(출결 쪽) + 익명 응답 30건(교육생 정보·시각 없음)
{ const { error } = await db.from("survey_completions").insert(ids.map((id) => ({ trainee_id: id, course_id: course.id }))); if (error) { console.error(error.message); process.exit(1); } }

// [전반 만족, 업무 도움, 강사 전달력, 운영 만족, 유익했던 과목, 개선 필요, 희망 주제]
const R = [
  [5, 5, 5, 4, "재난 대응 모의훈련 실습이 가장 도움이 됐습니다", "특별히 없습니다. 전반적으로 만족합니다", "위기 상황 언론·대국민 소통"],
  [4, 4, 5, 3, "지난 태풍 피해 대응 사례를 다룬 강의", "강의실이 좁고 오후에는 많이 더웠습니다", "풍수해 대응 실무"],
  [5, 4, 4, 4, "현장 지휘 체계 강의와 조별 토론", "실습 시간이 더 길었으면 좋겠습니다", "현장 지휘 훈련 심화"],
  [3, 3, 3, 2, "재난안전 관련 법령 강의", "일정이 너무 빡빡해서 점심시간이 부족했습니다", "재난안전법령 개정 내용"],
  [4, 5, 4, 4, "모의훈련", "교재를 교육 시작 전에 미리 받아 보고 싶습니다", "재난 트라우마·정신건강 관리"],
  [5, 5, 5, 5, "전체가 유익했고 특히 다른 기관의 사례 발표가 좋았습니다", "없습니다", "재난 심리지원"],
  [2, 2, 3, 2, "기억에 남는 과목이 크게 없습니다", "이론 강의가 길고 내용이 겹치는 부분이 많았습니다", "실무 중심의 사례 분석"],
  [4, 4, 4, 3, "소방·경찰과 협업한 사례 소개", "주차 공간과 구내식당이 부족했습니다", "유관기관 협업 체계"],
  [4, 4, 5, 4, "위기관리 리더십 강의", "토론 시간이 부족했습니다", "재난 리더십 심화 과정"],
  [5, 5, 4, 4, "실습 위주 수업", "쉬는 시간을 조금 더 주면 좋겠습니다", "드론·스마트 안전 기술"],
  [3, 4, 3, 3, "지진 대응 매뉴얼 강의", "강사별 수준 차이가 큽니다. 일부 강의는 너무 기초적이었습니다", "지진·화산 대응"],
  [4, 3, 4, 3, "재난안전통신망 활용 강의", "교육 자료를 최신 내용으로 바꿔 주면 좋겠습니다", "재난안전통신망 실습"],
  [5, 5, 5, 5, "현장 사례 중심 강의", "더 많은 기수를 열어 주세요", "AI·데이터를 활용한 재난관리"],
  [4, 5, 4, 4, "모의훈련과 조별 토론", "복습할 수 있는 영상 자료가 있으면 좋겠습니다", "재난 대응 시뮬레이션"],
  [4, 4, 4, 5, "재난 유형별 대응 절차 강의", "실습 장비가 부족해서 순서를 오래 기다렸습니다", "화재·폭발 사고 대응"],
  [3, 3, 4, 3, "사례 발표", "강의 시간표가 자주 바뀌어 혼란스러웠습니다", "지자체 재난 대응 우수사례"],
  [5, 4, 5, 4, "현장 지휘 체계", "없음", "위기관리 리더십"],
  [2, 3, 2, 2, "특별히 없습니다", "강사의 설명이 어려웠고 질문할 시간이 거의 없었습니다. 강의실 냉방도 아쉬웠습니다", "쉬운 설명의 기초 과정"],
  [4, 4, 4, 4, "모의훈련 실습", "실습 비중을 더 늘려 주세요", "실전 모의훈련 확대"],
  [5, 5, 5, 4, "재난 심리지원 강의", "숙박·식사 안내가 미리 있으면 좋겠습니다", "재난 심리지원 실무"],
  [4, 4, 3, 4, "법령과 제도 변화 설명", "일부 강의가 PPT를 읽는 수준이었습니다", "법령·제도 최신 동향"],
  [4, 5, 5, 3, "사례 중심 강의와 토론", "교육장 접근성이 불편합니다. 셔틀이 있으면 좋겠습니다", "사례 분석 심화"],
  [3, 3, 3, 3, "무난했습니다", "교육 내용이 현장과 조금 다릅니다", "현장에서 바로 쓰는 실무 매뉴얼"],
  [5, 4, 5, 5, "현장 대응 실습과 토론", "없습니다. 좋았습니다", "다중밀집 안전관리"],
  [4, 4, 4, 3, "위기 소통 강의", "강의실이 건조하고 환기가 잘 안 됐습니다", "위기 소통 실습"],
  [5, 5, 4, 4, "모의훈련", "교육 기간이 조금 길어도 좋으니 실습을 늘려 주세요", "고급 모의훈련"],
  [4, 3, 4, 4, "협업 사례 강의", "과목 간 내용이 중복됩니다", "기관 간 협업 훈련"],
  [3, 4, 3, 2, "지진 대응", "일정이 빡빡하고 쉬는 시간이 짧았습니다", "지진 대응 심화"],
  [5, 5, 5, 4, "실습과 사례 발표 모두 유익했습니다", "교재를 사전에 제공해 주세요", "AI 기반 재난 예측"],
  [4, 4, 4, 4, "조별 토론과 발표 시간", "휴게 공간이 부족해서 쉬는 시간에 앉을 곳이 없었습니다", "재난 대응 실습 심화 과정"],
];
if (R.length !== 30) { console.error(`설문 응답이 30건이 아닙니다(${R.length}건).`); process.exit(1); }
{
  const rows = R.map(([a, b, c, d, e, f, g]) => ({
    course_id: course.id, submitted_date: D3,
    answers: { satisfaction: a, usefulness: b, instructor: c, operation: d, best_subject: e, improvement: f, wish_topic: g },
  }));
  const { error } = await db.from("survey_responses").insert(rows); if (error) { console.error("설문 응답 저장 실패:", error.message); process.exit(1); }
}

// ---- 시연용 경고 몇 건
const short = (i) => devices[i].slice(0, 8);
await db.from("warnings").insert([
  { course_id: course.id, trainee_id: ids[9], type: "device_changed", detail: `${roster[9].name}님이 기존 기기(기기 ${short(9)}) 대신 새 기기(기기 ${randomUUID().slice(0, 8)})로 출결함 — 본인 확인 필요`, created_at: at(D2, 9, 4) },
  { course_id: course.id, trainee_id: ids[20], type: "device_conflict", detail: `${roster[19].name}님이 등록한 기기(기기 ${short(19)})로 ${roster[20].name}님이 출결을 시도함`, created_at: at(D2, 17, 53) },
  { course_id: course.id, trainee_id: null, type: "identity_fail", detail: `기기 ${randomUUID().slice(0, 8)}`, created_at: at(D1, 8, 52) },
  { course_id: course.id, trainee_id: null, type: "identity_fail", detail: `기기 ${randomUUID().slice(0, 8)}`, created_at: at(D1, 8, 53) },
]);

console.log(`
시연 과정을 만들었습니다: ${COURSE_NAME}
  기간      ${D1} ~ ${D3} (3일, 오늘이 3일차 = 마지막 날)
  교육생    30명 (가상)
  출결      1~2일차 가상 기록 + 오늘 전원 입교·퇴교
  설문      완료 30명 / 익명 응답 30건
  예상 판정 수료 26명(출석률 83.3% 이상 + 설문 완료), 미충족 4명(출석률 66.7% 2~3명 / 50% 1명)
  경고      4건

시연 팁: 담당자 화면에서 한 교육생의 '오늘 퇴교 기록 취소'를 누른 뒤, 휴대폰으로 퇴교 QR을 스캔하면 설문 화면이 나옵니다.
`);
