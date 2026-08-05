"use client";

import { useMemo } from "react";
import type { ClassroomData, StudentMetrics } from "../lib/domain";

type TimelineEvent = {
  key: string;
  date: string;
  kind: "마음" | "성찰" | "칭찬" | "관찰" | "상담";
  title: string;
  detail: string;
};

const eventIcons: Record<TimelineEvent["kind"], string> = {
  마음: "○",
  성찰: "✎",
  칭찬: "★",
  관찰: "◎",
  상담: "✓",
};

export type DomainIndicator = {
  key: string;
  label: string;
  score: number;
  average: number;
  evidence: string;
  suggestion: string;
};

export function buildDomainIndicators(data: ClassroomData, metrics: StudentMetrics[], studentId: string): DomainIndicator[] {
  const rawFor = (id: string) => {
    const emotions = data.emotions.filter((entry) => entry.studentId === id);
    const diaries = data.diaries.filter((entry) => entry.studentId === id);
    const learningNotes = (data.learningNotes ?? []).filter((entry) => entry.studentId === id);
    const received = data.gratitude.filter((entry) => entry.receiverId === id);
    const observations = data.observations.filter((entry) => entry.studentId === id);
    const metric = metrics.find((entry) => entry.studentId === id);
    return {
      mind: new Set(emotions.map((entry) => entry.emotion)).size + emotions.filter((entry) => entry.note).length * .5,
      reflection: diaries.reduce((sum, entry) => sum + (entry.type === "세 줄" ? 3 : entry.type === "한 문장" ? 2 : 1), 0) + Math.min(20, new Set(learningNotes.map((entry) => entry.date)).size) * .5,
      care: received.length + observations.filter((entry) => ["협력", "관계"].includes(entry.category)).length * 2,
      relation: (metric?.incoming ?? 0) + (metric?.outgoing ?? 0) + (metric?.reciprocated ?? 0) * 2,
    };
  };
  const allRaw = data.students.map((entry) => rawFor(entry.id));
  const selected = rawFor(studentId);
  const definitions = [
    { key: "mind" as const, label: "마음 표현", evidence: `${data.emotions.filter((entry) => entry.studentId === studentId).length}회 마음 기록`, suggestion: "서로 다른 감정 이름과 편안해지는 방법을 말로 표현해 보기" },
    { key: "reflection" as const, label: "성찰 기록", evidence: `${data.diaries.filter((entry) => entry.studentId === studentId).length}건 하루 기록·${new Set((data.learningNotes ?? []).filter((entry) => entry.studentId === studentId).map((entry) => entry.date)).size}일 배움노트`, suggestion: "사실·감정·다음 행동을 세 문장으로 연결해 보기" },
    { key: "care" as const, label: "배려·협력", evidence: `${data.gratitude.filter((entry) => entry.receiverId === studentId).length}건 칭찬·${data.observations.filter((entry) => entry.studentId === studentId).length}건 관찰`, suggestion: "구체적인 배려 행동을 작은 학급 역할로 이어 보기" },
    { key: "relation" as const, label: "관계 참여", evidence: `최근 연결 ${(metrics.find((entry) => entry.studentId === studentId)?.incoming ?? 0) + (metrics.find((entry) => entry.studentId === studentId)?.outgoing ?? 0)}건`, suggestion: "부담이 적은 짝·모둠 활동에서 먼저 할 수 있는 행동 한 가지 정하기" },
  ];
  return definitions.map((definition) => {
    const max = Math.max(1, ...allRaw.map((entry) => entry[definition.key]));
    const averageRaw = allRaw.reduce((sum, entry) => sum + entry[definition.key], 0) / Math.max(1, allRaw.length);
    return { ...definition, score: Math.round((selected[definition.key] / max) * 100), average: Math.round((averageRaw / max) * 100) };
  });
}

function radarPoint(index: number, value: number) {
  const angle = -Math.PI / 2 + index * (Math.PI / 2);
  const radius = 76 * value / 100;
  return `${150 + Math.cos(angle) * radius},${112 + Math.sin(angle) * radius}`;
}

function makeTimeline(data: ClassroomData, studentId: string): TimelineEvent[] {
  const events: TimelineEvent[] = [];
  data.emotions.filter((entry) => entry.studentId === studentId).forEach((entry, index) => events.push({
    key: `emotion-${entry.date}-${index}`,
    date: entry.date,
    kind: "마음",
    title: `${entry.emotion} · ${entry.intensity}단계`,
    detail: entry.note || "학생이 오늘의 마음을 기록했습니다.",
  }));
  data.diaries.filter((entry) => entry.studentId === studentId).forEach((entry, index) => events.push({
    key: `diary-${entry.date}-${index}`,
    date: entry.date,
    kind: "성찰",
    title: `${entry.type} 하루 기록`,
    detail: entry.text,
  }));
  data.gratitude.filter((entry) => entry.receiverId === studentId).forEach((entry, index) => events.push({
    key: `praise-${entry.date}-${entry.senderId}-${index}`,
    date: entry.date,
    kind: "칭찬",
    title: `${entry.category} 행동을 또래가 발견함`,
    detail: entry.action,
  }));
  data.observations.filter((entry) => entry.studentId === studentId).forEach((entry, index) => events.push({
    key: `observation-${entry.date}-${index}`,
    date: entry.date,
    kind: "관찰",
    title: `${entry.situation ? `${entry.situation} · ` : ""}${entry.category} 관찰`,
    detail: entry.text,
  }));
  (data.counseling ?? []).filter((entry) => entry.studentId === studentId).forEach((entry) => events.push({
    key: `counseling-${entry.id}`,
    date: entry.date,
    kind: "상담",
    title: `상담 기록 · ${entry.status}`,
    detail: `${entry.summary} 다음 지원: ${entry.nextAction}`,
  }));
  return events.sort((a, b) => b.date.localeCompare(a.date) || b.kind.localeCompare(a.kind, "ko"));
}

export function GrowthTimeline({
  data,
  metrics,
  selectedId,
  onSelect,
}: {
  data: ClassroomData;
  metrics: StudentMetrics[];
  selectedId: string;
  onSelect: (studentId: string) => void;
}) {
  const student = data.students.find((entry) => entry.id === selectedId) ?? data.students[0];
  const metric = metrics.find((entry) => entry.studentId === student.id);
  const timeline = useMemo(() => makeTimeline(data, student.id), [data, student.id]);
  const observations = data.observations.filter((entry) => entry.studentId === student.id);
  const praise = data.gratitude.filter((entry) => entry.receiverId === student.id);
  const uniquePraisePeers = new Set(praise.map((entry) => entry.senderId)).size;
  const counseling = (data.counseling ?? []).filter((entry) => entry.studentId === student.id);
  const domains = useMemo(() => buildDomainIndicators(data, metrics, student.id), [data, metrics, student.id]);
  const strength = [...domains].sort((a, b) => (b.score - b.average) - (a.score - a.average))[0];
  const growthArea = [...domains].sort((a, b) => (a.score - a.average) - (b.score - b.average))[0];

  return (
    <section className="growth-layout">
      <aside className="panel growth-student-picker">
        <div><p className="eyebrow">학생 선택</p><h2>성장 기록 보기</h2></div>
        <div className="growth-student-list">
          {data.students.map((entry) => (
            <button key={entry.id} className={entry.id === student.id ? "active" : ""} onClick={() => onSelect(entry.id)}>
              <span>{entry.id.slice(-2)}</span><strong>{entry.displayName}</strong>
            </button>
          ))}
        </div>
      </aside>

      <div className="growth-content">
        <article className="panel growth-hero">
          <div className="profile-avatar">{student.id.slice(-2)}</div>
          <div><p className="eyebrow">{student.id} · 비교나 등수 없이</p><h2>{student.displayName}의 성장 타임라인</h2><p>학생의 자기표현, 또래가 발견한 강점, 교사의 실제 관찰과 상담을 시간순으로 함께 봅니다.</p></div>
          <span className={`signal-pill ${metric?.signal === "관찰 필요" ? "observe" : metric?.signal === "살펴보기" ? "watch" : "stable"}`}>{metric?.signal ?? "확인"}</span>
        </article>

        <section className="growth-summary" aria-label="학생 성장 기록 요약">
          <article><small>교사 관찰</small><strong>{observations.length}건</strong><p>서로 다른 생활 장면의 사실 기록</p></article>
          <article><small>칭찬 근거</small><strong>{praise.length}건</strong><p>서로 다른 친구 {uniquePraisePeers}명이 발견</p></article>
          <article><small>마음·성찰</small><strong>{data.emotions.filter((entry) => entry.studentId === student.id).length + data.diaries.filter((entry) => entry.studentId === student.id).length + new Set((data.learningNotes ?? []).filter((entry) => entry.studentId === student.id).map((entry) => entry.date)).size}건</strong><p>마음·하루·배움노트 기록</p></article>
          <article><small>상담 후속</small><strong>{counseling.filter((entry) => entry.status === "예정").length}건</strong><p>다시 확인할 지원 약속</p></article>
        </section>

        <article className="panel domain-insight-panel">
          <div className="panel-heading"><div><p className="eyebrow">영역별 강점·성장 기회</p><h2>{student.displayName}의 기록 기반 한눈 분석</h2><p>학생 기록을 학급 평균과 비교해 어디에 근거가 많이·적게 쌓였는지 보여 줍니다.</p></div><span>평가·등수 아님</span></div>
          <div className="domain-visual-grid">
            <div className="radar-chart-wrap">
              <svg viewBox="0 0 300 240" role="img" aria-labelledby="domain-radar-title domain-radar-desc">
                <title id="domain-radar-title">영역별 기록 신호 방사형 차트</title><desc id="domain-radar-desc">마음 표현, 성찰 기록, 배려 협력, 관계 참여의 학생 값과 학급 평균을 비교합니다.</desc>
                {[25, 50, 75, 100].map((level) => <polygon key={level} points={domains.map((_, index) => radarPoint(index, level)).join(" ")} className="radar-grid" />)}
                {domains.map((_, index) => <line key={index} x1="150" y1="112" x2={radarPoint(index, 100).split(",")[0]} y2={radarPoint(index, 100).split(",")[1]} className="radar-axis" />)}
                <polygon points={domains.map((domain, index) => radarPoint(index, domain.average)).join(" ")} className="radar-average" />
                <polygon points={domains.map((domain, index) => radarPoint(index, domain.score)).join(" ")} className="radar-student" />
                {domains.map((domain, index) => { const [x, y] = radarPoint(index, 115).split(","); return <text key={domain.key} x={x} y={y} textAnchor="middle" dominantBaseline="middle" className="radar-label">{domain.label}</text>; })}
              </svg>
              <div className="domain-legend"><span className="student">학생 기록</span><span className="average">학급 평균</span></div>
            </div>
            <div className="domain-bar-list">{domains.map((domain) => <article key={domain.key}><div><strong>{domain.label}</strong><span>{domain.score}점 <small>학급 평균 {domain.average}</small></span></div><div className="domain-bar"><i className="average-marker" style={{ left: `${domain.average}%` }} /><b style={{ width: `${domain.score}%` }} /></div><p>{domain.evidence}</p></article>)}</div>
          </div>
          <div className="domain-insight-summary"><article className="strength"><span>상대적 강점</span><strong>{strength.label}</strong><p>{strength.evidence}이 확인됩니다. 실제 관찰 장면과 함께 강점을 구체적으로 칭찬해 주세요.</p></article><article className="growth"><span>더 살펴볼 영역</span><strong>{growthArea.label}</strong><p>{growthArea.suggestion}. 낮은 값은 약점 단정이 아니라 기록 부족일 수도 있습니다.</p></article></div>
          <p className="behavior-safety-note">점수는 능력 검사 결과가 아니라 현재 앱에 쌓인 기록량과 관계 참여 신호를 0~100으로 환산한 참고값입니다. 결석·입력 누락·활동 기회 차이를 먼저 확인하세요.</p>
        </article>

        <article className="panel timeline-panel">
          <div className="panel-heading"><div><p className="eyebrow">최근 기록부터</p><h2>변화 과정</h2></div><span>{timeline.length}개 기록</span></div>
          <div className="timeline-list">
            {timeline.slice(0, 18).map((entry) => (
              <article key={entry.key} className={`timeline-event kind-${entry.kind}`}>
                <time>{entry.date}</time>
                <span className="timeline-icon" aria-hidden="true">{eventIcons[entry.kind]}</span>
                <div><small>{entry.kind}</small><strong>{entry.title}</strong><p>{entry.detail}</p></div>
              </article>
            ))}
            {!timeline.length && <p className="empty-state">아직 모인 기록이 없습니다.</p>}
          </div>
        </article>
      </div>
    </section>
  );
}
