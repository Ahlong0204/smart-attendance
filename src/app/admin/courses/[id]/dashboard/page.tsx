import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { isUuid } from "@/lib/attend";
import { loadDashboard, type TraineeRow } from "@/lib/dashboard";
import { dateTimeKST } from "@/lib/kst";
import { VERDICT_LABEL, WARNING_LABEL } from "@/lib/labels";
import AutoRefresh from "./AutoRefresh";

export const metadata = { title: "실시간 현황판" };

const FILTERS = [
  { key: "all", label: "전체", test: () => true },
  { key: "no_in", label: "오늘 미입교", test: (r: TraineeRow) => !r.inToday },
  { key: "no_out", label: "미퇴교", test: (r: TraineeRow) => !!r.inToday && !r.outToday },
  { key: "no_survey", label: "설문 미완료", test: (r: TraineeRow) => !r.surveyDone },
  { key: "warn", label: "경고 있음", test: (r: TraineeRow) => r.warnings > 0 },
  { key: "not_pass", label: "수료 미충족", test: (r: TraineeRow) => !r.eligible },
] as const;

const pct = (n: number) => `${(Math.round(n * 10) / 10).toFixed(1)}%`;

export default async function DashboardPage({ params, searchParams }: PageProps<"/admin/courses/[id]/dashboard">) {
  await requireAdmin(); // 레이아웃과 별개로 페이지에서도 반드시 확인
  const { id } = await params;
  const sp = await searchParams;
  if (!isUuid(id)) notFound();

  const d = await loadDashboard(id);
  if (!d) notFound();

  const active = FILTERS.find((f) => f.key === sp.filter) ?? FILTERS[0];
  const rows = d.rows.filter(active.test);
  const c = d.counts;

  const cards = [
    { label: "오늘 입교", value: c.inToday, sub: `/ ${c.trainees}명`, tone: "text-blue-700" },
    { label: "오늘 퇴교", value: c.outToday, sub: `/ ${c.trainees}명`, tone: "text-indigo-700" },
    { label: "미퇴교", value: c.notOut, sub: "입교 후 퇴교 전", tone: c.notOut ? "text-amber-600" : "" },
    { label: "설문 미완료", value: c.surveyPending, sub: `/ ${c.trainees}명`, tone: c.surveyPending ? "text-amber-600" : "" },
    { label: "경고", value: c.warnings, sub: "누적", tone: c.warnings ? "text-red-600" : "" },
  ];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Link href={`/admin/courses/${d.course.id}`} className="text-blue-700 underline">← 과정 화면</Link>
          <h1 className="mt-2 text-3xl font-bold">실시간 현황판</h1>
          <p className="text-lg text-gray-600 dark:text-gray-300">
            {d.course.name} · {d.course.start_date} ~ {d.course.end_date} · 교육일수 {d.course.days}일 · 오늘 {d.today}
          </p>
        </div>
        <Link
          href={`/admin/courses/${d.course.id}/survey`}
          className="rounded-lg bg-violet-700 px-5 py-3 text-lg font-bold text-white"
        >
          AI 설문 분석
        </Link>
        <a
          href={`/api/admin/courses/${d.course.id}/export`}
          className="rounded-lg bg-green-700 px-5 py-3 text-lg font-bold text-white"
        >
          교육관리 시스템용 CSV 다운로드
        </a>
      </div>

      <AutoRefresh />

      {d.lastDay && (
        <p className="rounded-xl bg-amber-100 p-3 text-lg font-semibold text-black">
          오늘은 마지막 날{d.course.demo_last_day ? "(시연 모드)" : ""}로 처리됩니다. 퇴교할 때 설문이 나옵니다.
        </p>
      )}

      <section className="grid grid-cols-2 gap-3 md:grid-cols-5">
        {cards.map((k) => (
          <div key={k.label} className="rounded-xl border-2 p-4">
            <p className="text-lg font-semibold">{k.label}</p>
            <p className={`text-5xl font-extrabold ${k.tone}`}>{k.value}</p>
            <p className="text-sm text-gray-500">{k.sub}</p>
          </div>
        ))}
      </section>

      <section className="flex flex-wrap gap-3 text-lg">
        <span className="rounded-full bg-green-100 px-4 py-1 font-semibold text-green-900">수료 {c.pass}명</span>
        <span className="rounded-full bg-gray-200 px-4 py-1 font-semibold text-gray-900">진행 중 {c.ongoing}명</span>
        <span className="rounded-full bg-red-100 px-4 py-1 font-semibold text-red-900">미수료 {c.fail}명</span>
        <span className="rounded-full border px-4 py-1">기기 등록 {c.devices}/{c.trainees}명</span>
      </section>

      <nav className="flex flex-wrap gap-2" aria-label="보기 필터">
        {FILTERS.map((f) => (
          <Link
            key={f.key}
            href={`/admin/courses/${d.course.id}/dashboard?filter=${f.key}`}
            className={`rounded-full px-4 py-2 text-lg font-semibold ${active.key === f.key ? "bg-blue-700 text-white" : "border-2 border-gray-400"}`}
          >
            {f.label} ({d.rows.filter(f.test).length})
          </Link>
        ))}
      </nav>

      <div className="overflow-x-auto rounded-xl border">
        <table className="w-full text-left">
          <thead className="bg-gray-100 dark:bg-gray-800">
            <tr>
              <th className="p-2">이름</th><th className="p-2">소속</th>
              <th className="p-2">오늘 입교</th><th className="p-2">오늘 퇴교</th>
              <th className="p-2">출결</th><th className="p-2">출석률</th>
              <th className="p-2">설문</th><th className="p-2">경고</th><th className="p-2">수료 판정</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-t align-top">
                <td className="p-2 font-semibold">{r.name}</td>
                <td className="p-2">{r.org}</td>
                <td className="p-2">{r.inToday ?? <span className="text-gray-400">-</span>}</td>
                <td className="p-2">
                  {r.outToday ?? (r.inToday ? <span className="font-semibold text-amber-600">미퇴교</span> : <span className="text-gray-400">-</span>)}
                </td>
                <td className="p-2">{r.done}/{r.total}</td>
                <td className="p-2">
                  <span className={r.rate * 5 >= 4 * 100 ? "font-bold text-green-700" : ""}>{pct(r.rate)}</span>
                </td>
                <td className="p-2">{r.surveyDone ? "✅" : <span className="text-gray-400">-</span>}</td>
                <td className="p-2">{r.warnings ? <span className="font-bold text-red-600">{r.warnings}건</span> : <span className="text-gray-400">-</span>}</td>
                <td className="p-2">
                  <span
                    className={`rounded-full px-3 py-1 text-sm font-bold ${
                      r.verdict === "pass" ? "bg-green-100 text-green-900" : r.verdict === "fail" ? "bg-red-100 text-red-900" : "bg-gray-200 text-gray-900"
                    }`}
                  >
                    {VERDICT_LABEL[r.verdict]}
                  </span>
                  {r.reasons.length > 0 && <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">{r.reasons.join(" · ")}</p>}
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr><td colSpan={9} className="p-4 text-center text-gray-500">해당하는 교육생이 없습니다.</td></tr>
            )}
          </tbody>
        </table>
      </div>
      <p className="text-sm text-gray-500">
        출석률 = 완료한 출결 횟수 ÷ (교육일수 × 2) × 100 · 수료 요건 = 출석률 80% 이상 + 설문 완료 · 교육이 끝나기 전에는 &quot;진행 중&quot;으로 표시됩니다.
      </p>

      <section>
        <h2 className="mb-3 text-2xl font-bold">최근 경고 ({c.warnings}건 중 최근 {d.warningList.length}건)</h2>
        {d.warningList.length === 0 ? (
          <p className="text-gray-500">경고가 없습니다.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {d.warningList.map((w) => (
              <li key={w.id} className="rounded-xl border border-amber-500 p-3">
                <p className="font-bold">
                  {WARNING_LABEL[w.type] ?? w.type}
                  {w.name ? ` · ${w.name}` : ""}
                  <span className="ml-2 text-sm font-normal text-gray-500">{dateTimeKST(w.created_at)}</span>
                </p>
                {w.detail && <p className="text-gray-700 dark:text-gray-300">{w.detail}</p>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
