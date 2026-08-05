import type { Metadata } from "next";
import { StudentApp } from "./student-app";

export const metadata: Metadata = {
  title: "학생 마음 기록",
  description: "감정 체크인, 하루 기록, 감사 카드와 긍정 관계 설문을 안전하게 기록합니다.",
};

export default function Home() {
  return <StudentApp />;
}
