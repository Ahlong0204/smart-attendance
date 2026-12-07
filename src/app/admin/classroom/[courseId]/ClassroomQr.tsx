"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";

const WINDOW_SECONDS = 30;

export default function ClassroomQr({ courseId, type }: { courseId: string; type: "in" | "out" }) {
  const [qr, setQr] = useState<{ dataUrl: string; url: string; endAt: number } | null>(null);
  const [left, setLeft] = useState(WINDOW_SECONDS);
  const [error, setError] = useState<string | null>(null);
  const [fullscreen, setFullscreen] = useState(false);

  // 전체 화면 상태 추적 (Esc로 나가도 버튼 표시가 맞게 바뀐다)
  useEffect(() => {
    const onChange = () => setFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  function toggleFullscreen() {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen?.();
  }

  // 시간창이 바뀔 때마다 서버에서 새 토큰을 받아 QR을 다시 그린다
  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setTimeout>;

    async function load() {
      try {
        const r = await fetch(`/api/admin/qr-token?courseId=${courseId}&type=${type}`, { cache: "no-store" });
        if (r.status === 401) {
          if (alive) setError("로그인이 만료되었습니다. 다시 로그인해 주세요.");
          return;
        }
        if (!r.ok) throw new Error("token");
        const d: { token: string; remainingMs: number } = await r.json();
        const url = `${window.location.origin}/attend/${courseId}?type=${type}&t=${encodeURIComponent(d.token)}`;
        const dataUrl = await QRCode.toDataURL(url, { width: 720, margin: 2, errorCorrectionLevel: "M" });
        if (!alive) return;
        setQr({ dataUrl, url, endAt: performance.now() + d.remainingMs });
        setLeft(Math.ceil(d.remainingMs / 1000));
        setError(null);
        timer = setTimeout(load, d.remainingMs + 150);
      } catch {
        if (!alive) return;
        setError("QR을 불러오지 못했습니다. 다시 시도하는 중…");
        timer = setTimeout(load, 3000);
      }
    }

    void load();
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [courseId, type]);

  // 남은 시간 표시
  useEffect(() => {
    if (!qr) return;
    const id = setInterval(() => setLeft(Math.max(0, Math.ceil((qr.endAt - performance.now()) / 1000))), 250);
    return () => clearInterval(id);
  }, [qr]);

  return (
    <div className="flex flex-col items-center gap-4">
      {/* 스크롤해도 항상 화면 오른쪽 아래에 보이는 버튼 */}
      <button
        type="button"
        onClick={toggleFullscreen}
        className="fixed right-4 bottom-4 z-50 rounded-xl bg-gray-900 px-5 py-3 text-xl font-bold text-white shadow-lg"
      >
        {fullscreen ? "✕ 전체 화면 끝내기 (Esc)" : "⛶ 전체 화면 보기"}
      </button>
      {error && <p role="alert" className="text-xl font-semibold text-red-600">{error}</p>}

      <div className="flex aspect-square w-[min(80vw,60vh)] items-center justify-center rounded-2xl border-4 border-gray-800 bg-white p-2">
        {qr ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={qr.dataUrl} alt="출결 QR 코드" className="h-full w-full" style={{ imageRendering: "pixelated" }} />
        ) : (
          <p className="text-xl text-gray-500">QR 만드는 중…</p>
        )}
      </div>

      <div className="w-[min(80vw,60vh)]">
        <p className="mb-1 text-center text-2xl font-bold">
          {qr ? `다음 QR까지 ${left}초` : " "}
        </p>
        <div className="h-4 overflow-hidden rounded-full bg-gray-200">
          <div
            className="h-full rounded-full bg-blue-700 transition-[width] duration-300 ease-linear"
            style={{ width: `${(left / WINDOW_SECONDS) * 100}%` }}
          />
        </div>
      </div>

      <div className="flex flex-wrap justify-center gap-3">
        {qr && (
          <a href={qr.url} target="_blank" rel="noreferrer" className="rounded-lg border-2 border-amber-500 px-4 py-2 text-lg font-semibold">
            시험용: 이 QR 주소 열기
          </a>
        )}
      </div>
    </div>
  );
}
