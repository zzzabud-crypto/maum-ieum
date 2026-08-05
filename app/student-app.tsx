"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { DEMO_STUDENT, demoClassroom } from "./lib/demo-data";
import { readDemoLearningNotes, writeDemoLearningNotes } from "./lib/demo-learning-notes";
import {
  DEMO_SAFETY_CHANGE_EVENT,
  DEMO_SAFETY_STORAGE_KEY,
  defaultSafetyFeatures,
  readDemoSafetyFeatures,
} from "./lib/safety-features";
import type { DiaryType, EmotionName, LearningNote, PraiseCategory, SafetyFeatureKey } from "./lib/domain";
import { LearningNoteTab } from "./learning-note";
import {
  gasConfig,
  getStudentSafetyFeatures,
  isDemoMode,
  loginStudent,
  submitStudentRecord,
  type StudentSession,
} from "./lib/gas-client";

const emotions: Array<{ name: EmotionName; emoji: string; help: string }> = [
  { name: "기쁨", emoji: "😊", help: "즐겁고 신나요" },
  { name: "평온", emoji: "😌", help: "마음이 편안해요" },
  { name: "기대", emoji: "🤗", help: "좋은 일이 기다려져요" },
  { name: "걱정", emoji: "😟", help: "마음에 걸리는 일이 있어요" },
  { name: "속상함", emoji: "😢", help: "서운하거나 슬퍼요" },
  { name: "화남", emoji: "😠", help: "화가 나고 답답해요" },
  { name: "피곤함", emoji: "🥱", help: "쉬고 싶어요" },
];

type Tab = "emotion" | "diary" | "gratitude" | "relationship" | "learning";

const tabLabels: Array<{ id: Tab; label: string; icon: string }> = [
  { id: "emotion", label: "마음 체크인", icon: "☀️" },
  { id: "diary", label: "하루 기록", icon: "✏️" },
  { id: "gratitude", label: "고마워, 친구야", icon: "★" },
  { id: "relationship", label: "함께하고 싶은 친구", icon: "🤝" },
  { id: "learning", label: "배움노트", icon: "🌱" },
];

const tabFeatureKey: Record<Tab, SafetyFeatureKey> = {
  emotion: "emotionTab",
  diary: "diaryTab",
  gratitude: "gratitudeTab",
  relationship: "relationshipTab",
  learning: "learningTab",
};

const praiseSuggestions = [
  "준비물을 함께 정리해 주었어요.",
  "내 이야기를 끝까지 들어 주었어요.",
  "어려운 활동에 함께 참여해 주었어요.",
];

function demoLogin(classCode: string, studentId: string, pin: string): StudentSession {
  if (classCode !== DEMO_STUDENT.classCode || studentId !== DEMO_STUDENT.studentId || pin !== DEMO_STUDENT.pin) {
    throw new Error("데모 정보가 맞지 않습니다. 화면의 예시 값을 사용해 주세요.");
  }
  const student = demoClassroom.students.find((entry) => entry.id === studentId)!;
  const learningNotes = readDemoLearningNotes(demoClassroom.learningNotes).filter((entry) => entry.studentId === student.id);
  return { token: "demo-student", student, classmates: demoClassroom.students, className: demoClassroom.className, safetyFeatures: readDemoSafetyFeatures(), learningNotes };
}

export function StudentApp() {
  const [session, setSession] = useState<StudentSession | null>(null);
  const [classCode, setClassCode] = useState(gasConfig.defaultClassCode || DEMO_STUDENT.classCode);
  const [studentId, setStudentId] = useState(isDemoMode ? DEMO_STUDENT.studentId : "");
  const [pin, setPin] = useState(isDemoMode ? DEMO_STUDENT.pin : "");
  const [loginError, setLoginError] = useState("");
  const [loggingIn, setLoggingIn] = useState(false);
  const [tab, setTab] = useState<Tab>("emotion");
  const [emotion, setEmotion] = useState<EmotionName>("평온");
  const [intensity, setIntensity] = useState(3);
  const [emotionNote, setEmotionNote] = useState("");
  const [diaryType, setDiaryType] = useState<DiaryType>("한 문장");
  const [diaryParts, setDiaryParts] = useState({ keyword: "", sentence: "", event: "", feeling: "", next: "" });
  const [receiverId, setReceiverId] = useState("");
  const [praiseCategory, setPraiseCategory] = useState<PraiseCategory>("배려");
  const [gratitudeAction, setGratitudeAction] = useState("");
  const [relationshipIds, setRelationshipIds] = useState<string[]>([]);
  const [relationshipPrompt, setRelationshipPrompt] = useState<"함께활동" | "도움요청">("함께활동");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [formError, setFormError] = useState("");
  const [featureNotice, setFeatureNotice] = useState("");

  const classmates = useMemo(
    () => session?.classmates.filter((entry) => entry.id !== session.student.id && entry.active) ?? [],
    [session],
  );
  const visibleTabLabels = tabLabels.filter((item) => session ? (session.safetyFeatures?.[tabFeatureKey[item.id]] ?? defaultSafetyFeatures[tabFeatureKey[item.id]]) : true);
  const visibleTabIds = visibleTabLabels.map((item) => item.id).join(",");

  useEffect(() => {
    if (session && !visibleTabLabels.some((item) => item.id === tab) && visibleTabLabels[0]) setTab(visibleTabLabels[0].id);
  }, [session, tab, visibleTabIds]);

  const sessionToken = session?.token;
  const sessionSafetySignature = JSON.stringify(session?.safetyFeatures ?? {});
  useEffect(() => {
    if (!sessionToken) return;
    let cancelled = false;
    let noticeTimer = 0;
    const apply = (settings: StudentSession["safetyFeatures"]) => {
      if (cancelled) return;
      if (JSON.stringify(settings) === sessionSafetySignature) return;
      setSession((current) => current ? { ...current, safetyFeatures: settings } : current);
      setFeatureNotice("선생님이 선택한 새 기능을 반영했습니다.");
      window.clearTimeout(noticeTimer);
      noticeTimer = window.setTimeout(() => setFeatureNotice(""), 3500);
    };
    const refreshDemo = () => apply(readDemoSafetyFeatures());
    const onStorage = (event: StorageEvent) => {
      if (event.key === DEMO_SAFETY_STORAGE_KEY) refreshDemo();
    };
    const refreshLive = async () => {
      try {
        const result = await getStudentSafetyFeatures(sessionToken);
        apply(result.safetyFeatures);
      } catch {
        // 다음 자동 확인 때 다시 시도하며 학생의 기록 흐름은 막지 않습니다.
      }
    };

    if (isDemoMode) {
      window.addEventListener("storage", onStorage);
      window.addEventListener(DEMO_SAFETY_CHANGE_EVENT, refreshDemo);
    } else {
      const interval = window.setInterval(() => void refreshLive(), 15000);
      const onVisible = () => { if (document.visibilityState === "visible") void refreshLive(); };
      document.addEventListener("visibilitychange", onVisible);
      return () => {
        cancelled = true;
        window.clearInterval(interval);
        window.clearTimeout(noticeTimer);
        document.removeEventListener("visibilitychange", onVisible);
      };
    }
    return () => {
      cancelled = true;
      window.clearTimeout(noticeTimer);
      window.removeEventListener("storage", onStorage);
      window.removeEventListener(DEMO_SAFETY_CHANGE_EVENT, refreshDemo);
    };
  }, [sessionToken, sessionSafetySignature]);

  async function handleLogin(event: FormEvent) {
    event.preventDefault();
    setLoginError("");
    setLoggingIn(true);
    try {
      const nextSession = isDemoMode
        ? demoLogin(classCode.trim().toUpperCase(), studentId.trim().toUpperCase(), pin.trim())
        : await loginStudent(classCode.trim(), studentId.trim(), pin.trim());
      setSession(nextSession);
      setReceiverId(nextSession.classmates.find((entry) => entry.id !== nextSession.student.id)?.id ?? "");
      window.sessionStorage.setItem("maum-ieum-student-token", nextSession.token);
    } catch (error) {
      setLoginError(error instanceof Error ? error.message : "로그인할 수 없습니다.");
    } finally {
      setLoggingIn(false);
    }
  }

  function diaryText() {
    if (diaryType === "키워드") return diaryParts.keyword.trim();
    if (diaryType === "한 문장") return diaryParts.sentence.trim();
    return [diaryParts.event, diaryParts.feeling, diaryParts.next].map((part) => part.trim()).filter(Boolean).join(" ");
  }

  async function save(category: string, payload: Record<string, unknown>) {
    if (!session) return;
    setSaving(true);
    setFormError("");
    setNotice("");
    try {
      if (!isDemoMode) await submitStudentRecord(session.token, category, payload);
      await new Promise((resolve) => window.setTimeout(resolve, 280));
      setNotice(isDemoMode ? "데모 기록이 화면에서 확인되었습니다. 새로고침하면 초기화됩니다." : "안전하게 저장했습니다.");
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "저장하지 못했습니다.");
    } finally {
      setSaving(false);
    }
  }

  async function saveLearningNote(note: LearningNote) {
    if (!session) return false;
    setSaving(true);
    setFormError("");
    try {
      if (!isDemoMode) await submitStudentRecord(session.token, "learningNote", note as Record<string, unknown>);
      let ownNotes: LearningNote[];
      if (isDemoMode) {
        const allNotes = readDemoLearningNotes(demoClassroom.learningNotes);
        const exists = allNotes.some((entry) => entry.studentId === note.studentId && entry.date === note.date && entry.period === note.period);
        const nextAll = exists
          ? allNotes.map((entry) => entry.studentId === note.studentId && entry.date === note.date && entry.period === note.period ? note : entry)
          : [...allNotes, note];
        writeDemoLearningNotes(nextAll);
        ownNotes = nextAll.filter((entry) => entry.studentId === note.studentId);
      } else {
        const existing = session.learningNotes ?? [];
        const exists = existing.some((entry) => entry.date === note.date && entry.period === note.period);
        ownNotes = exists ? existing.map((entry) => entry.date === note.date && entry.period === note.period ? note : entry) : [...existing, note];
      }
      setSession((current) => current ? { ...current, learningNotes: ownNotes } : current);
      return true;
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "배움노트를 저장하지 못했습니다.");
      return false;
    } finally {
      setSaving(false);
    }
  }

  function handleEmotionSubmit(event: FormEvent) {
    event.preventDefault();
    void save("emotion", { emotion, intensity, note: emotionNote.trim().slice(0, 120) });
  }

  function handleDiarySubmit(event: FormEvent) {
    event.preventDefault();
    const text = diaryText();
    if (text.length < 2) return setFormError("오늘의 기록을 조금 더 적어 주세요.");
    void save("diary", { type: diaryType, text: text.slice(0, 600) });
  }

  function handleGratitudeSubmit(event: FormEvent) {
    event.preventDefault();
    if (!receiverId || gratitudeAction.trim().length < 2) return setFormError("칭찬할 친구와 구체적인 이유를 적어 주세요.");
    void save("gratitude", { receiverId, category: praiseCategory, action: gratitudeAction.trim().slice(0, 160) });
  }

  function handleRelationshipSubmit(event: FormEvent) {
    event.preventDefault();
    if (!relationshipIds.length) return setFormError("한 명 이상 선택해 주세요.");
    void save("relationship", { prompt: relationshipPrompt, selectedIds: relationshipIds });
  }

  function toggleRelationship(id: string) {
    setRelationshipIds((current) => {
      if (current.includes(id)) return current.filter((entry) => entry !== id);
      if (current.length >= 3) {
        setFormError("최대 3명까지 선택할 수 있어요.");
        return current;
      }
      setFormError("");
      return [...current, id];
    });
  }

  if (!session) {
    return (
      <main className="student-shell login-shell">
        <section className="login-card" aria-labelledby="login-title">
          <div className="brand-mark" aria-hidden="true">마음<br />이음</div>
          <p className="eyebrow">우리 반의 오늘을 따뜻하게 잇는 5분</p>
          <h1 id="login-title">반가워요! 내 기록함을 열어 볼까요?</h1>
          <p className="lead">이름 목록을 공개하지 않아요. 선생님께 받은 학급 코드, 학생 번호와 개인 PIN으로 들어갑니다.</p>
          {isDemoMode && (
            <div className="demo-banner" role="note">
              <strong>체험 모드</strong>
              <span>학급 코드 DEMO · 학생 번호 S01 · PIN 1001</span>
            </div>
          )}
          <form onSubmit={handleLogin} className="stack-form">
            <label>학급 코드<input value={classCode} onChange={(event) => setClassCode(event.target.value)} autoComplete="off" required maxLength={24} /></label>
            <label>학생 번호<input value={studentId} onChange={(event) => setStudentId(event.target.value)} autoComplete="username" required maxLength={20} /></label>
            <label>개인 PIN<input type="password" inputMode="numeric" value={pin} onChange={(event) => setPin(event.target.value)} autoComplete="current-password" required maxLength={12} /></label>
            {loginError && <p className="form-error" role="alert">{loginError}</p>}
            <button className="primary-button" disabled={loggingIn}>{loggingIn ? "확인하고 있어요…" : "내 기록함 열기"}</button>
          </form>
          <div className="privacy-note"><span aria-hidden="true">🔒</span><p><strong>친구에게는 보이지 않아요.</strong> 입력한 기록은 선생님의 학급 데이터 공간에서만 확인합니다.</p></div>
          <Link href="/teacher" className="teacher-link">교사용 대시보드</Link>
        </section>
      </main>
    );
  }

  return (
    <main className="student-shell">
      <header className="student-header">
        <div><p className="eyebrow">{session.className}</p><h1>{session.student.displayName}의 마음 기록</h1></div>
        <button className="ghost-button" onClick={() => { window.sessionStorage.removeItem("maum-ieum-student-token"); setSession(null); }}>나가기</button>
      </header>
      {tab !== "learning" && <section className="daily-callout">
        <div className="sun-orbit" aria-hidden="true">☀️</div>
        <div><p className="eyebrow">오늘의 작은 질문</p><h2>지금 내 마음은 어떤 색에 가까운가요?</h2><p>정답은 없어요. 나에게 솔직한 기록이면 충분해요.</p></div>
      </section>}
      {(session.safetyFeatures?.privacyReminder ?? defaultSafetyFeatures.privacyReminder) && <aside className="student-feature-banner" role="note"><span>비공개 기록 약속</span><p>친구의 비밀이나 자세한 개인정보는 적지 않아요. 꼭 도움이 필요한 일은 기록만 남기지 말고 선생님께 직접 이야기해 주세요.</p></aside>}
      {featureNotice && <p className="success-notice student-feature-notice" role="status">{featureNotice}</p>}
      <nav className="student-tabs" aria-label="마음 기록 메뉴">
        {visibleTabLabels.map((item) => (
          <button key={item.id} className={tab === item.id ? "active" : ""} onClick={() => { setTab(item.id); setFormError(""); setNotice(""); }}>
            <span aria-hidden="true">{item.icon}</span>{item.label}
          </button>
        ))}
      </nav>
      <section className={`activity-card ${tab === "learning" ? "learning-note-host" : ""}`}>
        {!visibleTabLabels.length && <p className="empty-state">현재 선생님이 사용할 수 있도록 설정한 기능이 없습니다.</p>}
        {tab === "emotion" && (
          <form onSubmit={handleEmotionSubmit} className="activity-form">
            <div className="section-heading"><p className="step-chip">1 · 마음 알아차리기</p><h2>오늘의 마음을 골라 주세요</h2><p>가장 가까운 마음 하나와 그 크기를 알려 주세요.</p></div>
            <div className="emotion-grid">
              {emotions.map((item) => <button type="button" key={item.name} onClick={() => setEmotion(item.name)} className={`emotion-button ${emotion === item.name ? "selected" : ""}`} aria-pressed={emotion === item.name}><span>{item.emoji}</span><strong>{item.name}</strong><small>{item.help}</small></button>)}
            </div>
            <label className="range-label">마음의 크기 <strong>{intensity}단계</strong><input type="range" min="1" max="5" value={intensity} onChange={(event) => setIntensity(Number(event.target.value))} /><span><small>작게 느껴져요</small><small>아주 크게 느껴져요</small></span></label>
            {(session.safetyFeatures?.emotionPauseGuide ?? defaultSafetyFeatures.emotionPauseGuide) && intensity >= 4 && <aside className="student-support-card"><strong>마음이 클 때 3분 쉬어 가요</strong><ol><li>숨을 천천히 세 번 쉬어요.</li><li>물을 마시거나 편한 자리에 잠깐 앉아요.</li><li>혼자 견디기 어렵다면 선생님께 “이야기하고 싶어요”라고 말해요.</li></ol></aside>}
            <label>선생님께 덧붙이고 싶은 말 <span className="optional">선택</span><textarea value={emotionNote} onChange={(event) => setEmotionNote(event.target.value)} maxLength={120} rows={3} placeholder="필요할 때만 짧게 적어도 괜찮아요." /></label>
            <button className="primary-button" disabled={saving}>{saving ? "저장 중…" : "오늘의 마음 저장하기"}</button>
          </form>
        )}
        {tab === "diary" && (
          <form onSubmit={handleDiarySubmit} className="activity-form">
            <div className="section-heading"><p className="step-chip">2 · 하루 돌아보기</p><h2>내게 맞는 방법으로 남겨요</h2><p>짧게 적어도 괜찮아요. 친구의 실명이나 비밀은 쓰지 않아요.</p></div>
            <div className="format-selector">{(["키워드", "한 문장", "세 줄"] as DiaryType[]).map((type) => <button type="button" key={type} className={diaryType === type ? "selected" : ""} onClick={() => setDiaryType(type)}>{type}</button>)}</div>
            {diaryType === "키워드" && <label>오늘을 떠올리게 하는 말<input value={diaryParts.keyword} onChange={(event) => setDiaryParts({ ...diaryParts, keyword: event.target.value })} maxLength={80} placeholder="예: 축구, 협력, 뿌듯함" /></label>}
            {diaryType === "한 문장" && <label>오늘의 한 문장<textarea value={diaryParts.sentence} onChange={(event) => setDiaryParts({ ...diaryParts, sentence: event.target.value })} maxLength={240} rows={4} placeholder="오늘 나는 친구와 함께 문제를 풀어서 뿌듯했다." /></label>}
            {diaryType === "세 줄" && <div className="three-line-form"><label><span>1</span> 어떤 일이 있었나요?<textarea value={diaryParts.event} onChange={(event) => setDiaryParts({ ...diaryParts, event: event.target.value })} maxLength={200} rows={2} /></label><label><span>2</span> 그때 어떤 마음이었나요?<textarea value={diaryParts.feeling} onChange={(event) => setDiaryParts({ ...diaryParts, feeling: event.target.value })} maxLength={200} rows={2} /></label><label><span>3</span> 다음에는 어떻게 해 보고 싶나요?<textarea value={diaryParts.next} onChange={(event) => setDiaryParts({ ...diaryParts, next: event.target.value })} maxLength={200} rows={2} /></label></div>}
            <button className="primary-button" disabled={saving}>{saving ? "저장 중…" : "하루 기록 저장하기"}</button>
          </form>
        )}
        {tab === "gratitude" && (
          <form onSubmit={handleGratitudeSubmit} className="activity-form">
            <div className="section-heading"><p className="step-chip">3 · 칭찬 스티커</p><h2>고마워, 친구야!</h2><p>친구의 좋은 행동을 발견해 구체적인 이유와 함께 칭찬해 주세요. 하루에 최대 3장까지 보낼 수 있어요.</p></div>
            <div className="gratitude-preview praise-preview"><span>★</span><p><strong>{classmates.find((entry) => entry.id === receiverId)?.displayName ?? "친구"}</strong>에게<br /><b>{praiseCategory}</b> 칭찬 스티커 · {gratitudeAction || "칭찬하고 싶은 행동"}</p></div>
            <label>칭찬할 친구<select value={receiverId} onChange={(event) => setReceiverId(event.target.value)} required>{classmates.map((student) => <option key={student.id} value={student.id}>{student.displayName}</option>)}</select></label>
            <fieldset className="praise-category-field"><legend>어떤 모습이 좋았나요?</legend><div className="praise-category-grid">{(["배려", "협력", "책임", "정직", "도전", "기타"] as PraiseCategory[]).map((category) => <button type="button" key={category} className={praiseCategory === category ? "selected" : ""} onClick={() => setPraiseCategory(category)} aria-pressed={praiseCategory === category}>{category}</button>)}</div></fieldset>
            {(session.safetyFeatures?.concretePraisePrompts ?? defaultSafetyFeatures.concretePraisePrompts) && <div className="praise-suggestion-box"><strong>실제로 본 행동으로 시작해 볼까요?</strong><div>{praiseSuggestions.map((suggestion) => <button type="button" key={suggestion} onClick={() => setGratitudeAction(suggestion)}>{suggestion}</button>)}</div></div>}
            <label>칭찬하는 이유<textarea value={gratitudeAction} onChange={(event) => setGratitudeAction(event.target.value)} maxLength={160} rows={3} placeholder="예: 모둠 준비물을 끝까지 함께 정리해 주었어요." required /></label>
            <p className="form-help">한 친구에게 같은 날 여러 번 보낼 수 없어요. 횟수보다 구체적인 행동을 적는 것이 더 중요해요.</p>
            <button className="primary-button" disabled={saving}>{saving ? "보내는 중…" : "칭찬 스티커 보내기"}</button>
          </form>
        )}
        {tab === "relationship" && (
          <form onSubmit={handleRelationshipSubmit} className="activity-form">
            <div className="section-heading"><p className="step-chip">4 · 긍정 관계 설문</p><h2>함께하고 싶은 친구를 떠올려요</h2><p>싫은 친구를 고르는 질문은 하지 않습니다. 최대 3명까지 선택해요.</p></div>
            {(session.safetyFeatures?.relationshipPrivacyGuide ?? defaultSafetyFeatures.relationshipPrivacyGuide) && <aside className="student-support-card compact"><strong>선택은 친구들에게 공개되지 않아요.</strong><p>이 활동은 친구들을 비교하는 것이 아니라 모두가 편안하게 참여할 방법을 선생님이 살펴보기 위한 긍정 선택입니다.</p></aside>}
            <fieldset className="prompt-choice"><legend>이번 질문</legend><label><input type="radio" name="prompt" checked={relationshipPrompt === "함께활동"} onChange={() => setRelationshipPrompt("함께활동")} /> 모둠 활동을 함께하고 싶은 친구</label><label><input type="radio" name="prompt" checked={relationshipPrompt === "도움요청"} onChange={() => setRelationshipPrompt("도움요청")} /> 어려울 때 도움을 부탁하기 편한 친구</label></fieldset>
            <div className="classmate-grid">{classmates.map((student) => <button type="button" key={student.id} className={relationshipIds.includes(student.id) ? "selected" : ""} onClick={() => toggleRelationship(student.id)} aria-pressed={relationshipIds.includes(student.id)}><span>{relationshipIds.includes(student.id) ? "✓" : student.id.slice(-2)}</span>{student.displayName}</button>)}</div>
            <button className="primary-button" disabled={saving}>{saving ? "저장 중…" : "선택 저장하기"}</button>
          </form>
        )}
        {tab === "learning" && <LearningNoteTab studentId={session.student.id} notes={session.learningNotes ?? []} saving={saving} onSave={saveLearningNote} />}
        {formError && <p className="form-error" role="alert">{formError}</p>}
        {notice && <p className="success-notice" role="status">✓ {notice}</p>}
      </section>
      <footer className="student-footer"><span>친구의 기록은 볼 수 없어요.</span><Link href="/teacher">교사용</Link></footer>
    </main>
  );
}
