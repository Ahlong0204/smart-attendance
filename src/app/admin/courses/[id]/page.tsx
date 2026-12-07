import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { getSupabase } from "@/lib/supabase";
import { getCourse, isLastDay } from "@/lib/attend";
import DemoSwitch from "@/app/admin/DemoSwitch";
import { dateTimeKST, todayKST } from "@/lib/kst";
import { WARNING_LABEL } from "@/lib/labels";
import RosterUploader from "./RosterUploader";
import { resetDevice, cancelTodayCheckout } from "./actions";
import CancelCheckoutButton from "./CancelCheckoutButton";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function CoursePage({ params }: PageProps<"/admin/courses/[id]">) {
  await requireAdmin(); // 레이아웃과 별개로 페이지에서도 반드시 확인
  const { id } = await params;
  if (!UUID.test(id)) notFound();

  const db = getSupabase();
  const base = await getCourse(id);
  if (!base) notFound();
  const { data: nameRow } = await db.from("courses").select("name").eq("id", id).maybeSingle();
  const course = { ...base, name: nameRow?.name ?? "" };

  const today = todayKST();

  const [{ data: trainees }, { data: todayAtt }, { data: completions }, { data: warnings }] = await Promise.all([
    db.from("trainees").select("id, name, org, phone_last4, device_id").eq("course_id", id).order("name"),
    db.from("attendance").select("trainee_id, type").eq("course_id", id).eq("date", today),
    db.from("survey_completions").select("trainee_id").eq("course_id", id),
    db
      .from("warnings")
      .select("id, type, detail, created_at, trainees(name)")
      .eq("course_id", id)
      .order("created_at", { ascending: false })
      .limit(30),
  ]);
  const inToday = new Set((todayAtt ?? []).filter((a) => a.type === "in").map((a) => a.trainee_id));
  const outToday = new Set((todayAtt ?? []).filter((a) => a.type === "out").map((a) => a.trainee_id));
  const surveyDone = new Set((completions ?? []).map((c) => c.trainee_id));
  const lastDayToday = isLastDay(course, today);

  return (
    <div className="flex flex-col gap-8">
      <div>
        <Link href="/admin" className="text-blue-700 underline">← 과정 목록</Link>
        <h1 className="mt-2 text-3xl font-bold">{course.name}</h1>
        <p className="text-gray-600 dark:text-gray-400">
          {course.start_date} ~ {course.end_date} · 교육일수 {course.days}일
        </p>
      </div>

      <Link
        href={`/admin/courses/${course.id}/dashboard`}
        className="block rounded-xl bg-blue-700 p-4 text-center text-2xl font-bold text-white"
      >
        실시간 현황판 · 수료 판정 · CSV 다운로드 →
      </Link>

      <Link
        href={`/admin/courses/${course.id}/survey`}
        className="block rounded-xl bg-violet-700 p-4 text-center text-2xl font-bold text-white"
      >
        AI 설문 분석 · 보고서 다운로드 →
      </Link>

      <DemoSwitch courseId={course.id} enabled={course.demo_last_day} />
      {lastDayToday && (
        <p className="rounded-xl bg-amber-100 p-3 text-lg font-semibold text-black">
          오늘은 이 과정의 마지막 날로 처리됩니다{course.demo_last_day ? " (시연 모드)" : ""}. 퇴교할 때 설문이 나옵니다.
        </p>
      )}

      <section className="rounded-xl border-2 border-dashed border-amber-500 p-4">
        <h2 className="mb-2 text-2xl font-bold">강의실 QR 화면</h2>
        <p className="mb-3 text-gray-600 dark:text-gray-400 break-keep">
          강의실 PC·TV에서 열어 교육생이 스캔하게 합니다. 오늘({today})이 교육 기간에 들어 있어야 출결됩니다.
        </p>
        <div className="flex gap-3">
          <Link href={`/admin/classroom/${course.id}?type=in`} className="rounded-lg bg-blue-700 px-5 py-3 text-lg font-bold text-white">
            입교 QR
          </Link>
          <Link href={`/admin/classroom/${course.id}?type=out`} className="rounded-lg bg-indigo-700 px-5 py-3 text-lg font-bold text-white">
            퇴교 QR
          </Link>
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-2xl font-bold">교육생 명단 올리기</h2>
        <RosterUploader courseId={course.id} />
      </section>

      <section>
        <h2 className="mb-3 text-2xl font-bold">저장된 명단 ({trainees?.length ?? 0}명)</h2>
        {trainees && trainees.length > 0 ? (
          <div className="overflow-x-auto rounded-xl border">
            <table className="w-full text-left">
              <thead className="bg-gray-100 dark:bg-gray-800">
                <tr>
                  <th className="p-2">이름</th><th className="p-2">소속</th><th className="p-2">뒷4자리</th>
                  <th className="p-2">기기 등록</th><th className="p-2">오늘 입교</th><th className="p-2">오늘 퇴교</th><th className="p-2">설문</th><th className="p-2"></th>
                </tr>
              </thead>
              <tbody>
                {trainees.map((t) => (
                  <tr key={t.id} className="border-t">
                    <td className="p-2">{t.name}</td>
                    <td className="p-2">{t.org}</td>
                    <td className="p-2">{t.phone_last4}</td>
                    <td className="p-2">{t.device_id ? "등록됨" : "-"}</td>
                    <td className="p-2">{inToday.has(t.id) ? "✅" : "-"}</td>
                    <td className="p-2">{outToday.has(t.id) ? "✅" : "-"}</td>
                    <td className="p-2">{surveyDone.has(t.id) ? "✅" : "-"}</td>
                    <td className="p-2">
                      {(outToday.has(t.id) || surveyDone.has(t.id)) && (
                        <div className="mb-1">
                          <CancelCheckoutButton action={cancelTodayCheckout.bind(null, course.id, t.id)} name={t.name} />
                        </div>
                      )}
                      {t.device_id && (
                        <form action={resetDevice.bind(null, course.id, t.id)}>
                          <button className="rounded border px-2 py-1 text-sm">기기 등록 초기화</button>
                        </form>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-gray-500">아직 저장된 교육생이 없습니다.</p>
        )}
      </section>

      <section>
        <h2 className="mb-3 text-2xl font-bold">경고 ({warnings?.length ?? 0}건)</h2>
        {warnings && warnings.length > 0 ? (
          <ul className="flex flex-col gap-2">
            {warnings.map((w) => {
              const who = Array.isArray(w.trainees) ? w.trainees[0]?.name : (w.trainees as { name?: string } | null)?.name;
              return (
                <li key={w.id} className="rounded-xl border border-amber-500 p-3">
                  <p className="font-bold">
                    {WARNING_LABEL[w.type] ?? w.type}
                    {who ? ` · ${who}` : ""}
                    <span className="ml-2 text-sm font-normal text-gray-500">{dateTimeKST(w.created_at)}</span>
                  </p>
                  {w.detail && <p className="text-gray-700 dark:text-gray-300">{w.detail}</p>}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-gray-500">경고가 없습니다.</p>
        )}
      </section>
    </div>
  );
}
