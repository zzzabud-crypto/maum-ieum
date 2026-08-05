"use client";

import { FormEvent, useMemo, useState } from "react";
import type {
  ClassroomData,
  StudentMetrics,
  TeacherObservation,
  TeacherTaskStatus,
} from "../lib/domain";

type WorkTask = {
  key: string;
  studentId: string;
  title: string;
  reason: string;
  priority: "높음" | "보통" | "순환";
};

const situations: NonNullable<TeacherObservation["situation"]>[] = ["수업", "모둠", "쉬는 시간", "급식", "행사", "기타"];
const templates: Array<{ label: string; category: TeacherObservation["category"]; text: string }> = [
  { label: "경청", category: "관계", text: "친구의 말을 끝까지 듣고 차례를 지켜 자신의 의견을 말함." },
  { label: "책임", category: "자기관리", text: "맡은 역할을 끝까지 수행하고 사용한 자료를 스스로 정리함." },
  { label: "도움", category: "협력", text: "어려워하는 친구에게 먼저 다가가 필요한 도움을 물어봄." },
  { label: "도전", category: "자기관리", text: "실수한 뒤 방법을 다시 살펴보고 끝까지 과제를 시도함." },
];

function daysBetween(a: string, b: string) {
  const start = new Date(`${a}T00:00:00Z`).getTime();
  const end = new Date(`${b}T00:00:00Z`).getTime();
  return Math.max(0, Math.round((end - start) / 86_400_000));
}

function buildTasks(data: ClassroomData, metrics: StudentMetrics[]): WorkTask[] {
  const referenceDate = data.emotions.reduce((latest, entry) => entry.date > latest ? entry.date : latest, "")
    || new Date().toISOString().slice(0, 10);
  const priorityOrder = { "높음": 0, "보통": 1, "순환": 2 } as const;

  return data.students.map((student) => {
    const metric = metrics.find((entry) => entry.studentId === student.id);
    const observations = data.observations
      .filter((entry) => entry.studentId === student.id)
      .sort((a, b) => b.date.localeCompare(a.date));
    if (metric?.signal === "관찰 필요") {
      return { key: `student-${student.id}`, studentId: student.id, title: "짧은 대화 제안", reason: metric.reasons[0] ?? "최근 기록을 함께 확인해 주세요.", priority: "높음" as const };
    }
    if (metric?.signal === "살펴보기") {
      return { key: `student-${student.id}`, studentId: student.id, title: "맥락 확인", reason: metric.reasons[0] ?? "다른 생활 장면도 관찰해 주세요.", priority: "보통" as const };
    }
    if (!observations.length) {
      return { key: `student-${student.id}`, studentId: student.id, title: "관찰 순환", reason: "아직 교사 관찰 메모가 없습니다.", priority: "순환" as const };
    }
    const elapsed = daysBetween(observations[0].date, referenceDate);
    return { key: `student-${student.id}`, studentId: student.id, title: "정기 관찰", reason: `최근 관찰 후 ${elapsed}일이 지났습니다.`, priority: "순환" as const };
  }).sort((a, b) => priorityOrder[a.priority] - priorityOrder[b.priority] || a.studentId.localeCompare(b.studentId));
}

export function WorkQueue({
  data,
  metrics,
  saving,
  onSelectStudent,
  onSaveObservation,
  onUpdateTask,
}: {
  data: ClassroomData;
  metrics: StudentMetrics[];
  saving: boolean;
  onSelectStudent: (studentId: string) => void;
  onSaveObservation: (observation: TeacherObservation) => Promise<boolean>;
  onUpdateTask: (task: WorkTask, status: TeacherTaskStatus) => Promise<void>;
}) {
  const tasks = useMemo(() => buildTasks(data, metrics), [data, metrics]);
  const statusMap = useMemo(() => {
    const map = new Map<string, TeacherTaskStatus>();
    [...(data.taskUpdates ?? [])]
      .sort((a, b) => a.updatedAt.localeCompare(b.updatedAt))
      .forEach((entry) => map.set(entry.taskKey, entry.status));
    return map;
  }, [data.taskUpdates]);
  const [studentId, setStudentId] = useState(data.students[0]?.id ?? "");
  const [situation, setSituation] = useState<NonNullable<TeacherObservation["situation"]>>("수업");
  const [category, setCategory] = useState<TeacherObservation["category"]>("관계");
  const [text, setText] = useState("");
  const openCount = tasks.filter((task) => !statusMap.has(task.key) || statusMap.get(task.key) === "추후 확인").length;

  async function submitObservation(event: FormEvent) {
    event.preventDefault();
    if (text.trim().length < 5 || !studentId) return;
    const saved = await onSaveObservation({
      studentId,
      date: new Date().toISOString().slice(0, 10),
      category,
      situation,
      text: text.trim().slice(0, 500),
    });
    if (saved) setText("");
  }

  return (
    <section className="teacher-workspace">
      <article className="panel work-inbox">
        <div className="panel-heading">
          <div><p className="eyebrow">오늘의 교사 확인함</p><h2>놓치지 않고, 한 명씩 확인해요</h2></div>
          <span className="work-count">미완료 {openCount}</span>
        </div>
        <p className="panel-caption">자동 진단이 아니라 기록 누락·변화·관찰 순환을 알려 주는 업무 목록입니다.</p>
        <div className="work-list">
          {tasks.slice(0, 10).map((task) => {
            const student = data.students.find((entry) => entry.id === task.studentId);
            const status = statusMap.get(task.key);
            return (
              <article key={task.key} className={`work-item ${status && status !== "추후 확인" ? "done" : ""}`}>
                <button className="work-student" onClick={() => onSelectStudent(task.studentId)}>
                  <span className={`priority-mark priority-${task.priority}`}>{task.priority}</span>
                  <span><strong>{student?.displayName}</strong><small>{task.title} · {task.reason}</small></span>
                </button>
                <div className="work-actions" aria-label={`${student?.displayName} 확인 상태`}>
                  {(["확인함", "대화함", "추후 확인"] as TeacherTaskStatus[]).map((nextStatus) => (
                    <button key={nextStatus} className={status === nextStatus ? "active" : ""} onClick={() => void onUpdateTask(task, nextStatus)} disabled={saving}>{nextStatus}</button>
                  ))}
                </div>
              </article>
            );
          })}
        </div>
      </article>

      <article className="panel quick-observation">
        <div className="panel-heading"><div><p className="eyebrow">10초 관찰 기록</p><h2>상황과 행동을 빠르게 남겨요</h2></div><span className="doodle-note">사실 중심!</span></div>
        <form onSubmit={submitObservation}>
          <div className="quick-fields">
            <label>학생<select value={studentId} onChange={(event) => setStudentId(event.target.value)}>{data.students.map((student) => <option key={student.id} value={student.id}>{student.displayName}</option>)}</select></label>
            <label>영역<select value={category} onChange={(event) => setCategory(event.target.value as TeacherObservation["category"])}><option>관계</option><option>자기관리</option><option>협력</option><option>기타</option></select></label>
          </div>
          <fieldset className="situation-picker"><legend>관찰 장면</legend>{situations.map((item) => <button type="button" key={item} className={situation === item ? "active" : ""} onClick={() => setSituation(item)}>{item}</button>)}</fieldset>
          <div className="template-chips" aria-label="빠른 문장 예시">{templates.map((template) => <button type="button" key={template.label} onClick={() => { setCategory(template.category); setText(template.text); }}>+ {template.label}</button>)}</div>
          <label>실제로 본 행동<textarea value={text} onChange={(event) => setText(event.target.value)} rows={4} maxLength={500} placeholder="예: 친구의 설명을 기다린 뒤 자신의 의견을 차분히 말함." required /></label>
          <button className="teacher-primary" disabled={saving || text.trim().length < 5}>{saving ? "저장 중…" : "관찰 기록 저장"}</button>
        </form>
      </article>
    </section>
  );
}
