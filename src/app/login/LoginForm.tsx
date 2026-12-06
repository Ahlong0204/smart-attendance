"use client";

import { useActionState } from "react";
import { login, type LoginState } from "./actions";

export default function LoginForm() {
  const [state, action, pending] = useActionState<LoginState, FormData>(login, {});

  return (
    <form action={action} className="flex w-full max-w-sm flex-col gap-4">
      <label className="text-lg font-semibold" htmlFor="password">
        담당자 비밀번호
      </label>
      <input
        id="password"
        name="password"
        type="password"
        required
        autoFocus
        autoComplete="current-password"
        className="rounded-lg border-2 border-gray-300 p-4 text-xl text-black"
      />
      {state.error && <p role="alert" className="text-lg font-semibold text-red-600">{state.error}</p>}
      <button
        type="submit"
        disabled={pending}
        className="rounded-lg bg-blue-700 p-4 text-xl font-bold text-white disabled:opacity-50"
      >
        {pending ? "확인 중…" : "로그인"}
      </button>
    </form>
  );
}
