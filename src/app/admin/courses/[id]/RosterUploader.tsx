"use client";

import { useRef, useState, useTransition } from "react";
import { previewRoster, saveRoster } from "./actions";
import type { RosterResult } from "@/lib/roster";

export default function RosterUploader({ courseId }: { courseId: string }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [result, setResult] = useState<RosterResult | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  const formData = () => {
    const f = fileRef.current?.files?.[0];
    const fd = new FormData();
    if (f) fd.set("file", f);
    return fd;
  };

  const onPreview = () => {
    setMessage(null);
    startTransition(async () => setResult(await previewRoster(courseId, formData())));
  };

  const onSave = () => {
    startTransition(async () => {
      const r = await saveRoster(courseId, formData());
      if (r.ok) {
        setResult(null);
        if (fileRef.current) fileRef.current.value = "";
        setMessage({ ok: true, text: `${r.count}명을 저장했습니다.` });
      } else {
        setMessage({ ok: false, text: r.error });
      }
    });
  };

  const rows = result?.ok ? result.rows : [];
  const errorCount = result?.ok ? result.errorCount : 0;

  return (
    <div className="flex flex-col gap-4">
      <p className="text-gray-600 dark:text-gray-400">
        엑셀에서 저장한 CSV 파일을 올려 주세요. (열 순서: 이름, 소속, 연락처뒷4자리 / UTF-8, EUC-KR 모두 가능)
      </p>
      <input
        ref={fileRef}
        type="file"
        accept=".csv,text/csv"
        onChange={() => { setResult(null); setMessage(null); }}
        className="rounded-lg border-2 border-dashed border-gray-400 p-4 text-lg"
      />
      <button
        type="button"
        onClick={onPreview}
        disabled={pending}
        className="rounded-lg bg-blue-700 p-4 text-xl font-bold text-white disabled:opacity-50"
      >
        {pending ? "처리 중…" : "미리보기"}
      </button>

      {message && (
        <p role="status" className={`text-lg font-semibold ${message.ok ? "text-green-700" : "text-red-600"}`}>
          {message.text}
        </p>
      )}
      {result && !result.ok && <p role="alert" className="text-lg font-semibold text-red-600">{result.error}</p>}

      {result?.ok && (
        <>
          <p className="text-lg font-semibold">
            총 {rows.length}명 · {errorCount === 0 ? (
              <span className="text-green-700">오류 없음</span>
            ) : (
              <span className="text-red-600">오류 {errorCount}행</span>
            )}
          </p>
          <div className="overflow-x-auto rounded-xl border">
            <table className="w-full text-left">
              <thead className="bg-gray-100 dark:bg-gray-800">
                <tr>
                  <th className="p-2">줄</th><th className="p-2">이름</th><th className="p-2">소속</th>
                  <th className="p-2">뒷4자리</th><th className="p-2">검사 결과</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.line} className={r.errors.length ? "bg-red-50 text-red-800 dark:bg-red-950 dark:text-red-200" : ""}>
                    <td className="p-2">{r.line}</td>
                    <td className="p-2">{r.name}</td>
                    <td className="p-2">{r.org}</td>
                    <td className="p-2">{r.phone}</td>
                    <td className="p-2">{r.errors.length ? r.errors.join(" / ") : "정상"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {errorCount > 0 ? (
            <p className="font-semibold text-red-600">
              오류가 있는 행을 파일에서 고친 뒤 다시 선택해 주세요. 오류가 없어야 저장할 수 있습니다.
            </p>
          ) : (
            <button
              type="button"
              onClick={onSave}
              disabled={pending}
              className="rounded-lg bg-green-700 p-4 text-xl font-bold text-white disabled:opacity-50"
            >
              {pending ? "저장 중…" : `확인했습니다. ${rows.length}명 저장`}
            </button>
          )}
        </>
      )}
    </div>
  );
}
