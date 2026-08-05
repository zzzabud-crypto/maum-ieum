"use client";

import { FormEvent, useMemo, useState } from "react";
import { generateParentComment, getObservationEvidence } from "../lib/analytics";
import type { ClassroomData, CounselingRecord, PraiseCategory, StudentMetrics } from "../lib/domain";

function dateAfter(days: number) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}

export function CounselingDashboard({
  data,
  metrics,
  selectedId,
  saving,
  onSelect,
  onSave,
}: {
  data: ClassroomData;
  metrics: StudentMetrics[];
  selectedId: string;
  saving: boolean;
  onSelect: (studentId: string) => void;
  onSave: (record: CounselingRecord) => Promise<boolean>;
}) {
  const student = data.students.find((entry) => entry.id === selectedId) ?? data.students[0];
  const metric = metrics.find((entry) => entry.studentId === student.id);
  const evidence = getObservationEvidence(data, student.id);
  const parentComment = generateParentComment(data, student.id);
  const [summary, setSummary] = useState("");
  const [nextAction, setNextAction] = useState("");
  const [followUpDate, setFollowUpDate] = useState(() => dateAfter(7));
  const [notice, setNotice] = useState("");

  function selectStudent(studentId: string) {
    setSummary("");
    setNextAction("");
    setFollowUpDate(dateAfter(7));
    setNotice("");
    onSelect(studentId);
  }

  const strengths = useMemo(() => {
    const counts = new Map<PraiseCategory, number>();
    evidence.received.forEach((entry) => counts.set(entry.category, (counts.get(entry.category) ?? 0) + 1));
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);
  }, [evidence.received]);
  const questions = [
    "최근 학교에서 스스로 뿌듯했던 순간은 언제였니?",
    metric?.recentLowMoodCount ? "요즘 마음이 조금 편해지는 시간이나 사람은 누구니?" : "학교에서 가장 편안하게 느끼는 시간은 언제니?",
    (metric?.incoming ?? 0) <= 1 ? "친구와 함께할 때 어떤 활동이 가장 편하니?" : "친구들과 지낼 때 계속 이어가고 싶은 좋은 점은 무엇이니?",
  ];
  const recentObservation = evidence.observations.at(-1)?.text ?? "최근 교사 관찰 메모가 없어 상담에서 생활 장면을 먼저 확인할 필요가 있음.";
  const focus = metric?.recentLowMoodCount
    ? "감정을 먼저 인정하고, 불편했던 장면과 편안해지는 조건을 학생의 말로 확인"
    : (metric?.incoming ?? 0) <= 1
      ? "친구 관계를 평가하지 않고, 편하게 참여할 수 있는 장면과 작은 도움을 확인"
      : "이미 보이는 강점을 학생이 스스로 설명하게 하고 다음 도전으로 연결";
  const counselingTechniques = [
    { step: "01", name: "감정 인정", purpose: "바로 해결책을 말하기 전에 학생이 느낀 감정을 단정하지 않고 되비춥니다.", script: `“${student.displayName}가 그때 어떤 마음이었는지 선생님이 함부로 정하지 않고 듣고 싶어. 천천히 말해 줄래?”` },
    { step: "02", name: "열린 질문", purpose: "‘왜 그랬어?’보다 언제·어디서·무엇이 있었는지를 차례로 묻습니다.", script: `“그 일이 시작되기 전에는 무엇을 하고 있었니? 그다음에는 어떤 일이 있었니?”` },
    { step: "03", name: "마음과 행동 구분", purpose: "감정은 받아들이되 지켜야 할 행동의 경계는 짧고 분명하게 말합니다.", script: `“속상한 마음은 이해해. 다만 서로 상처 주는 말은 멈추고, 필요한 것을 말로 부탁하는 방법을 같이 찾아보자.”` },
    { step: "04", name: "작은 약속", purpose: "학생이 해 볼 수 있는 한 가지 행동과 교사가 도울 한 가지 행동을 함께 정합니다.", script: `“다음번에 네가 먼저 해 볼 한 가지와 선생님이 도울 한 가지를 정해 볼까?”` },
  ];
  const recommendedSummary = `상담 전 확인 근거: ${recentObservation}\n상담 초점: ${focus}.\n학생의 말: [학생이 표현한 사실과 감정을 직접 기록]\n교사 확인: [추가로 관찰하거나 확인할 장면 기록]`;
  const recommendedNextAction = metric?.recentLowMoodCount
    ? "학생과 편안해지는 방법 한 가지를 정하고, 7일 동안 수업·쉬는 시간의 모습을 관찰한 뒤 다시 대화하기."
    : (metric?.incoming ?? 0) <= 1
      ? "학생이 부담 없이 참여할 수 있는 짝·모둠 역할 한 가지를 함께 정하고, 다음 활동 후 느낌을 다시 확인하기."
      : "학생이 자신의 강점을 사용할 수 있는 작은 역할 한 가지를 선택하고, 실행 장면을 구체적으로 칭찬한 뒤 다시 확인하기.";
  const records = [...(data.counseling ?? [])]
    .filter((entry) => entry.studentId === student.id)
    .sort((a, b) => b.date.localeCompare(a.date));

  const packText = [
    `[${student.displayName} 상담 준비팩]`,
    `강점: ${strengths.length ? strengths.map(([category, count]) => `${category} ${count}건`).join(", ") : "교사 관찰 후 작성"}`,
    `최근 교사 관찰: ${evidence.observations.at(-1)?.text ?? "관찰 메모 필요"}`,
    `상담 질문: ${questions.join(" / ")}`,
    `보호자 설명 초안: ${parentComment}`,
    "※ 교사가 실제 관찰과 상담 내용을 확인하여 수정합니다.",
  ].join("\n");

  async function copyPack() {
    try {
      await navigator.clipboard.writeText(packText);
      setNotice("상담 준비팩을 복사했습니다.");
    } catch {
      setNotice("복사할 수 없습니다. 화면의 내용을 직접 선택해 주세요.");
    }
  }

  function applyRecommendedDraft() {
    setSummary(recommendedSummary);
    setNextAction(recommendedNextAction);
    setNotice("추천 상담 내용을 작성 칸에 넣었습니다. 학생의 실제 말을 반영해 고친 뒤 저장하세요.");
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (summary.trim().length < 5 || nextAction.trim().length < 3) return;
    const saved = await onSave({
      id: `C-${Date.now()}`,
      studentId: student.id,
      date: new Date().toISOString().slice(0, 10),
      summary: summary.trim().slice(0, 800),
      nextAction: nextAction.trim().slice(0, 400),
      followUpDate,
      status: "예정",
    });
    if (saved) {
      setSummary("");
      setNextAction("");
      setNotice("상담 내용과 후속 확인일을 저장했습니다.");
    }
  }

  return (
    <section className="counseling-dashboard">
      <article className="panel counseling-header">
        <div><p className="eyebrow">상담·보호자 면담 준비팩</p><h2>흩어진 기록을 대화 준비로 바꿔요</h2><p>다른 학생의 이름이나 관계 순위는 넣지 않고, 강점·변화·질문·다음 지원만 정리합니다.</p></div>
        <label>학생 선택<select value={student.id} onChange={(event) => selectStudent(event.target.value)}>{data.students.map((entry) => <option key={entry.id} value={entry.id}>{entry.displayName}</option>)}</select></label>
      </article>

      {notice && <p className="dashboard-notice" role="status">{notice}</p>}

      <article className="panel counseling-technique-panel">
        <div className="panel-heading"><div><p className="eyebrow">공개 상담 원칙을 교실 대화로 적용</p><h2>감정 인정 → 사실 확인 → 경계 → 작은 약속</h2></div><button className="teacher-primary" onClick={applyRecommendedDraft}>추천 내용을 기록 칸에 넣기</button></div>
        <p className="counseling-reference-note">오은영 박사의 공개 상담 콘텐츠에서 반복되는 감정 공감·아이 관점의 대화 원칙과 교육부·Wee의 경청 안내를 참고해 교사용 문장으로 새로 구성했습니다. 오은영 박사의 직접 자문이나 진단은 아닙니다. <a href="https://www.youtube.com/watch?v=Ekyr5yQw6lA" target="_blank" rel="noreferrer">공개 콘텐츠</a> · <a href="https://www.wee.go.kr/fileDownload?bbsId=BOARD00001&fileDownType=C&fileId=IsXghtmfWR&fileSn=1&menuKey=OqsCyukvsk" target="_blank" rel="noreferrer">Wee 안내자료</a></p>
        <div className="counseling-focus-box"><span>이 학생의 추천 초점</span><strong>{focus}</strong></div>
        <div className="counseling-technique-grid">{counselingTechniques.map((technique) => <article key={technique.step}><span>{technique.step}</span><h3>{technique.name}</h3><p>{technique.purpose}</p><blockquote>{technique.script}</blockquote></article>)}</div>
        <div className="recommended-counseling-content"><div><small>상담 내용 작성 예시</small><p>{recommendedSummary}</p></div><div><small>추천 후속 지원</small><p>{recommendedNextAction}</p></div></div>
        <p className="behavior-safety-note">이 자료는 상담 준비를 돕는 문장 틀입니다. 자해·폭력·학대·학교폭력 등 긴급하거나 전문적인 사안은 앱 추천보다 학교 위기 대응 매뉴얼과 전문 상담 절차를 우선하세요.</p>
      </article>

      <section className="counseling-grid">
        <article className="panel counseling-pack">
          <div className="panel-heading"><div><p className="eyebrow">면담 전 한눈에</p><h2>{student.displayName} 상담 준비팩</h2></div><button className="outline-button" onClick={() => void copyPack()}>준비팩 복사</button></div>
          <section className="strength-strip">
            {strengths.length ? strengths.map(([category, count]) => <span key={category}><small>발견된 강점</small><strong>{category}</strong><b>{count}건</b></span>) : <p className="empty-state">또래 칭찬과 교사 관찰이 쌓이면 강점이 표시됩니다.</p>}
          </section>
          <div className="counseling-section"><h3>최근 구체적 근거</h3><p>{evidence.observations.at(-1)?.text ?? "교사 관찰 메모를 먼저 추가해 주세요."}</p></div>
          <div className="counseling-section"><h3>학생에게 물어볼 질문</h3><ol>{questions.map((question) => <li key={question}>{question}</li>)}</ol></div>
          <div className="counseling-section parent-script"><h3>보호자 설명 초안</h3><p>{parentComment}</p><small>교사가 실제 관찰과 상담 맥락에 맞게 고쳐서 사용합니다.</small></div>
        </article>

        <article className="panel counseling-form-panel">
          <div><p className="eyebrow">상담 후 바로 기록</p><h2>합의한 지원과 확인일</h2></div>
          <form onSubmit={submit}>
            <label>상담 핵심 내용<textarea value={summary} onChange={(event) => setSummary(event.target.value)} maxLength={800} rows={5} placeholder="예: 모둠 활동에서 말할 기회를 기다리는 점이 어렵다고 이야기함." required /></label>
            <label>함께 정한 다음 행동<textarea value={nextAction} onChange={(event) => setNextAction(event.target.value)} maxLength={400} rows={3} placeholder="예: 다음 모둠 활동에서 첫 번째 의견 말하기를 시도하고 교사가 확인하기." required /></label>
            <label>다시 확인할 날짜<input type="date" value={followUpDate} onChange={(event) => setFollowUpDate(event.target.value)} required /></label>
            <button className="teacher-primary" disabled={saving || summary.trim().length < 5 || nextAction.trim().length < 3}>{saving ? "저장 중…" : "상담·후속 일정 저장"}</button>
          </form>
        </article>
      </section>

      <article className="panel follow-up-panel">
        <div className="panel-heading"><div><p className="eyebrow">후속관리</p><h2>다시 확인할 약속</h2></div><span>{records.filter((entry) => entry.status === "예정").length}건 예정</span></div>
        <div className="follow-up-list">
          {records.map((record) => (
            <article key={record.id} className={record.status === "완료" ? "complete" : ""}>
              <time>{record.followUpDate}</time>
              <div><strong>{record.nextAction}</strong><p>{record.summary}</p></div>
              {record.status === "예정" ? <button className="outline-button" disabled={saving} onClick={() => void onSave({ ...record, status: "완료" })}>확인 완료</button> : <span className="complete-chip">완료</span>}
            </article>
          ))}
          {!records.length && <p className="empty-state">저장된 상담·후속 일정이 없습니다.</p>}
        </div>
      </article>
    </section>
  );
}
