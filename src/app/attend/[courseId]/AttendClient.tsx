"use client";

import { useEffect, useState } from "react";
import { QUESTIONS, SCALE_LABELS, TEXT_MAX } from "@/lib/survey";

type Summary = { done: number; total: number; rate: number; surveyDone: boolean; eligible: boolean; lastDay: boolean };

type Stage =
  | { name: "loading" }
  | { name: "fatal"; message: string }
  | { name: "confirm"; who: string; org: string }
  | { name: "identity"; notice?: string }
  | { name: "survey"; who: string; ticket: string; notice?: string }
  | { name: "done"; who: string; time: string; already: boolean; summary?: Summary }
  | { name: "blocked"; message: string };

const KEY = "attendance_device_id";
const EXPIRED = "QR 코드의 유효 시간이 지났습니다. 강의실 화면의 QR을 다시 스캔해 주세요.";

function newId(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  // http 주소(내부망 시험)에서는 randomUUID가 없을 수 있어 직접 만든다
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

function getDeviceId(): string | null {
  try {
    let id = localStorage.getItem(KEY);
    if (!id) {
      id = newId();
      localStorage.setItem(KEY, id);
    }
    return id;
  } catch {
    return null;
  }
}

const big = "w-full rounded-2xl p-5 text-2xl font-bold";
const pct = (n: number) => `${(Math.round(n * 10) / 10).toFixed(1)}%`;

export default function AttendClient({
  courseId,
  courseName,
  type,
  token,
}: {
  courseId: string;
  courseName: string;
  type: "in" | "out";
  token: string;
}) {
  const label = type === "in" ? "입교" : "퇴교";
  const [stage, setStage] = useState<Stage>({ name: "loading" });
  const [deviceId, setDeviceId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    async function init() {
      const id = getDeviceId();
      if (!id) {
        setStage({ name: "fatal", message: "이 브라우저는 기기 등록에 필요한 저장 기능을 쓸 수 없습니다. 시크릿(비공개) 모드를 끄고 다시 열어 주세요." });
        return;
      }
      setDeviceId(id);
      try {
        const r = await fetch("/api/attend/status", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ courseId, type, token, deviceId: id }),
        });
        const d = await r.json();
        if (!alive) return;
        if (d.state === "registered") setStage({ name: "confirm", who: d.name, org: d.org });
        else if (d.state === "unregistered") setStage({ name: "identity" });
        else if (d.state === "expired") setStage({ name: "fatal", message: EXPIRED });
        else setStage({ name: "fatal", message: "지금은 출결 화면을 사용할 수 없습니다." });
      } catch {
        if (alive) setStage({ name: "fatal", message: "네트워크 오류입니다. 연결을 확인하고 다시 열어 주세요." });
      }
    }
    void init();
    return () => {
      alive = false;
    };
  }, [courseId, type, token]);

  async function send(payload: Record<string, unknown>, onSurveyError?: (msg: string) => void) {
    if (!deviceId || busy) return;
    setBusy(true);
    try {
      const r = await fetch("/api/attend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ courseId, type, token, deviceId, ...payload }),
      });
      const d = await r.json();
      if (d.status === "ok" || d.status === "already") {
        setStage({ name: "done", who: d.name, time: d.time, already: d.status === "already", summary: d.summary });
      } else if (d.status === "survey_required") {
        setStage({ name: "survey", who: d.name, ticket: d.ticket });
      } else if (d.status === "need_identity") {
        setStage({ name: "identity" });
      } else if (["not_found", "bad_identity", "locked"].includes(d.code)) {
        setStage({ name: "identity", notice: d.message });
      } else if (d.code === "bad_token") {
        setStage({ name: "fatal", message: EXPIRED });
      } else if (d.code === "bad_survey" && onSurveyError) {
        onSurveyError(d.message);
      } else {
        setStage({ name: "blocked", message: d.message ?? "처리하지 못했습니다." });
      }
    } catch {
      setStage({ name: "blocked", message: "네트워크 오류입니다. 연결을 확인하고 다시 시도해 주세요." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-6 p-6">
      <header className="text-center">
        <p className="text-lg text-gray-500 break-keep">{courseName}</p>
        <h1 className="text-4xl font-extrabold">{label}</h1>
      </header>

      {stage.name === "loading" && <p className="text-center text-2xl">확인 중…</p>}

      {stage.name === "fatal" && <p role="alert" className="text-center text-2xl font-semibold text-red-600 break-keep">{stage.message}</p>}

      {stage.name === "confirm" && (
        <>
          <div className="rounded-2xl border-2 p-6 text-center">
            <p className="text-3xl font-extrabold">{stage.who} 님</p>
            <p className="mt-1 text-xl text-gray-500">{stage.org}</p>
          </div>
          <button disabled={busy} onClick={() => send({})} className={`${big} bg-blue-700 text-white disabled:opacity-50`}>
            {busy ? "처리 중…" : `맞습니다, ${label}하기`}
          </button>
          <button disabled={busy} onClick={() => setStage({ name: "identity" })} className={`${big} border-2 border-gray-400`}>
            제가 아닙니다
          </button>
        </>
      )}

      {stage.name === "identity" && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            void send({ identity: { name: String(f.get("name") ?? ""), phone4: String(f.get("phone4") ?? "") } });
          }}
          className="flex flex-col gap-4"
        >
          <p className="text-center text-xl text-gray-600 break-keep dark:text-gray-300">본인 확인을 위해 이름과 연락처 뒷 4자리를 입력해 주세요.</p>
          {stage.notice && <p role="alert" className="text-center text-xl font-semibold text-red-600 break-keep">{stage.notice}</p>}
          <label className="flex flex-col gap-2 text-xl font-semibold">
            이름
            <input name="name" required maxLength={50} autoComplete="off" className="rounded-xl border-2 border-gray-300 p-4 text-2xl font-normal text-black" />
          </label>
          <label className="flex flex-col gap-2 text-xl font-semibold">
            연락처 뒷 4자리
            <input name="phone4" required inputMode="numeric" pattern="[0-9]{4}" maxLength={4} autoComplete="off" className="rounded-xl border-2 border-gray-300 p-4 text-2xl font-normal tracking-widest text-black" />
          </label>
          <button disabled={busy} className={`${big} bg-blue-700 text-white disabled:opacity-50`}>
            {busy ? "확인 중…" : `확인하고 ${label}하기`}
          </button>
        </form>
      )}

      {stage.name === "survey" && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const survey: Record<string, string> = {};
            for (const q of QUESTIONS) survey[q.key] = String(f.get(q.key) ?? "");
            const { who, ticket } = stage;
            void send({ ticket, survey }, (msg) => setStage({ name: "survey", who, ticket, notice: msg }));
          }}
          className="flex flex-col gap-6"
        >
          <div className="rounded-2xl bg-blue-50 p-4 text-center text-lg break-keep text-black">
            <b>{stage.who} 님</b>, 마지막 날입니다. 설문을 제출하면 퇴교가 처리됩니다.
            <br />
            응답은 <b>익명</b>으로 저장되며 이름과 연결되지 않습니다.
          </div>
          {stage.notice && <p role="alert" className="text-center text-xl font-semibold text-red-600 break-keep">{stage.notice}</p>}

          {QUESTIONS.map((q) =>
            q.kind === "scale" ? (
              <fieldset key={q.key} className="flex flex-col gap-2">
                <legend className="mb-2 text-xl font-bold break-keep">{q.label}</legend>
                <div className="grid grid-cols-5 gap-2">
                  {SCALE_LABELS.map((text, i) => (
                    <label key={i} className="flex cursor-pointer flex-col items-center gap-1 rounded-xl border-2 border-gray-300 p-2 text-center has-[:checked]:border-blue-700 has-[:checked]:bg-blue-700 has-[:checked]:text-white">
                      <input type="radio" name={q.key} value={i + 1} required className="sr-only" />
                      <span className="text-2xl font-extrabold">{i + 1}</span>
                      <span className="text-xs break-keep">{text}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
            ) : (
              <label key={q.key} className="flex flex-col gap-2 text-xl font-bold break-keep">
                {q.label}
                <textarea
                  name={q.key}
                  required
                  maxLength={TEXT_MAX}
                  rows={2}
                  className="rounded-xl border-2 border-gray-300 p-3 text-xl font-normal text-black"
                />
              </label>
            ),
          )}

          <button disabled={busy} className={`${big} bg-green-700 text-white disabled:opacity-50`}>
            {busy ? "제출 중…" : "설문 제출하고 퇴교하기"}
          </button>
        </form>
      )}

      {stage.name === "done" && (
        <div className="flex flex-col items-center gap-3 text-center">
          <p className="text-8xl" aria-hidden>{stage.already ? "ℹ️" : "✅"}</p>
          <p className="text-3xl font-extrabold break-keep">
            {stage.already ? `이미 ${label} 처리되었습니다` : `${label} 완료`}
          </p>
          <p className="text-2xl">{stage.who} 님</p>
          {stage.time && <p className="text-xl text-gray-500">{stage.time}</p>}

          {stage.summary && (
            <div className="mt-4 w-full rounded-2xl border-2 p-5 text-left">
              <p className="text-lg text-gray-500">내 출석 현황</p>
              <p className="text-3xl font-extrabold">
                출석률 {pct(stage.summary.rate)}
                <span className="ml-2 text-lg font-normal text-gray-500">({stage.summary.done}/{stage.summary.total}회)</span>
              </p>
              {stage.summary.lastDay ? (
                <div className="mt-3 flex flex-col gap-1 text-xl">
                  <p>설문: {stage.summary.surveyDone ? "✅ 완료" : "❌ 미완료"}</p>
                  <p className={`mt-1 text-2xl font-extrabold break-keep ${stage.summary.eligible ? "text-green-700" : "text-red-600"}`}>
                    수료 요건 {stage.summary.eligible ? "충족 ✅" : "미충족 ❌"}
                  </p>
                  <p className="text-base text-gray-500 break-keep">수료 요건: 출석률 80% 이상 + 설문 완료</p>
                </div>
              ) : (
                <p className="mt-3 text-lg break-keep">
                  수료 요건은 <b>출석률 80% 이상 + 마지막 날 설문 완료</b>입니다. 끝까지 출석해 주세요.
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {stage.name === "blocked" && (
        <div className="flex flex-col items-center gap-3 text-center">
          <p className="text-8xl" aria-hidden>⚠️</p>
          <p role="alert" className="text-2xl font-bold text-red-600 break-keep">{stage.message}</p>
        </div>
      )}
    </main>
  );
}
