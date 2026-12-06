import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { getSupabase } from "@/lib/supabase";
import RosterUploader from "./RosterUploader";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function CoursePage({ params }: PageProps<"/admin/courses/[id]">) {
  await requireAdmin(); // 레이아웃과 별개로 페이지에서도 반드시 확인
  const { id } = await params;
  if (!UUID.test(id)) notFound();

  const db = getSupabase();
  const { data: course } = await db
    .from("courses")
    .select("id, name, start_date, end_date, days")
    .eq("id", id)
    .maybeSingle();
  if (!course) notFound();

  const { data: trainees } = await db
    .from("trainees")
    .select("id, name, org, phone_last4, device_id")
    .eq("course_id", id)
    .order("name");

  return (
    <div className="flex flex-col gap-8">
      <div>
        <Link href="/admin" className="text-blue-700 underline">← 과정 목록</Link>
        <h1 className="mt-2 text-3xl font-bold">{course.name}</h1>
        <p className="text-gray-600 dark:text-gray-400">
          {course.start_date} ~ {course.end_date} · 교육일수 {course.days}일
        </p>
      </div>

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
                <tr><th className="p-2">이름</th><th className="p-2">소속</th><th className="p-2">뒷4자리</th><th className="p-2">기기 등록</th></tr>
              </thead>
              <tbody>
                {trainees.map((t) => (
                  <tr key={t.id} className="border-t">
                    <td className="p-2">{t.name}</td>
                    <td className="p-2">{t.org}</td>
                    <td className="p-2">{t.phone_last4}</td>
                    <td className="p-2">{t.device_id ? "등록됨" : "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-gray-500">아직 저장된 교육생이 없습니다.</p>
        )}
      </section>
    </div>
  );
}
