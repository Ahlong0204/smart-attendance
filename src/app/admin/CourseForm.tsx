"use client";

import { useActionState } from "react";
import { createCourse, type CourseState } from "./actions";

const input = "rounded-lg border-2 border-gray-300 p-3 text-lg text-black";

export default function CourseForm() {
  const [state, action, pending] = useActionState<CourseState, FormData>(createCourse, {});

  return (
    <form action={action} className="grid gap-4 rounded-xl border p-4 sm:grid-cols-2">
      <label className="flex flex-col gap-1 sm:col-span-2">
        <span className="font-semibold">과정명</span>
        <input name="name" required maxLength={100} className={input} placeholder="예) 2026 재난안전관리 기본과정 1기" />
      </label>
      <label className="flex flex-col gap-1">
        <span className="font-semibold">시작일</span>
        <input name="start_date" type="date" required className={input} />
      </label>
      <label className="flex flex-col gap-1">
        <span className="font-semibold">종료일</span>
        <input name="end_date" type="date" required className={input} />
      </label>
      <label className="flex flex-col gap-1">
        <span className="font-semibold">교육일수</span>
        <input name="days" type="number" min={1} required className={input} placeholder="예) 5" />
        <span className="text-sm text-gray-500">실제 교육이 있는 날 수입니다. 출석률 계산에 쓰입니다.</span>
      </label>
      <div className="flex flex-col justify-end gap-2">
        {state.error && <p role="alert" className="font-semibold text-red-600">{state.error}</p>}
        <button
          disabled={pending}
          className="rounded-lg bg-blue-700 p-4 text-xl font-bold text-white disabled:opacity-50"
        >
          {pending ? "저장 중…" : "과정 등록"}
        </button>
      </div>
    </form>
  );
}
