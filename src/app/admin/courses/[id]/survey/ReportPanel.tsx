"use client";

import { useState } from "react";
import type { Report } from "@/lib/gemini";
import type { SurveyStats } from "@/lib/surveyStats";
import { AI_NOTICE, buildReportText, type ReportMeta } from "@/lib/reportText";

type Result = { stats: SurveyStats; report: Report; meta: ReportMeta };

export default function ReportPanel({ courseId, courseName, disabled }: { courseId: string; courseName: string; disabled: boolean }) {
  const [state, setState] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState("");

  async function run() {
    setState("loading");
    setError("");
    try {
      const res = await fetch("/api/admin/survey-report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ courseId }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(body.error ?? "AI 분석에 실패했습니다. 잠시 후 다시 시도해 주세요.");
        setState("error");
        return;
      }
      setResult(body as Result);
      setState("done");
    } catch {
      setError("서버에 연결하지 못했습니다. 인터넷 연결을 확인하고 다시 시도해 주세요.");
      setState("error");
    }
  }

  function download() {
    if (!result) return;
    const text = buildReportText(courseName, result.stats, result.report, result.meta);
    const blob = new Blob(["﻿" + text], { type: "text/plain;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `AI설문분석_${courseName.replace(/[\\/:*?"<>|]/g, "_")}_${result.meta.generatedAt}.txt`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  const r = result?.report;

  return (
    <div className="flex flex-col gap-4">
      <button
        type="button"
        onClick={run}
        disabled={disabled || state === "loading"}
        className="rounded-xl bg-violet-700 p-4 text-2xl font-bold text-white disabled:opacity-50"
      >
        {state === "loading" ? "AI가 분석하는 중… (최대 1분)" : state === "done" ? "AI 설문 분석 다시 하기" : "AI 설문 분석"}
      </button>
      {disabled && <p className="text-gray-500">설문 응답이 있어야 분석할 수 있습니다.</p>}
      {state === "error" && <p role="alert" className="rounded-xl border-2 border-red-500 p-4 text-lg font-semibold text-red-700 break-keep">{error}</p>}

      {state === "done" && r && result && (
        <article className="flex flex-col gap-6 rounded-xl border-2 border-violet-500 p-5">
          <section>
            <h3 className="mb-2 text-2xl font-bold">전체 요약</h3>
            <ol className="list-decimal pl-6 text-lg leading-relaxed">
              {r.summary.map((s, i) => <li key={i}>{s}</li>)}
            </ol>
          </section>

          <ThemeList title="만족 요인" list={r.satisfaction_factors} />
          <ThemeList title="개선 요구 (언급 많은 순)" list={r.improvements} />

          <section>
            <h3 className="mb-2 text-2xl font-bold">희망 교육 주제 (언급 많은 순)</h3>
            {r.wish_topics.length === 0 ? <p className="text-gray-500">해당 응답이 없습니다.</p> : (
              <ul className="list-disc pl-6 text-lg">
                {r.wish_topics.map((t, i) => <li key={i}>{t.topic} <b>({t.count}건)</b></li>)}
              </ul>
            )}
          </section>

          <section>
            <h3 className="mb-2 text-2xl font-bold">차기 교육 운영 개선 제안</h3>
            <ol className="flex flex-col gap-3">
              {r.proposals.map((p, i) => (
                <li key={i} className="rounded-lg bg-violet-50 p-3 text-black">
                  <p className="text-lg font-bold">{i + 1}. {p.title}</p>
                  <p>{p.detail}</p>
                </li>
              ))}
            </ol>
          </section>

          <div className="flex flex-wrap items-center gap-3">
            <button type="button" onClick={download} className="rounded-lg bg-green-700 px-5 py-3 text-lg font-bold text-white">
              보고서 텍스트 파일 다운로드
            </button>
            <span className="text-sm text-gray-500">
              모델 {result.meta.model} · 응답 {result.meta.n}건
              {result.meta.droppedQuotes > 0 && ` · 원문과 맞지 않아 제외한 인용 ${result.meta.droppedQuotes}건`}
            </span>
          </div>

          <p className="rounded-lg bg-amber-100 p-3 text-center text-lg font-bold text-black">⚠ {AI_NOTICE}</p>
        </article>
      )}
    </div>
  );
}

function ThemeList({ title, list }: { title: string; list: Report["improvements"] }) {
  return (
    <section>
      <h3 className="mb-2 text-2xl font-bold">{title}</h3>
      {list.length === 0 ? (
        <p className="text-gray-500">해당 응답이 없습니다.</p>
      ) : (
        <ol className="flex flex-col gap-2">
          {list.map((t, i) => (
            <li key={i} className="rounded-lg border p-3">
              <p className="text-lg font-bold">{i + 1}. {t.theme} <span className="text-violet-700">({t.count}건)</span></p>
              {t.evidence.map((e, j) => <p key={j} className="text-gray-700 italic dark:text-gray-300">“{e}”</p>)}
            </li>
          ))}
        </ol>
      )}
      <p className="mt-1 text-sm text-gray-500">건수는 AI가 분류한 추정치입니다. 아래 &quot;원문 응답&quot;과 대조해 확인하세요.</p>
    </section>
  );
}
