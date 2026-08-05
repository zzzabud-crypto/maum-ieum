"use client";

import { useMemo } from "react";
import { emotionComfortScore, relationshipRoundSnapshots } from "../lib/analytics";
import { learningBehaviorDraft, subjectSpecialtyDrafts } from "../lib/learning-note-analytics";
import type { ClassroomData, StudentMetrics } from "../lib/domain";
import { buildDomainIndicators } from "./growth-timeline";

function shortDate(date?: string) {
  if (!date) return "-";
  const [year, month, day] = date.split("-");
  return `${year}.${Number(month)}.${Number(day)}`;
}

export function StudentFinalReport({ data, metrics, selectedId, onSelect }: {
  data: ClassroomData;
  metrics: StudentMetrics[];
  selectedId: string;
  onSelect: (studentId: string) => void;
}) {
  const student = data.students.find((entry) => entry.id === selectedId) ?? data.students[0];
  const metric = metrics.find((entry) => entry.studentId === student.id);
  const emotionLogs = useMemo(() => data.emotions
    .filter((entry) => entry.studentId === student.id)
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-7), [data.emotions, student.id]);
  const latestEmotion = emotionLogs.at(-1);
  const domains = useMemo(() => buildDomainIndicators(data, metrics, student.id), [data, metrics, student.id]);
  const relationshipRounds = useMemo(() => relationshipRoundSnapshots(data, student.id), [data, student.id]);
  const praise = data.gratitude.filter((entry) => entry.receiverId === student.id).sort((a, b) => b.date.localeCompare(a.date));
  const observations = data.observations.filter((entry) => entry.studentId === student.id).sort((a, b) => b.date.localeCompare(a.date));
  const counseling = (data.counseling ?? []).filter((entry) => entry.studentId === student.id).sort((a, b) => b.date.localeCompare(a.date));
  const behavior = (data.behaviorDrafts ?? []).filter((entry) => entry.studentId === student.id).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
  const subjectDrafts = subjectSpecialtyDrafts(data.learningNotes ?? [], student.id);
  const learningBehavior = learningBehaviorDraft(data.learningNotes ?? [], student.id);
  const latestRound = relationshipRounds.at(-1);
  const learningDays = new Set((data.learningNotes ?? []).filter((entry) => entry.studentId === student.id).map((entry) => entry.date)).size;
  const concernCount = (data.relationshipConcerns ?? []).filter((entry) => entry.studentIdA === student.id || entry.studentIdB === student.id).length;

  return (
    <section className="final-report-dashboard">
      <article className="panel final-report-toolbar no-print">
        <div><p className="eyebrow">모든 탭의 핵심을 한 장에</p><h2>학생별 최종 리포트</h2></div>
        <label>학생<select value={student.id} onChange={(event) => onSelect(event.target.value)}>{data.students.filter((entry) => entry.active).map((entry) => <option key={entry.id} value={entry.id}>{entry.id} · {entry.displayName}</option>)}</select></label>
        <button className="teacher-primary" onClick={() => window.print()}>인쇄·PDF 저장</button>
      </article>

      <article className="final-report-page">
        <header className="final-report-header">
          <div><p>우리반 마음 이음 · 교사 확인용</p><h2>{student.displayName} 한눈 리포트</h2><span>{student.id} · 최근 기록 {shortDate(latestEmotion?.date)}</span></div>
          <strong className={`report-signal ${metric?.signal === "관찰 필요" ? "observe" : metric?.signal === "살펴보기" ? "watch" : "stable"}`}>{metric?.signal ?? "확인"}</strong>
        </header>

        <section className="final-report-kpis">
          <div><span>최근 마음</span><strong>{latestEmotion ? emotionComfortScore(latestEmotion) : "-"}</strong><small>{latestEmotion ? `${latestEmotion.emotion} · ${latestEmotion.intensity}단계` : "기록 없음"}</small></div>
          <div><span>최근 관계 연결</span><strong>{latestRound?.uniqueConnections ?? 0}</strong><small>선택·선택받음 합산</small></div>
          <div><span>또래 칭찬</span><strong>{praise.length}</strong><small>{new Set(praise.map((entry) => entry.senderId)).size}명의 친구</small></div>
          <div><span>교사 관찰</span><strong>{observations.length}</strong><small>사실 중심 기록</small></div>
        </section>
        <section className="report-mini-counts"><span>하루 기록 <strong>{data.diaries.filter((entry) => entry.studentId === student.id).length}</strong></span><span>배움노트 <strong>{learningDays}일</strong></span><span>상담 <strong>{counseling.length}</strong></span><span>교사 관계 확인 <strong>{concernCount}</strong></span><span>행발 문구 <strong>{behavior ? 1 : 0}</strong></span></section>

        <section className="final-report-charts">
          <article>
            <div className="report-section-title"><strong>마음 변화</strong><span>최근 7회</span></div>
            <div className="report-emotion-bars">{emotionLogs.map((entry) => { const score = emotionComfortScore(entry); return <div key={entry.date}><strong>{score}</strong><i style={{ height: `${score}%` }} /><span>{entry.date.slice(5).replace("-", "/")}</span></div>; })}</div>
          </article>
          <article>
            <div className="report-section-title"><strong>영역별 기록 신호</strong><span>평가·등수 아님</span></div>
            <div className="report-domain-bars">{domains.map((domain) => <div key={domain.key}><span>{domain.label}</span><i><b style={{ width: `${domain.score}%` }} /></i><strong>{domain.score}</strong></div>)}</div>
          </article>
        </section>

        <section className="final-report-middle">
          <article>
            <div className="report-section-title"><strong>관계 변화</strong><span>{relationshipRounds.length}회차</span></div>
            <div className="report-relationship-list">{relationshipRounds.map((round) => <div key={round.round}><span>{round.round}</span><i><b style={{ width: `${Math.min(100, round.uniqueConnections * 16)}%` }} /></i><strong>{round.uniqueConnections}명</strong><small>상호 {round.reciprocated}</small></div>)}</div>
          </article>
          <article className="report-evidence-summary">
            <div><span>최근 칭찬</span><p>{praise[0]?.action ?? "아직 칭찬 기록이 없습니다."}</p></div>
            <div><span>최근 관찰</span><p>{observations[0]?.text ?? "교사 관찰 메모를 추가해 주세요."}</p></div>
            <div><span>상담 후속</span><p>{counseling[0]?.nextAction ?? "현재 등록된 상담 후속 약속이 없습니다."}</p></div>
          </article>
        </section>

        <section className="final-report-writing">
          <div className="report-writing-grid">
            <div><div className="report-section-title"><strong>교과 특기사항 추천</strong><span>배움노트 지식</span></div>{subjectDrafts.slice(0, 3).map((entry) => <p key={entry.subject}>{entry.draft}</p>)}{!subjectDrafts.length && <p>배움노트 지식 기록이 필요합니다.</p>}</div>
            <div><div className="report-section-title"><strong>행동발달 종합 메모</strong><span>{behavior?.status ?? "추천"}</span></div><p>{behavior?.text ?? learningBehavior}</p></div>
          </div>
        </section>

        <footer>이 리포트는 앱에 입력된 기록을 요약한 교사 검토용 자료이며 진단·평가·학생 간 비교 자료가 아닙니다.</footer>
      </article>
    </section>
  );
}
