import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Minute — AI 회의록 요약",
  description: "DOCX 회의록을 OpenAI 또는 Gemini로 빠르게 요약하세요.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="ko"><body>{children}</body></html>;
}
