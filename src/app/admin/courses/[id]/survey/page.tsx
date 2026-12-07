import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { getSupabase } from "@/lib/supabase";
import { isUuid } from "@/lib/attend";
import { loadStats } from "@/lib/surveyReport";
import ReportPanel from "./ReportPanel";

export const metadata = { title: "AI 설문 분석" };

export default async function SurveyPage({ params }: PageProps<"/admin/courses/[id]/survey">) {
  await requireAdmin(); // 레이아웃과 별개로 페이지에서도 반드시 확인
  const { id } = await params;
  if (!isUuid(id)) notFound();

  const { data: course } = await getSupabase().from("courses").select("id, name").eq("id", id).maybeSingle();
  if (!course) notFound();

  const { stats, texts } = await loadStats(id);
  const sections = [
    { title: "⑤ 가장 유익했던 과목", items: texts.best_subject },
    { title: "⑥ 개선이 필요한 점", items: texts.improvement },
    { title: "⑦ 희망하는 교육 주제", items: texts.wish_topic },
  ];

  return (
    <div className="flex flex-col gap-8">
      <div>
        <Link href={`/admin/courses/${course.id}`} className="text-blue-700 underline">← 과정 화면</Link>
        <h1 className="mt-2 text-3xl font-bold">AI 설문 분석</h1>
        <p className="text-lg text-gray-600 dark:text-gray-300">{course.name} · 제출된 익명 응답 {stats.n}건</p>
      </div>

      <section>
        <h2 className="mb-1 text-2xl font-bold">5점 문항 결과</h2>
        <p className="mb-3 text-gray-600 dark:text-gray-300">AI가 아니라 프로그램이 응답을 세어 계산한 값입니다.</p>
        <div className="overflow-x-auto rounded-xl border">
          <table className="w-full text-left">
            <thead className="bg-gray-100 dark:bg-gray-800">
              <tr>
                <th className="p-2">문항</th><th className="p-2">응답</th><th className="p-2">평균</th>
                <th className="p-2" colSpan={5}>점수별 응답 수 (1점 ~ 5점)</th>
              </tr>
            </thead>
            <tbody>
              {stats.scales.map((s) => {
                const max = Math.max(1, ...s.dist);
                return (
                  <tr key={s.key} className="border-t align-middle">
                    <td className="p-2 font-semibold break-keep">{s.label}</td>
                    <td className="p-2">{s.n}</td>
                    <td className="p-2 text-2xl font-extrabold">{s.n ? s.mean.toFixed(2) : "-"}</td>
                    {s.dist.map((c, i) => (
                      <td key={i} className="w-16 p-2 text-center">
                        <div className="mx-auto flex h-12 w-8 items-end rounded bg-gray-100 dark:bg-gray-800">
                          <div className="w-full rounded bg-blue-600" style={{ height: `${(c / max) * 100}%` }} />
                        </div>
                        <p className="text-sm">{i + 1}점 · {c}</p>
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2 className="mb-2 text-2xl font-bold">AI 분석 보고서</h2>
        <p className="mb-3 rounded-xl bg-amber-50 p-3 text-black break-keep">
          서술형 응답(⑤⑥⑦)의 <b>글만</b> Google Gemini에 보내 요약·분류합니다. 점수와 교육생 정보는 보내지 않으며, 설문 응답에는 애초에 이름·연락처가 저장되어 있지 않습니다.
          무료 키로 보낸 내용은 Google 서비스 개선에 쓰일 수 있으므로, <b>실제 교육 데이터에는 유료 키 사용을 검토하세요.</b> (시연은 가상 데이터만 사용)
        </p>
        <ReportPanel courseId={course.id} courseName={course.name} disabled={stats.n === 0} />
      </section>

      <section>
        <details className="rounded-xl border p-4">
          <summary className="cursor-pointer text-xl font-bold">원문 응답 보기 (AI 결과 검토용)</summary>
          <div className="mt-4 flex flex-col gap-5">
            {sections.map((s) => (
              <div key={s.title}>
                <h3 className="mb-1 text-lg font-bold">{s.title} ({s.items.length}건)</h3>
                <ul className="list-disc pl-6">
                  {s.items.map((t, i) => <li key={i}>{t}</li>)}
                </ul>
              </div>
            ))}
          </div>
        </details>
      </section>
    </div>
  );
}
