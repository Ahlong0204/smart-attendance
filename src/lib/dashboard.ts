import "server-only";
import { getSupabase } from "./supabase";
import { fetchAll } from "./db";
import { getCourse, isLastDay } from "./attend";
import { calcSummary } from "./progress";
import { hmKST, timeKST, todayKST } from "./kst";
import type { Verdict } from "./labels";

export type TraineeRow = {
  id: string;
  name: string;
  org: string;
  phone4: string;
  deviceRegistered: boolean;
  inToday: string | null; // 오늘 입교 시각(없으면 null)
  outToday: string | null;
  inCount: number;
  outCount: number;
  done: number;
  total: number;
  rate: number;
  surveyDone: boolean;
  eligible: boolean;
  verdict: Verdict;
  reasons: string[];
  warnings: number;
  byDate: Record<string, { in?: string; out?: string }>; // CSV용 (HH:mm)
};

export type WarningRow = { id: string; type: string; detail: string | null; created_at: string; name: string | null };

export type Dashboard = {
  course: { id: string; name: string; start_date: string; end_date: string; days: number; demo_last_day: boolean };
  today: string;
  lastDay: boolean;
  finished: boolean;
  rows: TraineeRow[];
  dates: string[]; // 출결 기록이 있는 날짜들(오름차순)
  counts: {
    trainees: number;
    inToday: number;
    outToday: number;
    notOut: number; // 입교했지만 아직 퇴교하지 않음
    surveyPending: number;
    warnings: number;
    devices: number;
    pass: number;
    fail: number;
    ongoing: number;
  };
  warningList: WarningRow[];
};

export async function loadDashboard(courseId: string): Promise<Dashboard | null> {
  const db = getSupabase();
  const base = await getCourse(courseId);
  if (!base) return null;
  const { data: nameRow } = await db.from("courses").select("name").eq("id", courseId).maybeSingle();
  const course = { ...base, name: nameRow?.name ?? "" };
  const today = todayKST();

  const [trainees, attendance, completions, warnings] = await Promise.all([
    fetchAll<{ id: string; name: string; org: string; phone_last4: string; device_id: string | null }>((a, b) =>
      db.from("trainees").select("id, name, org, phone_last4, device_id").eq("course_id", courseId).order("id").range(a, b),
    ),
    fetchAll<{ trainee_id: string; date: string; type: string; created_at: string }>((a, b) =>
      db.from("attendance").select("trainee_id, date, type, created_at").eq("course_id", courseId).order("id").range(a, b),
    ),
    fetchAll<{ trainee_id: string }>((a, b) =>
      db.from("survey_completions").select("trainee_id").eq("course_id", courseId).order("trainee_id").range(a, b),
    ),
    fetchAll<{ id: string; type: string; detail: string | null; created_at: string; trainee_id: string | null }>((a, b) =>
      db.from("warnings").select("id, type, detail, created_at, trainee_id").eq("course_id", courseId).order("id").range(a, b),
    ),
  ]);

  const surveySet = new Set(completions.map((c) => c.trainee_id));
  const warnCount = new Map<string, number>();
  for (const w of warnings) if (w.trainee_id) warnCount.set(w.trainee_id, (warnCount.get(w.trainee_id) ?? 0) + 1);

  const att = new Map<string, typeof attendance>();
  for (const a of attendance) {
    const list = att.get(a.trainee_id);
    if (list) list.push(a);
    else att.set(a.trainee_id, [a]);
  }
  const dates = [...new Set(attendance.map((a) => a.date))].sort();

  const lastDay = isLastDay(course, today);
  const finished = today > course.end_date;

  const rows: TraineeRow[] = trainees
    .map((t) => {
      const mine = att.get(t.id) ?? [];
      const byDate: TraineeRow["byDate"] = {};
      let inToday: string | null = null;
      let outToday: string | null = null;
      let inCount = 0;
      let outCount = 0;
      for (const a of mine) {
        const slot = (byDate[a.date] ??= {});
        if (a.type === "in") {
          slot.in = hmKST(a.created_at);
          inCount++;
          if (a.date === today) inToday = timeKST(a.created_at);
        } else {
          slot.out = hmKST(a.created_at);
          outCount++;
          if (a.date === today) outToday = timeKST(a.created_at);
        }
      }

      const surveyDone = surveySet.has(t.id);
      const s = calcSummary(inCount + outCount, course.days, surveyDone, lastDay);
      // 사유는 마지막 날부터 표시한다 (교육 도중에는 출석률이 낮은 것이 당연하므로)
      const reasons: string[] = [];
      if (finished || lastDay) {
        if (!done5(s.done, s.total)) reasons.push("출석률 80% 미만");
        if (!surveyDone) reasons.push("설문 미완료");
      }
      const verdict: Verdict = s.eligible ? "pass" : finished ? "fail" : "ongoing";

      return {
        id: t.id,
        name: t.name,
        org: t.org,
        phone4: t.phone_last4,
        deviceRegistered: !!t.device_id,
        inToday,
        outToday,
        inCount,
        outCount,
        done: s.done,
        total: s.total,
        rate: s.rate,
        surveyDone,
        eligible: s.eligible,
        verdict,
        reasons: s.eligible ? [] : reasons,
        warnings: warnCount.get(t.id) ?? 0,
        byDate,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name, "ko"));

  const nameOf = new Map(trainees.map((t) => [t.id, t.name]));
  const warningList: WarningRow[] = [...warnings]
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(0, 20)
    .map((w) => ({ id: w.id, type: w.type, detail: w.detail, created_at: w.created_at, name: w.trainee_id ? (nameOf.get(w.trainee_id) ?? null) : null }));

  return {
    course,
    today,
    lastDay,
    finished,
    rows,
    dates,
    counts: {
      trainees: rows.length,
      inToday: rows.filter((r) => r.inToday).length,
      outToday: rows.filter((r) => r.outToday).length,
      notOut: rows.filter((r) => r.inToday && !r.outToday).length,
      surveyPending: rows.filter((r) => !r.surveyDone).length,
      warnings: warnings.length,
      devices: rows.filter((r) => r.deviceRegistered).length,
      pass: rows.filter((r) => r.verdict === "pass").length,
      fail: rows.filter((r) => r.verdict === "fail").length,
      ongoing: rows.filter((r) => r.verdict === "ongoing").length,
    },
    warningList,
  };
}

const done5 = (done: number, total: number) => done * 5 >= total * 4; // 출석률 80% 이상
