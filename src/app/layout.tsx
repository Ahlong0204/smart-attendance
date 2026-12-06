import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "스마트 출결·설문",
  description: "스마트 출결·설문 연동 시스템",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
