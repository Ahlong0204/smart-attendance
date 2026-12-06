import "server-only";
import { getSupabase } from "./supabase";
import { timeKST, todayKST } from "./kst";
import { verifyToken } from "./qrToken";

export const BAD_TOKEN_MESSAGE =
  "QR 코드의 유효 시간이 지났거나 올바르지 않습니다. 강의실 화면의 QR을 다시 스캔해 주세요.";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DEVICE = /^[0-9a-f-]{20,64}$/i;
const MAX_IDENTITY_FAILS = 5; // 10분 안에 기기당 본인확인 실패 허용 횟수

export const isUuid = (s: unknown): s is string => typeof s === "string" && UUID.test(s);
export const isDeviceId = (s: unknown): s is string => typeof s === "string" && DEVICE.test(s);

export type AttendResult =
  | { status: "ok"; name: string; time: string }
  | { status: "already"; name: string; time: string }
  | { status: "need_identity" }
  | { status: "error"; code: string; message: string };

const fail = (code: string, message: string): AttendResult => ({ status: "error", code, message });
const tag = (deviceId: string) => `기기 ${deviceId.slice(0, 8)}`;

type Trainee = { id: string; name: string; org: string; device_id: string | null };

/** 기기로 등록된 교육생 찾기 (등록 안 된 기기면 null) */
export async function findByDevice(courseId: string, deviceId: string): Promise<Trainee | null> {
  const { data } = await getSupabase()
    .from("trainees")
    .select("id, name, org, device_id")
    .eq("course_id", courseId)
    .eq("device_id", deviceId)
    .limit(1);
  return data?.[0] ?? null;
}

async function addWarning(courseId: string, traineeId: string | null, type: string, detail: string) {
  const { error } = await getSupabase()
    .from("warnings")
    .insert({ course_id: courseId, trainee_id: traineeId, type, detail });
  if (error) console.error("경고 기록 실패:", error.code, error.message);
}

async function record(courseId: string, t: Trainee, deviceId: string, type: "in"): Promise<AttendResult> {
  const db = getSupabase();
  const date = todayKST();
  const { data, error } = await db
    .from("attendance")
    .insert({ trainee_id: t.id, course_id: courseId, date, type, device_id: deviceId })
    .select("created_at")
    .single();

  if (!error && data) return { status: "ok", name: t.name, time: timeKST(data.created_at) };

  if (error?.code === "23505") {
    // 같은 날 같은 구분은 한 번만 기록: 이미 처리됨
    const { data: prev } = await db
      .from("attendance")
      .select("created_at")
      .eq("trainee_id", t.id)
      .eq("date", date)
      .eq("type", type)
      .maybeSingle();
    return { status: "already", name: t.name, time: prev ? timeKST(prev.created_at) : "" };
  }

  console.error("출결 저장 실패:", error?.code, error?.message);
  return fail("save_failed", "출결을 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.");
}

export async function attend(input: {
  courseId: unknown;
  type: unknown;
  token: unknown;
  deviceId: unknown;
  identity?: { name?: unknown; phone4?: unknown } | null;
}): Promise<AttendResult> {
  const { courseId, type, deviceId } = input;
  if (!isUuid(courseId) || !isDeviceId(deviceId) || (type !== "in" && type !== "out")) {
    return fail("bad_request", "잘못된 요청입니다.");
  }
  // 회전 QR 토큰: 현재 또는 직전 30초 시간창만 인정 (대리 출결 방지)
  if (!verifyToken(courseId, type, input.token)) return fail("bad_token", BAD_TOKEN_MESSAGE);
  if (type === "out") return fail("not_ready", "퇴교 처리는 아직 준비 중입니다.");

  const db = getSupabase();
  const { data: course } = await db
    .from("courses")
    .select("id, start_date, end_date")
    .eq("id", courseId)
    .maybeSingle();
  if (!course) return fail("no_course", "과정을 찾을 수 없습니다.");

  const today = todayKST();
  if (today < course.start_date || today > course.end_date) {
    return fail("out_of_period", "오늘은 이 과정의 교육 기간이 아닙니다.");
  }

  const known = await findByDevice(courseId, deviceId);

  // ① 본인확인 정보 없이 요청: 이미 등록된 기기만 통과
  if (!input.identity) {
    if (known) return record(courseId, known, deviceId, "in");
    return { status: "need_identity" };
  }

  // ② 본인확인(이름 + 연락처 뒷 4자리)
  const name = String(input.identity.name ?? "").normalize("NFC").trim();
  const phone4 = String(input.identity.phone4 ?? "").trim();
  if (!name || name.length > 50 || !/^\d{4}$/.test(phone4)) {
    return fail("bad_identity", "이름과 연락처 뒷 4자리(숫자)를 입력해 주세요.");
  }

  // 대입 공격 완화: 같은 기기에서 10분 안에 5번 실패하면 잠시 막는다
  const since = new Date(Date.now() - 10 * 60 * 1000).toISOString();
  const { count } = await db
    .from("warnings")
    .select("id", { count: "exact", head: true })
    .eq("course_id", courseId)
    .eq("type", "identity_fail")
    .eq("detail", tag(deviceId))
    .gte("created_at", since);
  if ((count ?? 0) >= MAX_IDENTITY_FAILS) {
    return fail("locked", "본인확인에 여러 번 실패했습니다. 10분 뒤에 다시 시도하거나 담당자에게 문의해 주세요.");
  }

  const { data: found } = await db
    .from("trainees")
    .select("id, name, org, device_id")
    .eq("course_id", courseId)
    .eq("name", name)
    .eq("phone_last4", phone4)
    .maybeSingle();

  if (!found) {
    await addWarning(courseId, null, "identity_fail", tag(deviceId));
    return fail("not_found", "명단에서 찾을 수 없습니다. 이름과 연락처 뒷 4자리를 다시 확인해 주세요.");
  }

  // 다른 사람이 이미 등록한 기기 → 막고 경고
  if (known && known.id !== found.id) {
    await addWarning(
      courseId,
      found.id,
      "device_conflict",
      `${known.name}님이 등록한 기기(${tag(deviceId)})로 ${found.name}님이 출결을 시도함`,
    );
    return fail(
      "device_taken",
      "이 휴대폰은 다른 분이 이미 등록했습니다. 본인 휴대폰으로 다시 시도해 주세요. 담당자에게 알림이 전달됩니다.",
    );
  }

  if (known && known.id === found.id) return record(courseId, found, deviceId, "in");

  // 이 기기는 아직 아무도 등록하지 않음 → 본인 기기로 등록
  const changed = found.device_id !== null;
  const { error: upErr } = await db
    .from("trainees")
    .update({ device_id: deviceId, registered_at: new Date().toISOString() })
    .eq("id", found.id);

  if (upErr) {
    if (upErr.code === "23505") {
      await addWarning(courseId, found.id, "device_conflict", `${found.name}님이 이미 등록된 기기(${tag(deviceId)})로 출결을 시도함`);
      return fail("device_taken", "이 휴대폰은 다른 분이 이미 등록했습니다. 본인 휴대폰으로 다시 시도해 주세요.");
    }
    console.error("기기 등록 실패:", upErr.code, upErr.message);
    return fail("save_failed", "기기를 등록하지 못했습니다. 잠시 후 다시 시도해 주세요.");
  }

  if (changed) {
    await addWarning(
      courseId,
      found.id,
      "device_changed",
      `${found.name}님이 기존 기기(${tag(found.device_id as string)}) 대신 새 기기(${tag(deviceId)})로 출결함 — 본인 확인 필요`,
    );
  }

  return record(courseId, { ...found, device_id: deviceId }, deviceId, "in");
}
