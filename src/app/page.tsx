import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { checkDatabase } from "@/lib/health";

export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 p-6 text-center">
      <Suspense fallback={<p className="text-2xl">연결 확인 중…</p>}>
        <Status />
      </Suspense>
      <p className="text-base text-gray-500">스마트 출결·설문 연동 시스템</p>
      <Link href="/admin" className="rounded-lg bg-blue-700 px-6 py-4 text-xl font-bold text-white">
        담당자 화면
      </Link>
    </main>
  );
}

async function Status() {
  await connection(); // 접속할 때마다 새로 확인
  const { ok, message } = await checkDatabase();

  return (
    <>
      <p className="text-7xl" aria-hidden>
        {ok ? "✅" : "❌"}
      </p>
      <h1 className={`text-4xl font-bold ${ok ? "text-green-600" : "text-red-600"}`}>
        {ok ? "연결 성공" : "연결 실패"}
      </h1>
      <p className="text-xl break-keep">{message}</p>
    </>
  );
}
