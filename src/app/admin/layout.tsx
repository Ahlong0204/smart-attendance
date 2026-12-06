import { Suspense } from "react";
import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { logout } from "@/app/login/actions";

export const metadata = { title: "담당자 화면" };

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <Suspense fallback={<p className="p-6 text-xl">불러오는 중…</p>}>
      <Gate>{children}</Gate>
    </Suspense>
  );
}

// 로그인하지 않았으면 /login 으로 보낸다 (담당자 화면 전체에 적용)
async function Gate({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return (
    <div className="mx-auto w-full max-w-5xl p-4 sm:p-6">
      <header className="mb-6 flex items-center justify-between border-b pb-4">
        <Link href="/admin" className="text-2xl font-bold">
          스마트 출결·설문 · 담당자
        </Link>
        <nav className="flex items-center gap-3">
          <Link href="/admin/classroom" className="rounded-lg bg-blue-700 px-4 py-2 text-lg font-semibold text-white">
            강의실 화면
          </Link>
        <form action={logout}>
          <button className="rounded-lg border-2 border-gray-400 px-4 py-2 text-lg font-semibold">
            로그아웃
          </button>
        </form>
        </nav>
      </header>
      {children}
    </div>
  );
}
