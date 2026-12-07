"use client";

export default function CancelCheckoutButton({ action, name }: { action: () => Promise<void>; name: string }) {
  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (!confirm(`${name} 님의 오늘 퇴교 기록과 설문 완료 표시를 취소할까요?\n(익명 설문 응답은 지워지지 않습니다.)`)) e.preventDefault();
      }}
    >
      <button className="rounded border border-red-500 px-2 py-1 text-sm text-red-600">오늘 퇴교 기록 취소</button>
    </form>
  );
}
