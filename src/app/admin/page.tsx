import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { getSupabase } from "@/lib/supabase";
import CourseForm from "./CourseForm";

export default async function AdminHome() {
  await requireAdmin(); // 레이아웃과 별개로 페이지에서도 반드시 확인
  const { data: courses, error } = await getSupabase()
    .from("courses")
    .select("id, name, start_date, end_date, days")
    .order("created_at", { ascending: false });

  return (
    <div className="flex flex-col gap-8">
      <section>
        <h2 className="mb-3 text-2xl font-bold">새 과정 등록</h2>
        <CourseForm />
      </section>

      <section>
        <h2 className="mb-3 text-2xl font-bold">등록된 과정</h2>
        {error && (
          <p className="font-semibold text-red-600">
            과정을 불러오지 못했습니다. Supabase에 테이블을 만들었는지 확인해 주세요.
          </p>
        )}
        {!error && courses?.length === 0 && <p className="text-gray-500">아직 등록된 과정이 없습니다.</p>}
        <ul className="flex flex-col gap-3">
          {courses?.map((c) => (
            <li key={c.id}>
              <Link href={`/admin/courses/${c.id}`} className="block rounded-xl border p-4 hover:bg-gray-50 dark:hover:bg-gray-900">
                <p className="text-xl font-bold">{c.name}</p>
                <p className="text-gray-600 dark:text-gray-400">
                  {c.start_date} ~ {c.end_date} · 교육일수 {c.days}일
                </p>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
