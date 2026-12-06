import LoginForm from "./LoginForm";

export const metadata = { title: "담당자 로그인" };

export default function LoginPage() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-8 p-6">
      <h1 className="text-3xl font-bold">담당자 로그인</h1>
      <LoginForm />
    </main>
  );
}
