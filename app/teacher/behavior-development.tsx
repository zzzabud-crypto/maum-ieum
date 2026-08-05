"use client";

import { FormEvent, useMemo, useState } from "react";
import { generateNeisDraft, getObservationEvidence } from "../lib/analytics";
import { learningBehaviorDraft, subjectSpecialtyDrafts } from "../lib/learning-note-analytics";
import type { BehaviorDraft, BehaviorDraftStatus, ClassroomData } from "../lib/domain";

type Focus = "종합" | "배려·협력" | "자기관리·책임" | "배움·성찰";

function nominalEnding(text: string) {
  const cleaned = text.trim().replace(/[.!?]+$/g, "");
  if (/(함|임)$/.test(cleaned)) return `${cleaned}.`;
  if (cleaned.endsWith("하다")) return `${cleaned.slice(0, -2)}함.`;
  if (cleaned.endsWith("이다")) return `${cleaned.slice(0, -2)}임.`;
  return `${cleaned}함.`;
}

function buildDraft(data: ClassroomData, studentId: string, focus: Focus) {
  const base = generateNeisDraft(data, studentId);
  const observations = data.observations.filter((entry) => entry.studentId === studentId);
  const learningNotes = (data.learningNotes ?? []).filter((entry) => entry.studentId === studentId);
  if (focus === "배움·성찰") return nominalEnding(learningBehaviorDraft(data.learningNotes ?? [], studentId));
  if (base.startsWith("자동 초안")) {
    return learningNotes.length
      ? nominalEnding(learningBehaviorDraft(data.learningNotes ?? [], studentId))
      : "추천 근거가 부족하여 수업·생활 장면을 먼저 기록해야 함.";
  }
  const received = data.gratitude.filter((entry) => entry.receiverId === studentId);
  const focusRecords = focus === "배려·협력"
    ? received.filter((entry) => ["배려", "협력"].includes(entry.category))
    : focus === "자기관리·책임"
      ? received.filter((entry) => entry.category === "책임")
      : received;
  const latestObservation = [...observations].sort((a, b) => b.date.localeCompare(a.date))[0];
  if (focus === "종합" || !latestObservation) return nominalEnding(base);
  const focusPhrase = focus === "배려·협력"
    ? "친구의 의견을 존중하고 공동의 과제를 함께 해결하려는 태도"
    : "맡은 역할을 끝까지 수행하고 자신의 생활을 스스로 조절하려는 태도";
  return nominalEnding(`${latestObservation.text} ${focusRecords.length ? `관련 또래 칭찬이 ${focusRecords.length}회 확인되었으며, ` : ""}${focusPhrase}가 돋보임`);
}

function BehaviorEditor({
  data,
  studentId,
  saving,
  onSave,
}: {
  data: ClassroomData;
  studentId: string;
  saving: boolean;
  onSave: (draft: BehaviorDraft) => Promise<boolean>;
}) {
  const existing = [...(data.behaviorDrafts ?? [])]
    .filter((entry) => entry.studentId === studentId)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
  const [term, setTerm] = useState(existing?.term ?? "2026학년도 2학기");
  const [status, setStatus] = useState<BehaviorDraftStatus>(existing?.status ?? "초안");
  const [text, setText] = useState(existing?.text ?? buildDraft(data, studentId, "종합"));
  const [message, setMessage] = useState("");
  const student = data.students.find((entry) => entry.id === studentId)!;
  const evidence = getObservationEvidence(data, studentId);
  const subjectDrafts = subjectSpecialtyDrafts(data.learningNotes ?? [], studentId);
  const learningDraft = learningBehaviorDraft(data.learningNotes ?? [], studentId);
  const hasTeacherEvidence = evidence.observations.length > 0;
  const hasReviewableEvidence = hasTeacherEvidence || evidence.learningNotes.length > 0 || evidence.diaries.length > 0 || evidence.received.length > 0;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!hasReviewableEvidence) {
      setMessage("추천 근거가 없습니다. 관찰 메모나 배움노트를 먼저 추가해 주세요.");
      return;
    }
    if (text.trim().length < 20) {
      setMessage("행동발달 문구를 20자 이상 작성해 주세요.");
      return;
    }
    const finalText = nominalEnding(text);
    setText(finalText);
    const saved = await onSave({
      id: existing?.id ?? `BD-${studentId}-${Date.now()}`,
      studentId,
      term: term.trim().slice(0, 40),
      text: finalText.slice(0, 1200),
      status,
      updatedAt: new Date().toISOString(),
    });
    if (saved) setMessage("교사 검토용 문구를 저장했습니다.");
  }

  function copyDraft() {
    void navigator.clipboard.writeText(text).then(
      () => setMessage("문구를 클립보드에 복사했습니다."),
      () => setMessage("복사할 수 없습니다. 문구를 직접 선택해 주세요."),
    );
  }

  function copySubjectDraft(text: string) {
    void navigator.clipboard.writeText(text).then(
      () => setMessage("교과 특기사항 추천 문구를 복사했습니다."),
      () => setMessage("복사할 수 없습니다. 문구를 직접 선택해 주세요."),
    );
  }

  return (
    <section className="behavior-editor-grid">
      <article className="panel behavior-evidence-card">
        <p className="eyebrow">근거 먼저 확인</p>
        <h2>{student.displayName}의 기록 근거</h2>
        <div className="behavior-evidence-stats">
          <div><strong>{evidence.observations.length}</strong><span>교사 관찰</span></div>
          <div><strong>{evidence.received.length}</strong><span>또래 칭찬</span></div>
          <div><strong>{evidence.diaries.length}</strong><span>학생 성찰</span></div>
          <div><strong>{evidence.learningNotes.length}</strong><span>배움노트</span></div>
        </div>
        <p className={hasTeacherEvidence ? "evidence-ready" : "draft-warning"}>
          {hasTeacherEvidence ? "교사 관찰 근거가 있어 초안을 작성할 수 있습니다." : hasReviewableEvidence ? "배움노트·학생 기록으로 초안을 만들 수 있습니다. 저장 전 교사가 사실을 확인해 주세요." : "추천에 사용할 기록이 없습니다. 관찰 메모나 배움노트를 먼저 추가해 주세요."}
        </p>
        <div className="draft-focus-buttons" aria-label="문구 추천 유형">
          {(["종합", "배려·협력", "자기관리·책임", "배움·성찰"] as Focus[]).map((focus) => (
            <button key={focus} type="button" className={focus === "종합" ? "generate-draft-button" : ""} onClick={() => { setText(buildDraft(data, studentId, focus)); setMessage(`${focus} 데이터를 바탕으로 추천 문구를 생성했습니다.`); }}>{focus === "종합" ? "추천 문구 생성" : `${focus} 강조`}</button>
          ))}
        </div>
        <section className="learning-draft-box">
          <div><p className="eyebrow">배움노트 지식 연동</p><h3>교과 특기사항 추천</h3></div>
          <div>{subjectDrafts.slice(0, 6).map((entry) => <article key={entry.subject}><p>{entry.draft}</p><button type="button" onClick={() => copySubjectDraft(entry.draft)}>복사</button></article>)}{!subjectDrafts.length && <p className="empty-state">배움노트의 과목·지식 기록이 필요합니다.</p>}</div>
          <div className="learning-behavior-suggestion"><span>마음 기록 기반 행발 추천</span><p>{learningDraft}</p><button type="button" onClick={() => { setText(nominalEnding(learningDraft)); setMessage("배움노트의 마음 기록을 행동발달 문구에 적용했습니다."); }}>문구에 적용</button></div>
        </section>
      </article>

      <form className="panel behavior-writing-card" onSubmit={submit}>
        <div className="panel-heading">
          <div><p className="eyebrow">교사 작성·최종 확인</p><h2>행동발달 문구 편집</h2></div>
          <button type="button" className="outline-button" onClick={copyDraft}>복사</button>
        </div>
        <div className="behavior-meta-fields">
          <label>작성 기간<input value={term} onChange={(event) => setTerm(event.target.value)} maxLength={40} /></label>
          <label>검토 상태<select value={status} onChange={(event) => setStatus(event.target.value as BehaviorDraftStatus)}><option>초안</option><option>검토 완료</option></select></label>
        </div>
        <label className="behavior-textarea-label">문구
          <textarea value={text} onChange={(event) => setText(event.target.value)} rows={9} maxLength={1200} />
          <span>{text.length}/1200자</span>
        </label>
        <p className="behavior-safety-note">추천 문구는 입력 데이터를 바탕으로 만들며 문장 어미를 ‘~함.’ 또는 ‘~임.’으로 정리합니다. 공개 전 사실 여부와 낙인 표현을 교사가 직접 확인하세요.</p>
        {message && <p className="inline-notice" role="status">{message}</p>}
        <button className="teacher-primary behavior-save-button" disabled={saving || !hasReviewableEvidence}>{saving ? "저장 중…" : "교사 검토용 문구 저장"}</button>
      </form>
    </section>
  );
}

export function BehaviorDevelopmentDashboard({
  data,
  selectedId,
  saving,
  onSelect,
  onSave,
}: {
  data: ClassroomData;
  selectedId: string;
  saving: boolean;
  onSelect: (studentId: string) => void;
  onSave: (draft: BehaviorDraft) => Promise<boolean>;
}) {
  const activeStudents = useMemo(() => data.students.filter((student) => student.active), [data.students]);
  const safeSelectedId = activeStudents.some((student) => student.id === selectedId) ? selectedId : activeStudents[0]?.id ?? "";
  return (
    <section className="behavior-dashboard">
      <article className="panel behavior-intro">
        <div><p className="eyebrow">나이스 입력 전 교사 검토</p><h2>근거를 확인하며 행동발달 문구를 작성하세요</h2><p>규칙 기반 초안을 직접 고치고 저장할 수 있습니다. 자동 평가나 자동 전송 기능은 사용하지 않습니다.</p></div>
        <label>학생 선택<select value={safeSelectedId} onChange={(event) => onSelect(event.target.value)}>{activeStudents.map((student) => <option key={student.id} value={student.id}>{student.id} · {student.displayName}</option>)}</select></label>
      </article>
      {safeSelectedId && <BehaviorEditor key={`${safeSelectedId}-${data.behaviorDrafts?.filter((entry) => entry.studentId === safeSelectedId).length ?? 0}`} data={data} studentId={safeSelectedId} saving={saving} onSave={onSave} />}
    </section>
  );
}
