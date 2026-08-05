"use client";

import { FormEvent, useMemo, useState } from "react";
import { relationshipChangeNotes, relationshipRoundSnapshots } from "../lib/analytics";
import type { ClassroomData, RelationshipConcern } from "../lib/domain";

function studentName(data: ClassroomData, studentId?: string) {
  if (!studentId) return "상대 학생 미지정";
  return data.students.find((student) => student.id === studentId)?.displayName ?? studentId;
}

export function RelationshipRoundsDashboard({
  data,
  selectedId,
  saving,
  onSelect,
  onSaveConcern,
}: {
  data: ClassroomData;
  selectedId: string;
  saving: boolean;
  onSelect: (studentId: string) => void;
  onSaveConcern: (concern: RelationshipConcern) => Promise<boolean>;
}) {
  const rounds = useMemo(() => [...new Set(data.relationships.map((edge) => edge.round))].sort(), [data.relationships]);
  const latestRound = rounds.at(-1) ?? new Date().toISOString().slice(0, 7);
  const safeSelectedId = data.students.some((student) => student.id === selectedId) ? selectedId : data.students[0]?.id ?? "";
  const snapshots = relationshipRoundSnapshots(data, safeSelectedId);
  const notes = relationshipChangeNotes(data, safeSelectedId);
  const latest = snapshots.at(-1);
  const previous = snapshots.at(-2);
  const chartMax = Math.max(1, ...snapshots.flatMap((snapshot) => [snapshot.incoming, snapshot.reciprocated, snapshot.uniqueConnections]));
  const chartX = (index: number) => snapshots.length <= 1 ? 360 : 56 + (index * 608) / (snapshots.length - 1);
  const chartY = (value: number) => 198 - (value / chartMax) * 146;
  const chartPoints = (key: "incoming" | "reciprocated" | "uniqueConnections") => snapshots.map((snapshot, index) => `${chartX(index)},${chartY(snapshot[key])}`).join(" ");
  const [studentA, setStudentA] = useState(safeSelectedId);
  const [studentB, setStudentB] = useState("");
  const [round, setRound] = useState(latestRound);
  const [situation, setSituation] = useState<RelationshipConcern["situation"]>("쉬는 시간");
  const [severity, setSeverity] = useState<RelationshipConcern["severity"]>("중간");
  const [status, setStatus] = useState<RelationshipConcern["status"]>("확인 필요");
  const [observation, setObservation] = useState("");
  const [message, setMessage] = useState("");

  const activeConcerns = [...(data.relationshipConcerns ?? [])].sort((a, b) => b.date.localeCompare(a.date));
  const latestEdges = data.relationships.filter((edge) => edge.round === latestRound);
  const latestPairs = new Set(latestEdges.map((edge) => [edge.from, edge.to].sort().join(":"))).size;
  const reciprocalPairs = new Set(latestEdges.filter((edge) => latestEdges.some((candidate) => candidate.from === edge.to && candidate.to === edge.from)).map((edge) => [edge.from, edge.to].sort().join(":"))).size;

  async function submitConcern(event: FormEvent) {
    event.preventDefault();
    if (!studentA || studentA === studentB || observation.trim().length < 5) {
      setMessage("학생과 실제로 확인한 장면을 5자 이상 입력해 주세요.");
      return;
    }
    const saved = await onSaveConcern({
      id: `RC-${Date.now()}`,
      studentIdA: studentA,
      studentIdB: studentB || undefined,
      date: new Date().toISOString().slice(0, 10),
      round,
      situation,
      observation: observation.trim().slice(0, 600),
      severity,
      status,
    });
    if (saved) {
      setObservation("");
      setMessage("교사 확인형 관계 어려움 기록을 저장했습니다.");
    }
  }

  return (
    <section className="relationship-rounds-dashboard">
      <article className="panel relationship-intro">
        <div><p className="eyebrow">다회차 비교 · 교사 전용</p><h2>마음과 관계의 변화를 회차별로 살펴보세요</h2><p>긍정 관계 선택의 증감, 상호 연결, 같은 시기의 마음 기록을 함께 봅니다. 변화는 심리 진단이 아니라 대화를 시작하기 위한 단서입니다.</p></div>
        <label>학생 선택<select value={safeSelectedId} onChange={(event) => onSelect(event.target.value)}>{data.students.map((student) => <option key={student.id} value={student.id}>{student.id} · {student.displayName}</option>)}</select></label>
      </article>

      <section className="relationship-summary-grid">
        <article><small>분석 회차</small><strong>{rounds.length}회</strong><p>{rounds.join(" → ") || "기록 없음"}</p></article>
        <article><small>최근 긍정 연결</small><strong>{latestPairs}쌍</strong><p>{latestRound} 회차의 서로 다른 연결</p></article>
        <article><small>최근 상호 연결</small><strong>{reciprocalPairs}쌍</strong><p>서로 선택한 관계</p></article>
        <article className="concern-summary"><small>교사 확인 관계 어려움</small><strong>{activeConcerns.filter((entry) => entry.status !== "해소 관찰").length}건</strong><p>학생 설문이 아닌 교사 확인 기록</p></article>
      </section>

      <section className="relationship-analysis-grid">
        <article className="panel round-trend-card">
          <div className="panel-heading"><div><p className="eyebrow">회차별 변화</p><h2>{studentName(data, safeSelectedId)}의 연결·마음 추이</h2></div><span>{previous && latest ? `${previous.round} → ${latest.round}` : latestRound}</span></div>
          {snapshots.length > 0 && <div className="round-change-chart">
            <div className="round-chart-legend"><span className="incoming">선택받음</span><span className="reciprocal">상호 연결</span><span className="connections">전체 연결</span></div>
            <svg viewBox="0 0 720 240" role="img" aria-labelledby="round-chart-title round-chart-desc">
              <title id="round-chart-title">회차별 관계 연결 변화 차트</title><desc id="round-chart-desc">선택받은 연결, 상호 연결, 전체 연결 수를 회차별 선으로 비교합니다.</desc>
              {[0, .25, .5, .75, 1].map((ratio) => <g key={ratio}><line x1="50" y1={198 - ratio * 146} x2="674" y2={198 - ratio * 146} className="chart-grid-line" /><text x="38" y={202 - ratio * 146} textAnchor="end" className="chart-axis-label">{Math.round(chartMax * ratio)}</text></g>)}
              <polyline points={chartPoints("incoming")} className="trend-line incoming" />
              <polyline points={chartPoints("reciprocated")} className="trend-line reciprocal" />
              <polyline points={chartPoints("uniqueConnections")} className="trend-line connections" />
              {snapshots.map((snapshot, index) => <g key={snapshot.round}>
                <circle cx={chartX(index)} cy={chartY(snapshot.incoming)} r="5" className="trend-dot incoming" /><text x={chartX(index)} y={chartY(snapshot.incoming) - 10} textAnchor="middle" className="trend-value incoming">{snapshot.incoming}</text>
                <circle cx={chartX(index)} cy={chartY(snapshot.reciprocated)} r="5" className="trend-dot reciprocal" />
                <circle cx={chartX(index)} cy={chartY(snapshot.uniqueConnections)} r="5" className="trend-dot connections" />
                <text x={chartX(index)} y="222" textAnchor="middle" className="chart-round-label">{snapshot.round}</text>
              </g>)}
            </svg>
            <div className="mood-change-strip">{snapshots.map((snapshot) => <div key={snapshot.round}><strong>{snapshot.round}</strong><span><i style={{ width: `${Math.round((snapshot.comfortableMoodRate ?? 0) * 100)}%` }} />편안·긍정 {snapshot.comfortableMoodRate === null ? "기록 없음" : `${Math.round(snapshot.comfortableMoodRate * 100)}%`}</span><span className="uncomfortable"><i style={{ width: `${Math.round((snapshot.uncomfortableMoodRate ?? 0) * 100)}%` }} />강한 불편 {snapshot.uncomfortableMoodRate === null ? "기록 없음" : `${Math.round(snapshot.uncomfortableMoodRate * 100)}%`}</span></div>)}</div>
          </div>}
          <div className="round-table" role="table" aria-label="회차별 관계와 마음 변화">
            <div className="round-row round-head" role="row"><span>회차</span><span>선택받음</span><span>상호</span><span>연결</span><span>편안·긍정</span><span>강한 불편</span></div>
            {snapshots.map((snapshot) => <div key={snapshot.round} className="round-row" role="row"><strong>{snapshot.round}</strong><span>{snapshot.incoming}건</span><span>{snapshot.reciprocated}건</span><span>{snapshot.uniqueConnections}명</span><span>{snapshot.comfortableMoodRate === null ? "-" : `${Math.round(snapshot.comfortableMoodRate * 100)}%`}</span><span>{snapshot.uncomfortableMoodRate === null ? "-" : `${Math.round(snapshot.uncomfortableMoodRate * 100)}%`}</span></div>)}
          </div>
          {!snapshots.length && <p className="empty-state">관계 설문 회차가 아직 없습니다.</p>}
        </article>

        <article className="panel relationship-notes-card">
          <p className="eyebrow">자동 설명 초안</p>
          <h2>변화 읽기</h2>
          <ul>{notes.map((note) => <li key={note}>{note}</li>)}</ul>
          <p className="behavior-safety-note">결석, 자리·모둠 변경, 설문 미참여만으로도 수치가 달라질 수 있습니다. 학생 면담과 여러 장면의 교사 관찰로 확인하세요.</p>
        </article>
      </section>

      <section className="relationship-concern-grid">
        <form className="panel concern-form" onSubmit={submitConcern}>
          <div><p className="eyebrow">학생 지목 설문 대신</p><h2>교사가 확인한 관계 어려움 기록</h2><p>갈등·배제·반복되는 불편을 해석 없이 사실 중심으로 적습니다.</p></div>
          <div className="concern-fields">
            <label>학생 A<select value={studentA} onChange={(event) => setStudentA(event.target.value)}>{data.students.map((student) => <option key={student.id} value={student.id}>{student.displayName}</option>)}</select></label>
            <label>학생 B(선택)<select value={studentB} onChange={(event) => setStudentB(event.target.value)}><option value="">상대 미지정</option>{data.students.filter((student) => student.id !== studentA).map((student) => <option key={student.id} value={student.id}>{student.displayName}</option>)}</select></label>
            <label>회차<input value={round} onChange={(event) => setRound(event.target.value)} maxLength={20} /></label>
            <label>장면<select value={situation} onChange={(event) => setSituation(event.target.value as RelationshipConcern["situation"])}><option>수업</option><option>모둠</option><option>쉬는 시간</option><option>급식</option><option>행사</option><option>온라인</option><option>기타</option></select></label>
            <label>확인 수준<select value={severity} onChange={(event) => setSeverity(event.target.value as RelationshipConcern["severity"])}><option>낮음</option><option>중간</option><option>높음</option></select></label>
            <label>진행 상태<select value={status} onChange={(event) => setStatus(event.target.value as RelationshipConcern["status"])}><option>확인 필요</option><option>대화 중</option><option>해소 관찰</option></select></label>
          </div>
          <textarea value={observation} onChange={(event) => setObservation(event.target.value)} rows={4} maxLength={600} placeholder="예: 쉬는 시간 놀이 규칙을 정하는 과정에서 두 학생이 목소리를 높였고, 교사가 각각의 설명을 따로 들음." />
          {message && <p className="inline-notice" role="status">{message}</p>}
          <button className="teacher-primary" disabled={saving}>{saving ? "저장 중…" : "관계 어려움 기록 저장"}</button>
        </form>

        <article className="panel concern-list-card">
          <div className="panel-heading"><div><p className="eyebrow">교사만 확인</p><h2>관계 어려움 누적 기록</h2></div><span>{activeConcerns.length}건</span></div>
          <div className="concern-list">
            {activeConcerns.map((concern) => <article key={concern.id} className={`severity-${concern.severity}`}><div><span>{concern.severity}</span><strong>{studentName(data, concern.studentIdA)}{concern.studentIdB ? ` ↔ ${studentName(data, concern.studentIdB)}` : ""}</strong><time>{concern.date} · {concern.situation}</time></div><p>{concern.observation}</p><small>{concern.round} · {concern.status}</small></article>)}
            {!activeConcerns.length && <p className="empty-state">교사가 확인해 기록한 관계 어려움이 없습니다.</p>}
          </div>
        </article>
      </section>
    </section>
  );
}
