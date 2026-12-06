import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { getSupabase } from "@/lib/supabase";

export const metadata = { title: "강의실 화면" };

export default async function ClassroomSelect() {
  await requireAdmin(); // 레이아웃과 별개로 페이지에서도 반드시 확인
  const { data: courses, error } = await getSupabase()
    .from("courses")
    .select("id, name, start_date, end_date")
    .order("start_date", { ascending: false });

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-3xl font-bold">강의실 화면: 과정과 모드 선택</h1>
      <p className="text-gray-600 dark:text-gray-300">강의실 PC·TV에서 이 화면을 열고 과정과 입교/퇴교를 고르면 QR이 나옵니다.</p>
      {error && <p className="font-semibold text-red-600">과정을 불러오지 못했습니다.</p>}
      {!error && courses?.length === 0 && <p className="text-gray-500">먼저 과정을 등록해 주세요.</p>}
      <ul className="flex flex-col gap-3">
        {courses?.map((c) => (
          <li key={c.id} className="flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xl font-bold">{c.name}</p>
              <p className="text-gray-600 dark:text-gray-400">{c.start_date} ~ {c.end_date}</p>
            </div>
            <div className="flex gap-2">
              <Link href={`/admin/classroom/${c.id}?type=in`} className="rounded-lg bg-blue-700 px-5 py-3 text-lg font-bold text-white">입교 QR</Link>
              <Link href={`/admin/classroom/${c.id}?type=out`} className="rounded-lg bg-indigo-700 px-5 py-3 text-lg font-bold text-white">퇴교 QR</Link>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
