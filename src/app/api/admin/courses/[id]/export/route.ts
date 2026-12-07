import { connection } from "next/server";
import { isAdmin } from "@/lib/auth";
import { isUuid } from "@/lib/attend";
import { loadDashboard } from "@/lib/dashboard";
import { keepDigits, safeText, toCsv } from "@/lib/csv";
import { VERDICT_LABEL } from "@/lib/labels";

/** 교육관리 시스템 입력용 CSV (담당자 로그인 필요, 엑셀용 UTF-8 BOM) */
export async function GET(_req: Request, ctx: RouteContext<"/api/admin/courses/[id]/export">) {
  await connection();
  if (!(await isAdmin())) return Response.json({ error: "unauthorized" }, { status: 401, headers: { "Cache-Control": "no-store" } });

  const { id } = await ctx.params;
  if (!isUuid(id)) return Response.json({ error: "bad_request" }, { status: 400 });

  let d;
  try {
    d = await loadDashboard(id);
  } catch (e) {
    console.error("CSV 만들기 실패:", e instanceof Error ? e.message : e);
    return Response.json({ error: "server_error" }, { status: 500 });
  }
  if (!d) return Response.json({ error: "not_found" }, { status: 404 });

  const header = [
    "과정명", "이름", "소속", "연락처뒷4자리", "입교횟수", "퇴교횟수", "출결완료횟수", "총출결횟수",
    "출석률(%)", "설문완료", "수료판정",
    ...d.dates.flatMap((date) => [`${date} 입교`, `${date} 퇴교`]),
  ];
  const rows = d.rows.map((r) => [
    safeText(d.course.name),
    safeText(r.name),
    safeText(r.org),
    keepDigits(r.phone4),
    String(r.inCount),
    String(r.outCount),
    String(r.done),
    String(r.total),
    (Math.round(r.rate * 10) / 10).toFixed(1),
    r.surveyDone ? "Y" : "N",
    VERDICT_LABEL[r.verdict],
    ...d.dates.flatMap((date) => [r.byDate[date]?.in ?? "", r.byDate[date]?.out ?? ""]),
  ]);

  const safeName = d.course.name.replace(/[\\/:*?"<>|\r\n]/g, "_").slice(0, 60) || "course";
  const filename = `출결현황_${safeName}_${d.today}.csv`;

  return new Response(toCsv([header, ...rows]), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="attendance.csv"; filename*=UTF-8''${encodeURIComponent(filename)}`,
      "Cache-Control": "no-store",
    },
  });
}
