import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { getSupabase } from "@/lib/supabase";
import { isUuid } from "@/lib/attend";
import { verifyToken } from "@/lib/qrToken";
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
  await connection(); // 토큰 유효 시간은 요청이 들어온 시각으로 판단
  const { courseId } = await params;
  const sp = await searchParams;
  if (!isUuid(courseId)) notFound();

  const type = sp.type === "out" ? "out" : "in";
  const token = typeof sp.t === "string" ? sp.t : "";

  if (!verifyToken(courseId, type, token)) {
    return (
      <main className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
        <p className="text-7xl" aria-hidden>📷</p>
        <p className="text-2xl font-bold break-keep">QR 코드를 스캔해 주세요</p>
        <p className="text-xl text-gray-600 break-keep dark:text-gray-300">
          강의실 화면의 QR 코드를 휴대폰 카메라로 스캔해야 출결할 수 있습니다. QR은 30초마다 바뀌므로, 시간이 지났다면 다시 스캔해 주세요.
        </p>
      </main>
    );
  }

  const { data: course } = await getSupabase().from("courses").select("name").eq("id", courseId).maybeSingle();
  if (!course) notFound();

  return <AttendClient courseId={courseId} courseName={course.name} type={type} token={token} />;
}
