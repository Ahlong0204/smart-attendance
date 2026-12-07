import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { getSupabase } from "@/lib/supabase";
import { getCourse, isLastDay, isUuid } from "@/lib/attend";
import { todayKST } from "@/lib/kst";
import DemoSwitch from "@/app/admin/DemoSwitch";
import ClassroomQr from "./ClassroomQr";

export const metadata = { title: "강의실 QR" };

export default async function ClassroomPage({ params, searchParams }: PageProps<"/admin/classroom/[courseId]">) {
  await requireAdmin(); // 레이아웃과 별개로 페이지에서도 반드시 확인
  const { courseId } = await params;
  const sp = await searchParams;
  if (!isUuid(courseId)) notFound();

  const type = sp.type === "out" ? "out" : "in";
  const full = await getCourse(courseId);
  const { data: nameRow } = await getSupabase().from("courses").select("name").eq("id", courseId).maybeSingle();
  if (!full || !nameRow) notFound();
  const course = { ...full, name: nameRow.name };
  const lastDay = isLastDay(course, todayKST());

  const tab = (active: boolean) =>
    `rounded-xl px-6 py-3 text-2xl font-bold ${active ? "bg-blue-700 text-white" : "border-2 border-gray-400"}`;

  return (
    <div className="flex flex-col items-center gap-5">
      <div className="flex w-full flex-wrap gap-3">
        <Link href={`/admin/courses/${course.id}`} className="rounded-xl border-2 border-blue-700 px-5 py-3 text-xl font-bold text-blue-700">
          ← 과정 화면으로
        </Link>
        <Link href="/admin/classroom" className="rounded-xl border-2 border-gray-400 px-5 py-3 text-xl font-bold">
          과정 다시 선택
        </Link>
      </div>
      <h1 className="text-center text-3xl font-extrabold break-keep">{course.name}</h1>
      <div className="flex gap-3">
        <Link href={`/admin/classroom/${course.id}?type=in`} className={tab(type === "in")}>입교 (오전)</Link>
        <Link href={`/admin/classroom/${course.id}?type=out`} className={tab(type === "out")}>퇴교 (오후)</Link>
      </div>
      {lastDay && type === "out" && (
        <p className="rounded-xl bg-amber-100 px-4 py-2 text-xl font-bold text-black">
          마지막 날입니다. 퇴교 시 설문을 먼저 작성합니다.
        </p>
      )}
      <p className="text-xl text-gray-600 dark:text-gray-300">
        교육생은 휴대폰 카메라로 아래 QR을 스캔해 <b>{type === "in" ? "입교" : "퇴교"}</b>합니다.
      </p>
      <div className="w-full max-w-xl">
        <DemoSwitch courseId={course.id} enabled={course.demo_last_day} />
      </div>
      <ClassroomQr key={`${course.id}-${type}`} courseId={course.id} type={type} />
    </div>
  );
}
