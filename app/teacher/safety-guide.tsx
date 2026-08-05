"use client";

import { useState } from "react";
import { safetyFeatureRecommendations, studentTabFeatures } from "../lib/safety-features";
import type { SafetyFeatureKey, SafetyFeatureSettings } from "../lib/domain";

export function SafetyGuide({
  settings,
  saving,
  onUpdate,
}: {
  settings: SafetyFeatureSettings;
  saving: boolean;
  onUpdate: (key: SafetyFeatureKey, enabled: boolean) => Promise<boolean>;
}) {
  const [draft, setDraft] = useState(settings);
  const [message, setMessage] = useState("");

  async function updateFeature(key: SafetyFeatureKey) {
    if (studentTabFeatures.some((entry) => entry.key === key) && !draft[key] && studentTabFeatures.filter((entry) => draft[entry.key]).length === 0) {
      setMessage("학생 화면에는 최소 한 개의 기능 탭이 필요합니다.");
      setDraft((current) => ({ ...current, [key]: true }));
      return;
    }
    setMessage("학생 화면에 반영하는 중입니다…");
    const saved = await onUpdate(key, draft[key]);
    if (saved) {
      const recommendation = safetyFeatureRecommendations.find((entry) => entry.key === key);
      const studentTab = studentTabFeatures.find((entry) => entry.key === key);
      setMessage(`${recommendation?.title ?? studentTab?.title ?? "선택 기능"}을 반영했습니다. 데모 학생 화면은 즉시, 실사용 화면은 최대 15초 안에 바뀝니다.`);
    } else {
      setMessage("반영하지 못했습니다. 화면 위쪽 안내를 확인해 주세요.");
    }
  }

  return (
    <section className="safety-guide-dashboard">
      <article className="panel student-tab-settings">
        <div><p className="eyebrow">학생 화면 구성</p><h2>사용할 기능 탭 선택</h2><p>사용하지 않는 탭은 학생 화면에서 숨길 수 있습니다.</p></div>
        <div className="student-tab-setting-grid">{studentTabFeatures.map((feature) => {
          const changed = draft[feature.key] !== settings[feature.key];
          return <article key={feature.key} className={draft[feature.key] ? "enabled" : ""}><span>{feature.icon}</span><strong>{feature.title}</strong><label><input type="checkbox" checked={draft[feature.key]} onChange={(event) => { setDraft((current) => ({ ...current, [feature.key]: event.target.checked })); setMessage("변경되었습니다. 해당 탭의 반영 버튼을 눌러 주세요."); }} />{draft[feature.key] ? "사용" : "숨김"}</label><button type="button" disabled={saving} onClick={() => void updateFeature(feature.key)}>{saving ? "반영 중…" : changed ? "반영" : "다시 반영"}</button></article>;
        })}</div>
      </article>
      <article className="panel safety-guide-intro">
        <div>
          <p className="eyebrow">교사가 고르는 학생 화면 기능</p>
          <h2>안전 가이드 추천 기능</h2>
          <p>기능을 고르고 <strong>학생 화면에 반영</strong>을 누르세요.</p>
        </div>
        <div className="feature-active-count"><strong>{Object.values(settings).filter(Boolean).length}</strong><span>개 사용 중</span></div>
      </article>

      {message && <p className="dashboard-notice" role="status">{message}</p>}

      <section className="feature-recommendation-grid" aria-label="추천 안전 기능">
        {safetyFeatureRecommendations.map((feature) => {
          const changed = draft[feature.key] !== settings[feature.key];
          return (
            <article className={`panel feature-recommendation ${draft[feature.key] ? "enabled" : ""}`} key={feature.key}>
              <div className="feature-card-heading"><span>{feature.icon}</span><i>{changed ? "반영 대기" : settings[feature.key] ? "사용 중" : "사용 안 함"}</i></div>
              <h3>{feature.title}</h3>
              <p>{feature.description}</p>
              <small>{feature.studentEffect}</small>
              <div className="feature-update-row">
                <label className="feature-toggle">
                  <input
                    type="checkbox"
                    checked={draft[feature.key]}
                    onChange={(event) => { setDraft((current) => ({ ...current, [feature.key]: event.target.checked })); setMessage("변경되었습니다. 학생 화면에 반영을 눌러 주세요."); }}
                  />
                  <span>{draft[feature.key] ? "학생 화면에서 사용" : "학생 화면에서 숨김"}</span>
                </label>
                <button className="teacher-primary" disabled={saving} onClick={() => void updateFeature(feature.key)}>{saving ? "반영 중…" : changed ? "학생 화면에 반영" : "다시 반영"}</button>
              </div>
            </article>
          );
        })}
      </section>

      <section className="guide-grid safety-principles">
        <article className="panel"><p className="eyebrow">구축에서 제외한 기능</p><h2>자동화하지 않은 이유</h2><ul className="guide-list"><li><strong>정신건강·고립 자동 진단</strong><span>학급 기록만으로 진단할 수 없어 관찰 신호로 제한했습니다.</span></li><li><strong>학생의 부정 친구 지목</strong><span>학생에게 싫은 친구를 고르게 하지 않습니다. 관계 어려움은 교사가 확인한 사실만 별도 기록합니다.</span></li><li><strong>나이스 직접 업로드</strong><span>학교별 양식·권한·기록 책임이 달라 검토용 CSV까지만 제공합니다.</span></li><li><strong>Wee센터 자동 신청</strong><span>전문가 연계는 학교의 공식 위기 대응 절차와 교사 판단을 따릅니다.</span></li></ul></article>
        <article className="panel"><p className="eyebrow">업데이트 원칙</p><h2>기능을 켜기 전에 확인해요</h2><ul className="guide-list positive"><li><strong>학급 상황에 맞는 기능만 선택</strong><span>모든 기능을 한꺼번에 켤 필요는 없습니다.</span></li><li><strong>학생에게 목적을 먼저 설명</strong><span>평가나 순위가 아니라 기록을 돕는 기능임을 안내합니다.</span></li><li><strong>학생 화면에서 직접 점검</strong><span>업데이트 후 학생 계정으로 문구와 동작을 확인합니다.</span></li><li><strong>위기 상황은 공식 절차 우선</strong><span>앱 안내만으로 대응하지 않고 학교 매뉴얼과 전문기관 연계를 따릅니다.</span></li></ul></article>
      </section>
    </section>
  );
}
