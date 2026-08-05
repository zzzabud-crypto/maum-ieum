import type { Metadata } from "next";
import { headers } from "next/headers";
import "./globals.css";

const description = "학생의 마음·성찰·긍정 관계 기록을 교사의 관찰과 함께 안전하게 살펴보는 학급 웹앱";

export async function generateMetadata(): Promise<Metadata> {
  const requestHeaders = await headers();
  const host = requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host") ?? "localhost:3000";
  const isLoopback = host.startsWith("localhost") || host.startsWith("127.0.0.1") || host.startsWith("[::1]");
  const protocol = requestHeaders.get("x-forwarded-proto") ?? (isLoopback ? "http" : "https");
  const socialImage = `${protocol}://${host}/og.png`;

  return {
    title: {
      default: "우리반 마음 이음",
      template: "%s · 우리반 마음 이음",
    },
    description,
    icons: {
      icon: "/favicon.svg",
      shortcut: "/favicon.svg",
    },
    openGraph: {
      title: "우리반 마음 이음",
      description,
      locale: "ko_KR",
      type: "website",
      images: [{ url: socialImage, width: 1200, height: 630, alt: "우리반 마음 이음" }],
    },
    twitter: {
      card: "summary_large_image",
      title: "우리반 마음 이음",
      description,
      images: [socialImage],
    },
  };
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
