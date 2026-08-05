"use client";

import { useMemo } from "react";
import { classEmotionSnapshots } from "../lib/analytics";
import type { ClassroomData, EmotionName } from "../lib/domain";

const emotionIcon: Record<EmotionName, string> = {
  기쁨: "😊",
  평온: "🙂",
  기대: "✨",
  걱정: "😟",
  속상함: "😢",
  화남: "😠",
  피곤함: "😴",
};

function scoreTone(score: number) {
  if (score >= 75) return "comfortable";
  if (score >= 55) return "balanced";
  return "check";
}

function shortDate(date: string) {
  const [, month, day] = date.split("-");
  return `${Number(month)}/${Number(day)}`;
}

export function ClassEmotionDashboard({ data, onSelectStudent }: { data: ClassroomData; onSelectStudent: (studentId: string) => void }) {
  const snapshots = useMemo(() => classEmotionSnapshots(data), [data]);
  const latest = snapshots.at(-1);
  const studentRows = data.students.filter((student) => student.active).map((student) => {
    const log = latest?.logs.find((entry) => entry.studentId === student.id);
    return { student, log };
  });
  const lowCount = latest?.logs.filter((entry) => entry.score < 55).length ?? 0;

  return (
    <section className="panel class-emotion-panel" aria-label="오늘의 우리반 감정 점수">
      <div className="class-emotion-heading">
        <div><p className="eyebrow">최근 체크인 · {latest ? shortDate(latest.date) : "기록 없음"}</p><h2>오늘의 우리반 마음 점수</h2><p>점수는 감정과 강도를 보기 쉽게 환산한 참고값입니다.</p></div>
        <div className={`class-score ${scoreTone(latest?.average ?? 0)}`}><strong>{latest?.average ?? "-"}</strong><span>학급 평균</span></div>
        <div className="emotion-mini-stat"><strong>{latest?.recorded ?? 0}/{data.students.filter((student) => student.active).length}</strong><span>참여</span></div>
        <div className="emotion-mini-stat check"><strong>{lowCount}</strong><span>짧은 확인</span></div>
      </div>

      <div className="emotion-overview-grid">
        <article className="emotion-trend-card">
          <div className="compact-heading"><strong>학급 평균 변화</strong><span>최근 {Math.min(7, snapshots.length)}회</span></div>
          <div className="emotion-bar-chart" role="img" aria-label="회차별 학급 마음 점수 막대그래프">
            {snapshots.slice(-7).map((snapshot) => (
              <div className="emotion-bar-column" key={snapshot.date} title={`${snapshot.date} 평균 ${snapshot.average}점`}>
                <strong>{snapshot.average}</strong>
                <i className={scoreTone(snapshot.average)} style={{ height: `${Math.max(12, snapshot.average)}%` }} />
                <span>{shortDate(snapshot.date)}</span>
              </div>
            ))}
          </div>
          <p>높고 낮음보다 변화가 이어지는지 살펴보세요.</p>
        </article>

        <article className="student-emotion-card">
          <div className="compact-heading"><strong>학생별 한눈 보기</strong><span>학생을 누르면 성장 기록으로 이동</span></div>
          <div className="student-emotion-grid">
            {studentRows.map(({ student, log }) => (
              <button type="button" key={student.id} className={log ? scoreTone(log.score) : "missing"} onClick={() => onSelectStudent(student.id)}>
                <span>{log ? emotionIcon[log.emotion] : "–"}</span>
                <small>{student.displayName}</small>
                <strong>{log?.score ?? "미참여"}</strong>
              </button>
            ))}
          </div>
        </article>
      </div>
      <p className="emotion-score-note">※ 능력·성격·정신건강 점수가 아닙니다. 낮은 점수는 당일 감정 기록을 바탕으로 교사가 짧게 안부를 확인할 신호입니다.</p>
    </section>
  );
}
