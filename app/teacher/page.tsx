import type { Metadata } from "next";
import { TeacherDashboard } from "./teacher-dashboard";

export const metadata: Metadata = {
  title: "교사용 대시보드",
  description: "학생의 마음·성찰·긍정 관계 기록을 교사의 실제 관찰과 함께 검토합니다.",
};

export default function TeacherPage() {
  return <TeacherDashboard />;
}
