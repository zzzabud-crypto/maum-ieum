import type { SafetyFeatureKey, SafetyFeatureSettings } from "./domain";

export const defaultSafetyFeatures: SafetyFeatureSettings = {
  emotionTab: true,
  diaryTab: true,
  gratitudeTab: true,
  relationshipTab: true,
  learningTab: true,
  privacyReminder: true,
  concretePraisePrompts: true,
  emotionPauseGuide: false,
  relationshipPrivacyGuide: true,
};

export const studentTabFeatures: Array<{ key: SafetyFeatureKey; title: string; icon: string }> = [
  { key: "emotionTab", title: "마음 체크인", icon: "☀" },
  { key: "diaryTab", title: "하루 기록", icon: "✎" },
  { key: "gratitudeTab", title: "고마워, 친구야", icon: "★" },
  { key: "relationshipTab", title: "함께하고 싶은 친구", icon: "↔" },
  { key: "learningTab", title: "배움노트", icon: "🌱" },
];

export const safetyFeatureRecommendations: Array<{
  key: SafetyFeatureKey;
  title: string;
  description: string;
  studentEffect: string;
  icon: string;
}> = [
  {
    key: "privacyReminder",
    title: "기록 전 개인정보 안내",
    description: "친구의 비밀·개인정보를 자세히 적지 않도록 안내합니다.",
    studentEffect: "학생 화면 상단에 비공개 기록 안내 표시",
    icon: "01",
  },
  {
    key: "concretePraisePrompts",
    title: "구체적 칭찬 문장 도우미",
    description: "실제로 본 행동을 고르는 칭찬 문장 예시를 제공합니다.",
    studentEffect: "칭찬 탭에 행동 예시 버튼 표시",
    icon: "02",
  },
  {
    key: "emotionPauseGuide",
    title: "강한 마음 3분 쉼 안내",
    description: "마음 크기 4~5일 때 짧은 안정 순서를 안내합니다.",
    studentEffect: "강한 감정 선택 시 3분 쉼 안내 표시",
    icon: "03",
  },
  {
    key: "relationshipPrivacyGuide",
    title: "관계 설문 비공개 약속",
    description: "친구 선택이 공개 순위가 아님을 다시 안내합니다.",
    studentEffect: "관계 설문에 비공개 원칙 표시",
    icon: "04",
  },
];

export const DEMO_SAFETY_STORAGE_KEY = "maum-ieum-safety-features";
export const DEMO_SAFETY_CHANGE_EVENT = "maum-ieum-safety-features-changed";

export function readDemoSafetyFeatures(): SafetyFeatureSettings {
  if (typeof window === "undefined") return defaultSafetyFeatures;
  try {
    const saved = JSON.parse(window.localStorage.getItem(DEMO_SAFETY_STORAGE_KEY) || "{}") as Partial<SafetyFeatureSettings>;
    return { ...defaultSafetyFeatures, ...saved };
  } catch {
    return defaultSafetyFeatures;
  }
}

export function writeDemoSafetyFeatures(settings: SafetyFeatureSettings) {
  window.localStorage.setItem(DEMO_SAFETY_STORAGE_KEY, JSON.stringify(settings));
  window.dispatchEvent(new CustomEvent(DEMO_SAFETY_CHANGE_EVENT));
}
