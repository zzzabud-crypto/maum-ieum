"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import type { LearningNote } from "./lib/domain";

const weekdays = [
  { label: "월", offset: 0 }, { label: "화", offset: 1 }, { label: "수", offset: 2 }, { label: "목", offset: 3 }, { label: "금", offset: 4 },
];

const treeStages = [
  { min: 0, label: "씨앗", icon: "🌰", guide: "배움 한 줄로 씨앗을 깨워요" },
  { min: 10, label: "새싹", icon: "🌱", guide: "꾸준히 적으며 새싹을 키워요" },
  { min: 30, label: "튼튼한 줄기", icon: "🌿", guide: "지식과 마음을 함께 돌아봐요" },
  { min: 50, label: "꽃 피는 나무", icon: "🌳", guide: "배운 내용을 내 말로 설명해요" },
  { min: 70, label: "열매 맺은 나무", icon: "🍎", guide: "70일의 배움 습관이 열매가 되었어요" },
];

function isoLocal(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function mondayOf(value: string) {
  const date = new Date(`${value}T12:00:00`);
  const day = date.getDay();
  date.setDate(date.getDate() - (day === 0 ? 6 : day - 1));
  return date;
}

export function LearningNoteTab({ studentId, notes, saving, onSave }: {
  studentId: string;
  notes: LearningNote[];
  saving: boolean;
  onSave: (note: LearningNote) => Promise<boolean>;
}) {
  const today = isoLocal(new Date());
  const [selectedDate, setSelectedDate] = useState(today);
  const [period, setPeriod] = useState(1);
  const [subject, setSubject] = useState("");
  const [knowledge, setKnowledge] = useState("");
  const [feeling, setFeeling] = useState("");
  const [message, setMessage] = useState("");
  const studentNotes = useMemo(() => notes.filter((entry) => entry.studentId === studentId), [notes, studentId]);
  const participationDays = useMemo(() => new Set(studentNotes.map((entry) => entry.date)).size, [studentNotes]);
  const stage = [...treeStages].reverse().find((entry) => participationDays >= entry.min) ?? treeStages[0];
  const nextStage = treeStages.find((entry) => entry.min > participationDays);
  const monday = mondayOf(selectedDate);

  useEffect(() => {
    const existing = [...studentNotes].reverse().find((entry) => entry.date === selectedDate && entry.period === period);
    setSubject(existing?.subject ?? "");
    setKnowledge(existing?.knowledge ?? "");
    setFeeling(existing?.feeling ?? "");
    setMessage("");
  }, [period, selectedDate, studentNotes]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!subject.trim() || knowledge.trim().length < 2 || feeling.trim().length < 2) {
      setMessage("과목과 지식·마음을 모두 적어 주세요.");
      return;
    }
    const saved = await onSave({ studentId, date: selectedDate, period, subject: subject.trim().slice(0, 40), knowledge: knowledge.trim().slice(0, 600), feeling: feeling.trim().slice(0, 300) });
    setMessage(saved ? `${selectedDate} ${period}교시 배움노트를 저장했습니다.` : "저장하지 못했습니다. 잠시 뒤 다시 시도해 주세요.");
  }

  return (
    <section className="learning-note-shell">
      <header className="learning-note-top">
        <article className="learning-tree-card">
          <div className="learning-tree-icon" aria-label={`배움나무 ${stage.label}`}>{stage.icon}</div>
          <div><p className="eyebrow">나의 배움나무</p><h2>{stage.label}</h2><p>{stage.guide}</p></div>
          <div className="tree-progress"><span><b style={{ width: `${Math.min(100, (participationDays / 70) * 100)}%` }} /></span><strong>{participationDays}/70일</strong><small>{nextStage ? `${nextStage.min - participationDays}일 더 쓰면 ${nextStage.label}` : "열매 완성! 90일까지 이어 가요"}</small></div>
        </article>
        <label className="learning-calendar">날짜 선택<input type="date" value={selectedDate} onChange={(event) => setSelectedDate(event.target.value)} /></label>
      </header>

      <nav className="weekday-tabs" aria-label="요일 선택">{weekdays.map((weekday) => { const date = new Date(monday); date.setDate(monday.getDate() + weekday.offset); const value = isoLocal(date); return <button type="button" key={weekday.label} className={selectedDate === value ? "active" : ""} onClick={() => setSelectedDate(value)}><strong>{weekday.label}</strong><span>{value.slice(5).replace("-", "/")}</span></button>; })}</nav>

      <article className="learning-note-card">
        <nav className="period-tabs" aria-label="교시 선택">{[1, 2, 3, 4, 5, 6].map((item) => { const completed = studentNotes.some((entry) => entry.date === selectedDate && entry.period === item); return <button type="button" key={item} className={period === item ? "active" : ""} onClick={() => setPeriod(item)}>{completed && <i>✓</i>}{item}교시</button>; })}</nav>
        <form onSubmit={submit}>
          <div className="learning-note-heading"><div><p className="eyebrow">{selectedDate} · {period}교시</p><h2>오늘 무엇을 배우고 느꼈나요?</h2></div><label>과목<input value={subject} onChange={(event) => setSubject(event.target.value)} maxLength={40} placeholder="예: 국어" /></label></div>
          <label><strong>지식 · 설명</strong><span>이 시간에 배운 내용을 간단히 적어 주세요.</span><textarea value={knowledge} onChange={(event) => setKnowledge(event.target.value)} rows={4} maxLength={600} placeholder="예: 글의 중심 생각은 반복되는 낱말과 문장을 살펴 찾을 수 있다." /></label>
          <label><strong>마음 · 느낌</strong><span>이 시간에 느꼈던 느낌을 적어 주세요.</span><textarea value={feeling} onChange={(event) => setFeeling(event.target.value)} rows={3} maxLength={300} placeholder="예: 처음에는 어려웠지만 친구에게 설명하고 나니 자신감이 생겼다." /></label>
          {message && <p className="inline-notice" role="status">{message}</p>}
          <button className="primary-button" disabled={saving}>{saving ? "저장 중…" : `${period}교시 배움노트 저장`}</button>
        </form>
      </article>
      <aside className="learning-tree-steps" aria-label="배움나무 성장 단계">{treeStages.map((item) => <div key={item.label} className={participationDays >= item.min ? "reached" : ""}><span>{item.icon}</span><strong>{item.label}</strong><small>{item.min === 0 ? "첫 기록" : `${item.min}일`}</small></div>)}</aside>
    </section>
  );
}
