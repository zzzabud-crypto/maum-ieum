"use client";

import { useMemo, useState } from "react";
import type { ClassroomData, PraiseCategory } from "../lib/domain";

const praiseCategories: PraiseCategory[] = ["배려", "협력", "책임", "정직", "도전", "기타"];

function quoteCsv(value: string | number) {
  const text = String(value);
  const protectedText = /^[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${protectedText.replaceAll('"', '""')}"`;
}

export function PraiseDashboard({ data }: { data: ClassroomData }) {
  const dates = useMemo(
    () => [...new Set(data.gratitude.map((entry) => entry.date))].sort(),
    [data.gratitude],
  );
  const [startDate, setStartDate] = useState(dates[0] ?? "");
  const [endDate, setEndDate] = useState(dates.at(-1) ?? "");
  const [selectedId, setSelectedId] = useState("");

  const praiseRecords = useMemo(
    () => data.gratitude.filter((entry) =>
      (!startDate || entry.date >= startDate) && (!endDate || entry.date <= endDate),
    ),
    [data.gratitude, endDate, startDate],
  );

  const summaries = useMemo(() => data.students.map((student) => {
    const received = praiseRecords.filter((entry) => entry.receiverId === student.id);
    const categoryCounts = Object.fromEntries(
      praiseCategories.map((category) => [category, received.filter((entry) => entry.category === category).length]),
    ) as Record<PraiseCategory, number>;
    return {
      student,
      received,
      receivedCount: received.length,
      uniqueSenders: new Set(received.map((entry) => entry.senderId)).size,
      observationCount: data.observations.filter((entry) => entry.studentId === student.id).length,
      categoryCounts,
    };
  }).sort((a, b) =>
    b.receivedCount - a.receivedCount
    || b.uniqueSenders - a.uniqueSenders
    || a.student.displayName.localeCompare(b.student.displayName, "ko"),
  ), [data.observations, data.students, praiseRecords]);

  const selected = summaries.find((entry) => entry.student.id === selectedId) ?? summaries[0];
  const maxPraise = Math.max(1, ...summaries.map((entry) => entry.receivedCount));
  const uniquePairs = new Set(praiseRecords.map((entry) => `${entry.senderId}:${entry.receiverId}`)).size;
  const studentsPraised = new Set(praiseRecords.map((entry) => entry.receiverId)).size;
  const categoryTotals = praiseCategories.map((category) => ({
    category,
    count: praiseRecords.filter((entry) => entry.category === category).length,
  })).sort((a, b) => b.count - a.count);
  const leadingCategory = categoryTotals[0]?.count ? categoryTotals[0] : null;

  function studentName(studentId: string) {
    return data.students.find((student) => student.id === studentId)?.displayName ?? studentId;
  }

  function exportPraiseCsv() {
    const rows: Array<Array<string | number>> = [[
      "학생번호", "학생명", "칭찬누적", "서로다른추천학생", "교사관찰", ...praiseCategories, "칭찬근거",
    ]];
    for (const summary of summaries) {
      rows.push([
        summary.student.id,
        summary.student.displayName,
        summary.receivedCount,
        summary.uniqueSenders,
        summary.observationCount,
        ...praiseCategories.map((category) => summary.categoryCounts[category]),
        summary.received.map((entry) => `${entry.date} ${entry.category}: ${entry.action}`).join(" | "),
      ]);
    }
    const csv = `\uFEFF${rows.map((row) => row.map(quoteCsv).join(",")).join("\r\n")}`;
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `maum-ieum-praise-${startDate || "all"}-${endDate || "all"}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  return (
    <section className="praise-dashboard">
      <article className="panel praise-intro">
        <div>
          <p className="eyebrow">🔒 교사 전용 · 모범어린이 추천 참고자료</p>
          <h2>칭찬을 횟수보다 근거로 살펴보세요</h2>
          <p>이 화면은 교사 인증 뒤에만 열립니다. 친구들이 발견한 구체적 행동과 서로 다른 추천 학생 수를 함께 보여주며, 자동 순위나 수상자를 결정하지 않습니다.</p>
        </div>
        <div className="praise-toolbar">
          <label>시작일<input type="date" value={startDate} max={endDate || undefined} onChange={(event) => setStartDate(event.target.value)} /></label>
          <label>종료일<input type="date" value={endDate} min={startDate || undefined} onChange={(event) => setEndDate(event.target.value)} /></label>
          <button className="teacher-primary" onClick={exportPraiseCsv}>칭찬 기록 CSV</button>
        </div>
      </article>

      <section className="praise-summary-grid" aria-label="칭찬 기록 요약">
        <article><small>누적 칭찬</small><strong>{praiseRecords.length}건</strong><p>선택 기간에 작성된 구체적 칭찬</p></article>
        <article><small>칭찬받은 학생</small><strong>{studentsPraised}명</strong><p>전체 {data.students.length}명 중 기록이 있는 학생</p></article>
        <article><small>서로 다른 연결</small><strong>{uniquePairs}쌍</strong><p>반복 횟수와 구분해 보는 추천 관계</p></article>
        <article><small>많이 발견된 강점</small><strong>{leadingCategory?.category ?? "기록 없음"}</strong><p>{leadingCategory ? `${leadingCategory.count}건의 구체적 행동` : "칭찬이 쌓이면 표시됩니다"}</p></article>
      </section>

      <section className="praise-layout">
        <article className="panel praise-table-panel">
          <div className="panel-heading"><div><p className="eyebrow">누적 현황</p><h2>학생별 칭찬 기록</h2></div><span>{startDate || "전체"} ~ {endDate || "전체"}</span></div>
          <div className="praise-table" role="list">
            {summaries.map((summary) => (
              <button key={summary.student.id} className={selected?.student.id === summary.student.id ? "active" : ""} onClick={() => setSelectedId(summary.student.id)}>
                <span className="praise-avatar">{summary.student.id.slice(-2)}</span>
                <span className="praise-student"><strong>{summary.student.displayName}</strong><small>추천 학생 {summary.uniqueSenders}명 · 교사 관찰 {summary.observationCount}건</small><i><b style={{ width: `${(summary.receivedCount / maxPraise) * 100}%` }} /></i></span>
                <span className="praise-total">{summary.receivedCount}<small>건</small></span>
              </button>
            ))}
          </div>
        </article>

        <article className="panel praise-detail">
          {selected && <>
            <div className="panel-heading"><div><p className="eyebrow">{selected.student.id}</p><h2>{selected.student.displayName}의 칭찬 근거</h2></div><strong>{selected.receivedCount}건</strong></div>
            <div className="praise-category-summary">
              {praiseCategories.map((category) => <span key={category} className={selected.categoryCounts[category] ? "has-record" : ""}>{category} <b>{selected.categoryCounts[category]}</b></span>)}
            </div>
            <div className="praise-reason-list">
              {[...selected.received].sort((a, b) => b.date.localeCompare(a.date)).map((entry, index) => (
                <blockquote key={`${entry.date}-${entry.senderId}-${index}`}>
                  <div><span>{entry.category}</span><time>{entry.date}</time></div>
                  <p>“{entry.action}”</p>
                  <small>작성 학생: {studentName(entry.senderId)}</small>
                </blockquote>
              ))}
              {!selected.received.length && <p className="empty-state">선택 기간에 받은 칭찬 기록이 없습니다.</p>}
            </div>
          </>}
        </article>
      </section>

      <article className="panel praise-fairness">
        <div><p className="eyebrow">시상 전 확인</p><h2>인기투표가 되지 않도록 4가지를 함께 봅니다</h2></div>
        <ol>
          <li><span>1</span><p><strong>서로 다른 추천 학생 수</strong>한 친구의 반복 추천과 여러 친구의 일관된 관찰을 구분합니다.</p></li>
          <li><span>2</span><p><strong>구체적인 행동</strong>“착해요”보다 언제 어떤 도움을 주었는지 확인합니다.</p></li>
          <li><span>3</span><p><strong>교사의 실제 관찰</strong>수업·생활 장면에서 같은 강점이 확인되는지 살펴봅니다.</p></li>
          <li><span>4</span><p><strong>학교의 공식 기준</strong>횟수만으로 자동 선정하지 않고 시상 기준과 기간을 적용합니다.</p></li>
        </ol>
      </article>
    </section>
  );
}
