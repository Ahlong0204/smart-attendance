"use client";

import { useActionState } from "react";
import { setDemoMode, type DemoState } from "./actions";

export default function DemoSwitch({ courseId, enabled }: { courseId: string; enabled: boolean }) {
  const [state, action, pending] = useActionState<DemoState, FormData>(setDemoMode.bind(null, courseId, !enabled), {});

  return (
    <form action={action} className={`rounded-xl border-2 p-4 ${enabled ? "border-red-500 bg-red-50 text-black" : "border-gray-300"}`}>
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-xl font-bold break-keep">시연 모드 - 오늘을 마지막 날로 간주</p>
          <p className="text-sm break-keep text-gray-600">
            {enabled ? "켜짐: 오늘 퇴교할 때 설문이 나옵니다. 시연이 끝나면 꼭 끄세요." : "꺼짐: 과정 종료일에만 퇴교 때 설문이 나옵니다."}
          </p>
        </div>
        <button
          type="submit"
          role="switch"
          aria-checked={enabled}
          disabled={pending}
          className={`relative h-10 w-20 shrink-0 rounded-full transition-colors disabled:opacity-50 ${enabled ? "bg-red-600" : "bg-gray-400"}`}
        >
          <span className="sr-only">{enabled ? "끄기" : "켜기"}</span>
          <span className={`absolute top-1 h-8 w-8 rounded-full bg-white transition-all ${enabled ? "left-11" : "left-1"}`} />
        </button>
      </div>
      {state.error && <p role="alert" className="mt-2 font-semibold text-red-600">{state.error}</p>}
    </form>
  );
}
