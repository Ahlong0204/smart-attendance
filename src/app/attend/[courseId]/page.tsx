import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getSupabase } from "@/lib/supabase";
import { attendOpen } from "@/lib/attendGuard";
import { isUuid } from "@/lib/attend";
import AttendClient from "./AttendClient";

export const metadata = { title: "출결" };

export default function AttendPage(props: PageProps<"/attend/[courseId]">) {
  return (
    <Suspense fallback={<p className="p-6 text-center text-2xl">불러오는 중…</p>}>
      <Content {...props} />
    </Suspense>
  );
}

async function Content({ params, searchParams }: PageProps<"/attend/[courseId]">) {
  const { courseId } = await params;
  const sp = await searchParams;
  if (!isUuid(courseId)) notFound();

  if (!attendOpen()) {
    return (
      <main className="flex flex-1 items-center justify-center p-6 text-center">
        <p className="text-2xl font-semibold break-keep">출결 화면은 아직 열려 있지 않습니다.</p>
      </main>
    );
  }

  const { data: course } = await getSupabase().from("courses").select("name").eq("id", courseId).maybeSingle();
  if (!course) notFound();

  const type = sp.type === "out" ? "out" : "in";
  return <AttendClient courseId={courseId} courseName={course.name} type={type} />;
}
