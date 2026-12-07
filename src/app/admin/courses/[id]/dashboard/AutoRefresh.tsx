"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

const SECONDS = 10;

export default function AutoRefresh() {
  const router = useRouter();
  const [stamp, setStamp] = useState("");

  useEffect(() => {
    const mark = () =>
      setStamp(new Date().toLocaleTimeString("ko-KR", { timeZone: "Asia/Seoul", hour12: false }));
    mark();
    const id = setInterval(() => {
      if (document.visibilityState === "visible") {
        router.refresh();
        mark();
      }
    }, SECONDS * 1000);
    return () => clearInterval(id);
  }, [router]);

  return (
    <div className="flex items-center gap-3 text-sm text-gray-600 dark:text-gray-300">
      <span className="inline-block h-3 w-3 animate-pulse rounded-full bg-green-500" aria-hidden />
      <span>{SECONDS}초마다 자동 갱신{stamp && ` · 마지막 확인 ${stamp}`}</span>
      <button
        type="button"
        onClick={() => router.refresh()}
        className="rounded border-2 border-gray-400 px-3 py-1 font-semibold"
      >
        지금 새로고침
      </button>
    </div>
  );
}
