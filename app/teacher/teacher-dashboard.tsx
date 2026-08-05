"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { NetworkCanvas } from "./network-canvas";
import { PraiseDashboard } from "./praise-dashboard";
import { WorkQueue } from "./work-queue";
import { GrowthTimeline } from "./growth-timeline";
import { CounselingDashboard } from "./counseling-dashboard";
import { BehaviorDevelopmentDashboard } from "./behavior-development";
import { ClassRosterDashboard } from "./class-roster";
import { RelationshipRoundsDashboard } from "./relationship-rounds";
import { SafetyGuide } from "./safety-guide";
import { ClassEmotionDashboard } from "./class-emotion-dashboard";
import { StudentFinalReport } from "./student-final-report";
import { DEMO_TEACHER, demoClassroom } from "../lib/demo-data";
import { DEMO_LEARNING_NOTES_CHANGE_EVENT, DEMO_LEARNING_NOTES_STORAGE_KEY, readDemoLearningNotes } from "../lib/demo-learning-notes";
import { defaultSafetyFeatures, readDemoSafetyFeatures, writeDemoSafetyFeatures } from "../lib/safety-features";
import type {
  BehaviorDraft,
  ClassroomData,
  CounselingRecord,
  RelationshipConcern,
  SafetyFeatureKey,
  StudentRosterEntry,
  TeacherObservation,
  TeacherTaskStatus,
} from "../lib/domain";
import {
  calculateMetrics,
  classroomSummary,
  generateNeisDraft,
  generateParentComment,
  getObservationEvidence,
} from "../lib/analytics";
import {
  addTeacherObservation,
  gasConfig,
  isDemoMode,
  loadDashboard,
  loginTeacher,
  saveBehaviorDraft,
  saveCounselingRecord,
  saveRelationshipConcern,
  saveStudentRoster,
  updateSafetyFeature,
  updateTeacherTask,
  type TeacherSession,
} from "../lib/gas-client";

type DashboardTab = "overview" | "students" | "relationships" | "counseling" | "behavior" | "praise" | "report" | "roster" | "records" | "guide";

const tabTitles: Record<DashboardTab, string> = {
  overview: "오늘의 업무",
  students: "학생 성장",
  relationships: "관계 변화",
  counseling: "상담 준비",
  behavior: "행동발달 문구",
  praise: "칭찬 기록",
  report: "최종 리포트",
  roster: "학급 명단",
  records: "기록 검토",
  guide: "안전 기능",
};

function demoTeacherLogin(classCode: string, password: string): TeacherSession {
  if (classCode !== DEMO_TEACHER.classCode || password !== DEMO_TEACHER.password) {
    throw new Error("데모 정보가 맞지 않습니다. 화면의 예시 값을 사용해 주세요.");
  }
  return { token: "demo-teacher", className: demoClassroom.className };
}

function copyText(text: string, setNotice: (value: string) => void) {
  void navigator.clipboard.writeText(text).then(
    () => setNotice("클립보드에 복사했습니다."),
    () => setNotice("복사할 수 없습니다. 문장을 직접 선택해 주세요."),
  );
}

function quoteCsv(value: string | number | boolean) {
  return `"${String(value).replaceAll('"', '""')}"`;
}

export function TeacherDashboard() {
  const [session, setSession] = useState<TeacherSession | null>(null);
  const [classCode, setClassCode] = useState(gasConfig.defaultClassCode || DEMO_TEACHER.classCode);
  const [password, setPassword] = useState(isDemoMode ? DEMO_TEACHER.password : "");
  const [loginError, setLoginError] = useState("");
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<ClassroomData>(demoClassroom);
  const [tab, setTab] = useState<DashboardTab>("overview");
  const [selectedId, setSelectedId] = useState("S01");
  const [signalFilter, setSignalFilter] = useState("전체");
  const [observationText, setObservationText] = useState("");
  const [observationCategory, setObservationCategory] = useState<TeacherObservation["category"]>("관계");
  const [observationSituation, setObservationSituation] = useState<NonNullable<TeacherObservation["situation"]>>("수업");
  const [notice, setNotice] = useState("");
  const [reportOpen, setReportOpen] = useState(false);

  useEffect(() => {
    if (!session || !isDemoMode) return;
    const refreshLearningNotes = () => setData((current) => ({ ...current, learningNotes: readDemoLearningNotes(current.learningNotes ?? []) }));
    const onStorage = (event: StorageEvent) => { if (event.key === DEMO_LEARNING_NOTES_STORAGE_KEY) refreshLearningNotes(); };
    window.addEventListener("storage", onStorage);
    window.addEventListener(DEMO_LEARNING_NOTES_CHANGE_EVENT, refreshLearningNotes);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener(DEMO_LEARNING_NOTES_CHANGE_EVENT, refreshLearningNotes);
    };
  }, [session]);

  const metrics = useMemo(() => calculateMetrics(data), [data]);
  const summary = useMemo(() => classroomSummary(data), [data]);
  const latestEmotionDate = useMemo(
    () => data.emotions.reduce((latest, entry) => (entry.date > latest ? entry.date : latest), ""),
    [data.emotions],
  );
  const selectedStudent = data.students.find((student) => student.id === selectedId) ?? data.students[0];
  const selectedMetric = metrics.find((entry) => entry.studentId === selectedStudent.id)!;
  const evidence = getObservationEvidence(data, selectedStudent.id);
  const neisDraft = generateNeisDraft(data, selectedStudent.id);
  const parentComment = generateParentComment(data, selectedStudent.id);
  const filteredMetrics = metrics.filter((entry) => signalFilter === "전체" || entry.signal === signalFilter);
  const attentionMetrics = metrics
    .filter((entry) => entry.signal !== "안정")
    .sort((a, b) => (a.signal === "관찰 필요" ? -1 : 1) - (b.signal === "관찰 필요" ? -1 : 1));

  async function handleLogin(event: FormEvent) {
    event.preventDefault();
    setLoading(true);
    setLoginError("");
    try {
      const nextSession = isDemoMode
        ? demoTeacherLogin(classCode.trim().toUpperCase(), password)
        : await loginTeacher(classCode.trim(), password);
      setSession(nextSession);
      window.sessionStorage.setItem("maum-ieum-teacher-token", nextSession.token);
      if (isDemoMode) setData((current) => ({ ...current, safetyFeatures: readDemoSafetyFeatures(), learningNotes: readDemoLearningNotes(current.learningNotes ?? []) }));
      else setData(await loadDashboard(nextSession.token));
    } catch (error) {
      setLoginError(error instanceof Error ? error.message : "교사 인증에 실패했습니다.");
    } finally {
      setLoading(false);
    }
  }

  async function saveObservationRecord(nextObservation: TeacherObservation) {
    if (!session || nextObservation.text.trim().length < 5) {
      setNotice("실제로 관찰한 장면을 5자 이상 적어 주세요.");
      return false;
    }
    setLoading(true);
    try {
      if (!isDemoMode) await addTeacherObservation(session.token, nextObservation);
      setData((current) => ({ ...current, observations: [...current.observations, nextObservation] }));
      setNotice(isDemoMode ? "데모 관찰 메모를 추가했습니다. 새로고침하면 초기화됩니다." : "관찰 메모를 저장했습니다.");
      return true;
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "관찰 메모를 저장하지 못했습니다.");
      return false;
    } finally {
      setLoading(false);
    }
  }

  async function saveObservation(event: FormEvent) {
    event.preventDefault();
    const saved = await saveObservationRecord({
      studentId: selectedStudent.id,
      date: new Date().toISOString().slice(0, 10),
      text: observationText.trim().slice(0, 500),
      category: observationCategory,
      situation: observationSituation,
    });
    if (saved) setObservationText("");
  }

  async function saveTaskStatus(task: { key: string; studentId: string }, status: TeacherTaskStatus) {
    if (!session) return;
    setLoading(true);
    const update = { taskKey: task.key, studentId: task.studentId, status, updatedAt: new Date().toISOString() };
    try {
      if (!isDemoMode) await updateTeacherTask(session.token, update);
      setData((current) => ({ ...current, taskUpdates: [...(current.taskUpdates ?? []), update] }));
      setNotice(`${status} 상태로 저장했습니다.`);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "업무 확인 상태를 저장하지 못했습니다.");
    } finally {
      setLoading(false);
    }
  }

  async function saveCounseling(nextRecord: CounselingRecord) {
    if (!session) return false;
    setLoading(true);
    try {
      if (!isDemoMode) await saveCounselingRecord(session.token, nextRecord);
      setData((current) => {
        const records = current.counseling ?? [];
        const exists = records.some((entry) => entry.id === nextRecord.id);
        return { ...current, counseling: exists ? records.map((entry) => entry.id === nextRecord.id ? nextRecord : entry) : [...records, nextRecord] };
      });
      setNotice(isDemoMode ? "데모 상담 기록을 저장했습니다. 새로고침하면 초기화됩니다." : "상담 기록을 저장했습니다.");
      return true;
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "상담 기록을 저장하지 못했습니다.");
      return false;
    } finally {
      setLoading(false);
    }
  }

  async function saveBehavior(nextDraft: BehaviorDraft) {
    if (!session) return false;
    setLoading(true);
    try {
      if (!isDemoMode) await saveBehaviorDraft(session.token, nextDraft);
      setData((current) => {
        const drafts = current.behaviorDrafts ?? [];
        const exists = drafts.some((entry) => entry.id === nextDraft.id);
        return { ...current, behaviorDrafts: exists ? drafts.map((entry) => entry.id === nextDraft.id ? nextDraft : entry) : [...drafts, nextDraft] };
      });
      setNotice(isDemoMode ? "데모 행동발달 문구를 저장했습니다. 새로고침하면 초기화됩니다." : "행동발달 문구를 저장했습니다.");
      return true;
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "행동발달 문구를 저장하지 못했습니다.");
      return false;
    } finally {
      setLoading(false);
    }
  }

  async function saveRoster(entries: StudentRosterEntry[]) {
    if (!session) return false;
    setLoading(true);
    try {
      if (isDemoMode) {
        setData((current) => {
          const students = [...current.students];
          for (const entry of entries) {
            const index = students.findIndex((student) => student.id === entry.id);
            const student = { id: entry.id, displayName: entry.displayName, active: entry.active };
            if (index >= 0) students[index] = student;
            else students.push(student);
          }
          return { ...current, students: students.sort((a, b) => a.id.localeCompare(b.id)) };
        });
      } else {
        const result = await saveStudentRoster(session.token, entries);
        setData((current) => ({ ...current, students: result.students }));
      }
      setNotice(isDemoMode ? "데모 학급 명단을 반영했습니다. 새로고침하면 초기화됩니다." : "학급 명단을 안전하게 저장했습니다.");
      return true;
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "학급 명단을 저장하지 못했습니다.");
      return false;
    } finally {
      setLoading(false);
    }
  }

  async function saveConcern(nextConcern: RelationshipConcern) {
    if (!session) return false;
    setLoading(true);
    try {
      if (!isDemoMode) await saveRelationshipConcern(session.token, nextConcern);
      setData((current) => ({ ...current, relationshipConcerns: [...(current.relationshipConcerns ?? []), nextConcern] }));
      setNotice(isDemoMode ? "데모 관계 어려움 기록을 저장했습니다. 새로고침하면 초기화됩니다." : "관계 어려움 기록을 교사 전용 자료로 저장했습니다.");
      return true;
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "관계 어려움 기록을 저장하지 못했습니다.");
      return false;
    } finally {
      setLoading(false);
    }
  }

  async function saveSafetyFeature(key: SafetyFeatureKey, enabled: boolean) {
    if (!session) return false;
    setLoading(true);
    try {
      if (isDemoMode) {
        const safetyFeatures = { ...data.safetyFeatures, [key]: enabled };
        writeDemoSafetyFeatures(safetyFeatures);
        setData((current) => ({ ...current, safetyFeatures }));
      } else {
        const result = await updateSafetyFeature(session.token, key, enabled);
        setData((current) => ({ ...current, safetyFeatures: result.safetyFeatures }));
      }
      setNotice(isDemoMode ? "데모 안전 기능을 학생 화면에 업데이트했습니다." : "안전 기능 설정을 학생 웹앱에 업데이트했습니다.");
      return true;
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "안전 기능 설정을 업데이트하지 못했습니다.");
      return false;
    } finally {
      setLoading(false);
    }
  }

  function exportReviewCsv() {
    const rows = [["학생번호", "학생명", "교사검토용_행발초안", "관찰근거수", "칭찬누적", "서로다른추천학생", "교사최종확인"]];
    for (const student of data.students) {
      const studentEvidence = getObservationEvidence(data, student.id);
      const praiseReceived = data.gratitude.filter((entry) => entry.receiverId === student.id);
      rows.push([
        student.id,
        student.displayName,
        generateNeisDraft(data, student.id),
        String(studentEvidence.observations.length),
        String(praiseReceived.length),
        String(new Set(praiseReceived.map((entry) => entry.senderId)).size),
        "미확인",
      ]);
    }
    const csv = `\uFEFF${rows.map((row) => row.map(quoteCsv).join(",")).join("\r\n")}`;
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `maum-ieum-review-${new Date().toISOString().slice(0, 10)}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
    setNotice("교사 검토용 CSV를 만들었습니다. 나이스 자동 업로드 파일은 아닙니다.");
  }

  function selectStudent(id: string) {
    setSelectedId(id);
    setTab("students");
    setNotice("");
    window.requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: "auto" }));
  }

  function chooseTab(nextTab: DashboardTab) {
    setTab(nextTab);
    setNotice("");
    window.requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: "auto" }));
  }

  if (!session) {
    return (
      <main className="teacher-login-shell">
        <section className="teacher-login-card">
          <Link href="/" className="back-link">← 학생 화면으로</Link>
          <div className="teacher-brand"><span>MI</span><div><p className="eyebrow">우리반 마음 이음</p><h1>교사용 보안 대시보드</h1></div></div>
          <p className="lead">학생의 민감한 기록은 공개 토글로 열리지 않습니다. 교사 암호를 서버에서 확인한 뒤에만 불러옵니다.</p>
          {isDemoMode && <div className="demo-banner"><strong>체험 모드</strong><span>학급 코드 DEMO · 교사 암호 teacher-demo</span></div>}
          <form className="stack-form" onSubmit={handleLogin}>
            <label>학급 코드<input value={classCode} onChange={(event) => setClassCode(event.target.value)} required maxLength={24} /></label>
            <label>교사 암호<input type="password" value={password} onChange={(event) => setPassword(event.target.value)} required maxLength={80} /></label>
            {loginError && <p className="form-error" role="alert">{loginError}</p>}
            <button className="teacher-primary" disabled={loading}>{loading ? "인증 중…" : "대시보드 열기"}</button>
          </form>
          <div className="security-points"><p><strong>브라우저에 비밀 토큰을 넣지 않습니다.</strong><br />Apps Script가 교사 암호와 권한을 확인합니다.</p><p><strong>진단 도구가 아닙니다.</strong><br />신호는 관찰과 대화를 시작하기 위한 참고 정보입니다.</p></div>
        </section>
      </main>
    );
  }

  return (
    <main className="dashboard-shell">
      <aside className="dashboard-sidebar">
        <div className="dashboard-logo"><span>MI</span><div><strong>마음 이음</strong><small>교사용</small></div></div>
        <nav aria-label="교사 메뉴">
          {([ ["overview", "오늘의 업무", "▦"], ["students", "학생 성장", "◎"], ["relationships", "관계 변화", "↔"], ["counseling", "상담 준비", "✎"], ["behavior", "행발 문구", "文"], ["praise", "모범어린이", "★"], ["report", "최종 리포트", "▣"], ["roster", "학급 명단", "名"], ["records", "기록 검토", "▤"], ["guide", "학생 기능 설정", "◇"] ] as Array<[DashboardTab, string, string]>).map(([id, label, icon]) => <button key={id} className={tab === id ? "active" : ""} onClick={() => chooseTab(id)}><span>{icon}</span>{label}</button>)}
        </nav>
        <div className="sidebar-foot"><Link href="/">학생 화면</Link><button onClick={() => { window.sessionStorage.removeItem("maum-ieum-teacher-token"); setSession(null); }}>잠그고 나가기</button></div>
      </aside>

      <section className="dashboard-main">
        <header className="dashboard-header"><div><p className="eyebrow">{data.className}</p><h1>{tabTitles[tab]}</h1></div><div className="header-actions"><span className="mode-chip">{isDemoMode ? "데모 데이터" : "Google Sheets 연동"}</span><button className="outline-button" onClick={exportReviewCsv}>검토용 CSV</button></div></header>
        <div className="clinical-caution"><strong>참고</strong><span>자동 신호는 진단이 아닙니다. 학생 대화와 교사 관찰을 함께 확인하세요.</span></div>
        {notice && <p className="dashboard-notice" role="status">{notice}</p>}

        {(["students", "relationships", "counseling", "behavior", "report"] as DashboardTab[]).includes(tab) && <section className="student-context-bar no-print">
          <label><span>함께 보는 학생</span><select value={selectedStudent.id} onChange={(event) => setSelectedId(event.target.value)}>{data.students.filter((student) => student.active).map((student) => <option key={student.id} value={student.id}>{student.id} · {student.displayName}</option>)}</select></label>
          <nav aria-label="선택 학생 관련 화면">{([ ["students", "성장"], ["relationships", "관계"], ["counseling", "상담"], ["behavior", "행발"], ["report", "리포트"] ] as Array<[DashboardTab, string]>).map(([id, label]) => <button key={id} className={tab === id ? "active" : ""} onClick={() => chooseTab(id)}>{label}</button>)}</nav>
        </section>}

        {tab === "overview" && <>
          <ClassEmotionDashboard data={data} onSelectStudent={selectStudent} />
          <section className="metric-grid">
            <article><span className="metric-icon green">✓</span><div><small>최근 체크인</small><strong>{Math.round(summary.checkInRate * 100)}%</strong><p>{data.emotions.filter((entry) => entry.date === latestEmotionDate).length}/{data.students.length}명 기록</p></div></article>
            <article><span className="metric-icon blue">☀</span><div><small>편안·긍정 정서</small><strong>{Math.round(summary.positiveRate * 100)}%</strong><p>기쁨·평온·기대 응답 비율</p></div></article>
            <article><span className="metric-icon amber">!</span><div><small>살펴보기</small><strong>{summary.watch}명</strong><p>추가 관찰로 맥락 확인</p></div></article>
            <article><span className="metric-icon red">＋</span><div><small>관찰 필요</small><strong>{summary.observe}명</strong><p>짧은 대화 우선 제안</p></div></article>
          </section>
          <WorkQueue
            data={data}
            metrics={metrics}
            saving={loading}
            onSelectStudent={selectStudent}
            onSaveObservation={saveObservationRecord}
            onUpdateTask={saveTaskStatus}
          />
          <section className="dashboard-grid">
            <article className="panel network-panel"><div className="panel-heading"><div><p className="eyebrow">최근 회차 소시오그램</p><h2>움직여 보는 학급 연결 흐름</h2></div><div className="legend"><span><i className="stable" />안정</span><span><i className="watch" />살펴보기</span><span><i className="observe" />관찰 필요</span><span><i className="positive-line" />긍정 연결</span><span><i className="concern-line" />교사 확인 어려움</span></div></div><NetworkCanvas data={data} metrics={metrics} selectedId={selectedId} onSelect={selectStudent} /><p className="panel-caption">최신 회차의 긍정 관계와 교사가 확인한 관계 어려움을 함께 표시합니다. 노드 색과 선은 진단 결과가 아닙니다.</p></article>
            <article className="panel attention-panel"><div className="panel-heading"><div><p className="eyebrow">확인 우선순위</p><h2>먼저 살펴볼 기록</h2></div><span>{attentionMetrics.length}명</span></div><div className="attention-list">{attentionMetrics.slice(0, 6).map((metric) => { const student = data.students.find((entry) => entry.id === metric.studentId)!; return <button key={metric.studentId} onClick={() => selectStudent(metric.studentId)}><span className={`signal-dot ${metric.signal === "관찰 필요" ? "observe" : "watch"}`} /><div><strong>{student.displayName}</strong><small>{metric.reasons[0]}</small></div><b>보기 →</b></button>; })}{!attentionMetrics.length && <p className="empty-state">현재 자동 신호가 없습니다. 정기 관찰은 계속해 주세요.</p>}</div></article>
          </section>
          <section className="panel recommendation-strip"><div><p className="eyebrow">규칙 기반 추천</p><h2>이번 주 학급 활동</h2></div><div className="activity-recommendations"><article><span>01</span><div><strong>짝을 바꾸는 8분 협력 미션</strong><p>선택이 적은 학생을 공개하지 않고, 모두가 새 짝과 작은 역할을 완수합니다.</p></div></article><article><span>02</span><div><strong>구체적 행동 감사 카드</strong><p>“착하다” 대신 실제로 도움받은 행동을 한 문장으로 적습니다.</p></div></article><article><span>03</span><div><strong>마음 온도 낮추기 3분</strong><p>강한 불편 정서가 많은 날에는 호흡과 조용한 몸풀기를 전체 활동으로 진행합니다.</p></div></article></div></section>
        </>}

        {tab === "students" && <>
          <GrowthTimeline data={data} metrics={metrics} selectedId={selectedStudent.id} onSelect={setSelectedId} />
          <details className="student-detail-disclosure">
            <summary>행동특성 문장·상세 근거 함께 보기</summary>
            <section className="student-review-layout">
          <aside className="student-list-panel"><div className="student-list-tools"><h2>학생 목록</h2><select value={signalFilter} onChange={(event) => setSignalFilter(event.target.value)}><option>전체</option><option>안정</option><option>살펴보기</option><option>관찰 필요</option></select></div><div className="student-list">{filteredMetrics.map((metric) => { const student = data.students.find((entry) => entry.id === metric.studentId)!; return <button key={student.id} className={student.id === selectedStudent.id ? "active" : ""} onClick={() => setSelectedId(student.id)}><span className={`signal-dot ${metric.signal === "관찰 필요" ? "observe" : metric.signal === "살펴보기" ? "watch" : "stable"}`} /><div><strong>{student.displayName}</strong><small>{student.id} · {metric.signal}</small></div></button>; })}</div></aside>
          <div className="student-detail">
            <article className="panel student-profile"><div className="profile-top"><div className="profile-avatar">{selectedStudent.id.slice(-2)}</div><div><p className="eyebrow">{selectedStudent.id}</p><h2>{selectedStudent.displayName}</h2><p>최근 기록을 교사의 실제 관찰과 함께 검토합니다.</p></div><span className={`signal-pill ${selectedMetric.signal === "관찰 필요" ? "observe" : selectedMetric.signal === "살펴보기" ? "watch" : "stable"}`}>{selectedMetric.signal}</span></div><div className="profile-metrics"><div><small>긍정 선택 받음</small><strong>{selectedMetric.incoming}</strong></div><div><small>상호 연결</small><strong>{selectedMetric.reciprocated}</strong></div><div><small>칭찬 받음</small><strong>{selectedMetric.gratitudeReceived}</strong></div><div><small>교사 관찰</small><strong>{evidence.observations.length}</strong></div></div>{selectedMetric.reasons.length > 0 && <div className="reason-box"><strong>확인할 점</strong>{selectedMetric.reasons.map((reason) => <p key={reason}>• {reason}</p>)}</div>}</article>
            <article className="panel evidence-panel"><div className="panel-heading"><div><p className="eyebrow">데이터 삼각 확인</p><h2>근거 기록</h2></div></div><div className="evidence-columns"><div><h3>학생 성찰</h3>{evidence.diaries.slice(-2).map((entry) => <blockquote key={`${entry.date}-${entry.text}`}><time>{entry.date}</time>{entry.text}</blockquote>)}{!evidence.diaries.length && <p className="muted">기록 없음</p>}</div><div><h3>또래 칭찬</h3>{evidence.received.slice(-2).map((entry) => <blockquote key={`${entry.date}-${entry.action}`}><time>{entry.date} · {entry.category}</time>“{entry.action}”</blockquote>)}{!evidence.received.length && <p className="muted">기록 없음</p>}</div><div><h3>교사 관찰</h3>{evidence.observations.slice(-2).map((entry) => <blockquote key={`${entry.date}-${entry.text}`}><time>{entry.date} · {entry.category}</time>{entry.text}</blockquote>)}{!evidence.observations.length && <p className="muted">관찰 메모를 먼저 추가하세요.</p>}</div></div></article>
            <article className="panel observation-panel"><div><p className="eyebrow">사실 중심 기록</p><h2>교사 관찰 메모 추가</h2><p>해석이나 진단 대신 언제·어디서·무엇을 했는지 적어 주세요.</p></div><form onSubmit={saveObservation}><select value={observationSituation} onChange={(event) => setObservationSituation(event.target.value as NonNullable<TeacherObservation["situation"]>)}><option>수업</option><option>모둠</option><option>쉬는 시간</option><option>급식</option><option>행사</option><option>기타</option></select><select value={observationCategory} onChange={(event) => setObservationCategory(event.target.value as TeacherObservation["category"])}><option>관계</option><option>자기관리</option><option>협력</option><option>기타</option></select><textarea value={observationText} onChange={(event) => setObservationText(event.target.value)} rows={3} maxLength={500} placeholder="예: 친구의 설명을 기다린 뒤 자신의 의견을 말함." /><button className="teacher-primary" disabled={loading}>관찰 메모 저장</button></form></article>
            <article className="panel draft-panel"><div className="panel-heading"><div><p className="eyebrow">교사 검토 필수</p><h2>행동특성 문장 초안</h2></div><button className="outline-button" onClick={() => copyText(neisDraft, setNotice)}>복사</button></div><p className={neisDraft.startsWith("자동 초안") ? "draft-warning" : "draft-text"}>{neisDraft}</p><label className="review-check"><input type="checkbox" /> 실제 관찰 사실과 학교 기록 기준을 확인한 뒤 수정했습니다.</label></article>
            <article className="panel parent-panel"><div><p className="eyebrow">타 학생 정보 자동 제외</p><h2>학부모 안심 리포트</h2><p>친구 실명·관계 화살표·위험 꼬리표를 보여주지 않습니다.</p></div><button className="teacher-primary" onClick={() => setReportOpen(true)}>미리보기·인쇄</button></article>
          </div>
            </section>
          </details>
        </>}

        {tab === "counseling" && <CounselingDashboard data={data} metrics={metrics} selectedId={selectedStudent.id} saving={loading} onSelect={setSelectedId} onSave={saveCounseling} />}

        {tab === "relationships" && <RelationshipRoundsDashboard data={data} selectedId={selectedStudent.id} saving={loading} onSelect={setSelectedId} onSaveConcern={saveConcern} />}

        {tab === "behavior" && <BehaviorDevelopmentDashboard data={data} selectedId={selectedStudent.id} saving={loading} onSelect={setSelectedId} onSave={saveBehavior} />}

        {tab === "praise" && <PraiseDashboard data={data} />}

        {tab === "report" && <StudentFinalReport data={data} metrics={metrics} selectedId={selectedStudent.id} onSelect={setSelectedId} />}

        {tab === "roster" && <ClassRosterDashboard data={data} saving={loading} onSave={saveRoster} />}

        {tab === "records" && <section className="records-grid"><article className="panel"><p className="eyebrow">데이터 품질</p><h2>기록 현황</h2><div className="record-stats"><div><strong>{data.emotions.length}</strong><span>마음 체크인</span></div><div><strong>{data.diaries.length}</strong><span>하루 기록</span></div><div><strong>{data.learningNotes?.length ?? 0}</strong><span>배움노트</span></div><div><strong>{data.gratitude.length}</strong><span>칭찬 스티커</span></div><div><strong>{data.relationships.length}</strong><span>관계 선택</span></div><div><strong>{data.observations.length}</strong><span>교사 관찰</span></div><div><strong>{data.behaviorDrafts?.length ?? 0}</strong><span>행발 문구</span></div></div></article><article className="panel"><p className="eyebrow">내보내기 원칙</p><h2>안전한 검토 흐름</h2><ol className="workflow-list"><li><span>1</span>기록과 초안 확인</li><li><span>2</span>교사가 사실과 표현 수정</li><li><span>3</span>학교 지침·글자 수 확인</li><li><span>4</span>최종 문장 직접 입력</li></ol><button className="teacher-primary" onClick={exportReviewCsv}>검토용 CSV 내려받기</button></article></section>}

        {tab === "guide" && <SafetyGuide settings={data.safetyFeatures ?? defaultSafetyFeatures} saving={loading} onUpdate={saveSafetyFeature} />}
      </section>

      {reportOpen && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setReportOpen(false); }}><section className="report-modal" role="dialog" aria-modal="true" aria-labelledby="report-title"><div className="report-actions"><button className="outline-button" onClick={() => setReportOpen(false)}>닫기</button><button className="teacher-primary" onClick={() => window.print()}>인쇄·PDF 저장</button></div><article className="parent-report"><header><div><p>우리반 마음 이음</p><h2 id="report-title">학교생활 안심 리포트</h2></div><span>{new Date().toISOString().slice(0, 10)}</span></header><section className="report-intro"><div className="profile-avatar">{selectedStudent.id.slice(-2)}</div><div><small>{data.className}</small><h3>{selectedStudent.displayName}</h3><p>학교와 가정이 함께 성장을 살펴보기 위한 상담 자료입니다.</p></div></section><div className="report-rule" /><section><p className="report-label">담임교사 코멘트</p><p className="report-comment">{parentComment}</p></section><section className="report-strengths"><div><span>마음 기록</span><strong>{evidence.diaries.length}건</strong><p>자신의 하루를 언어로 돌아본 기록</p></div><div><span>칭찬 받은 행동</span><strong>{evidence.received.length}건</strong><p>또래가 구체적으로 좋은 행동을 발견한 기록</p></div><div><span>교사 관찰</span><strong>{evidence.observations.length}건</strong><p>교실 장면에서 사실 중심으로 확인한 기록</p></div></section><aside><strong>가정에서 이어 주세요</strong><p>결과를 평가하거나 다른 친구와 비교하기보다, “오늘 가장 편했던 순간은 언제였어?”처럼 아이의 경험을 천천히 물어봐 주세요.</p></aside><footer>본 리포트에는 다른 학생의 이름, 부정 관계 정보, 자동 위험 분류를 포함하지 않습니다.</footer></article></section></div>}
    </main>
  );
}
