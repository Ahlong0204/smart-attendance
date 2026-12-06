import "server-only";
import { getSupabase } from "./supabase";
import { todayKST, timeKST } from "./kst";
import { fail, findOut, getCourse, isDeviceId, isLastDay, isUuid, record, type AttendResult } from "./attend";
import { verifyTicket } from "./ticket";
import { validateSurvey } from "./survey";
import { getSummary } from "./progress";

/**
 * 마지막 날 퇴교: 설문을 제출해야 퇴교가 처리된다.
 *
 * 익명성: survey_responses에는 (과정ID, 제출 날짜, 응답)만 저장한다.
 *         교육생ID·이름·연락처·시각은 저장하지 않는다. 출결 쪽(survey_completions)에는 '완료 여부'만 남긴다.
 */
export async function submitSurvey(input: {
  courseId: unknown;
  deviceId: unknown;
  ticket: unknown;
  survey: unknown;
}): Promise<AttendResult> {
  const { courseId, deviceId } = input;
  if (!isUuid(courseId) || !isDeviceId(deviceId)) return fail("bad_request", "잘못된 요청입니다.");

  const traineeId = verifyTicket(courseId, deviceId, input.ticket);
  if (!traineeId) {
    return fail("bad_ticket", "설문 제출 가능 시간이 지났습니다. 강의실 화면의 QR을 다시 스캔해 주세요.");
  }

  const checked = validateSurvey(input.survey);
  if (!checked.ok) return fail("bad_survey", checked.error);

  const db = getSupabase();
  const course = await getCourse(courseId);
  if (!course) return fail("no_course", "과정을 찾을 수 없습니다.");

  const today = todayKST();
  if (today < course.start_date || today > course.end_date) return fail("out_of_period", "오늘은 이 과정의 교육 기간이 아닙니다.");
  if (!isLastDay(course, today)) return fail("not_last_day", "오늘은 설문 대상일이 아닙니다.");

  // 통행증의 교육생이 이 기기의 등록자인지 다시 확인
  const { data: t } = await db
    .from("trainees")
    .select("id, name, org, device_id")
    .eq("id", traineeId)
    .eq("course_id", courseId)
    .maybeSingle();
  if (!t || t.device_id !== deviceId) return fail("bad_ticket", "본인 확인이 필요합니다. 강의실 화면의 QR을 다시 스캔해 주세요.");

  // 이미 오늘 퇴교가 처리됐다면 그대로 안내 (설문 중복 저장 방지)
  const prev = await findOut(t.id, today, "out");
  if (prev) {
    return { status: "already", name: t.name, time: timeKST(prev), summary: await getSummary(courseId, t.id, course.days, true) };
  }

  // 설문 완료 여부 기록 (교육생·과정당 1건). 이미 있으면 응답은 새로 저장하지 않는다.
  const { data: existing } = await db
    .from("survey_completions")
    .select("trainee_id")
    .eq("trainee_id", t.id)
    .eq("course_id", courseId)
    .maybeSingle();

  let created = false;
  if (!existing) {
    const { error } = await db.from("survey_completions").insert({ trainee_id: t.id, course_id: courseId });
    if (error) {
      // 동시에 두 번 눌러 이미 처리 중인 경우
      if (error.code === "23505") return fail("busy", "이미 제출 중입니다. 잠시 후 화면을 새로고침해 주세요.");
      console.error("설문 완료 기록 실패:", error.code, error.message);
      return fail("save_failed", "설문을 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.");
    }
    created = true;
  }

  // 퇴교 기록. 실패하면 방금 만든 '설문 완료' 표시를 되돌린다.
  const result = await record(course, t, deviceId, "out");
  if (result.status !== "ok") {
    if (created) await db.from("survey_completions").delete().eq("trainee_id", t.id).eq("course_id", courseId);
    return result;
  }

  // 익명 응답 저장 (교육생 정보 없이, 날짜만). 일시적 오류에 대비해 몇 번 다시 시도한다.
  if (created) {
    let saved = false;
    for (let i = 0; i < 3 && !saved; i++) {
      const { error } = await db
        .from("survey_responses")
        .insert({ course_id: courseId, submitted_date: today, answers: checked.answers });
      if (error) console.error("설문 응답 저장 실패:", error.code); // 응답 내용은 로그에 남기지 않는다
      else saved = true;
    }
  }

  return result;
}
