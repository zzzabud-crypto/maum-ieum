export type EmotionName =
  | "기쁨"
  | "평온"
  | "기대"
  | "걱정"
  | "속상함"
  | "화남"
  | "피곤함";

export type DiaryType = "키워드" | "한 문장" | "세 줄";

export type PraiseCategory = "배려" | "협력" | "책임" | "정직" | "도전" | "기타";

export interface Student {
  id: string;
  displayName: string;
  active: boolean;
}

export interface EmotionLog {
  studentId: string;
  date: string;
  emotion: EmotionName;
  intensity: number;
  note?: string;
}

export interface DiaryLog {
  studentId: string;
  date: string;
  type: DiaryType;
  text: string;
  keywords: string[];
}

export interface LearningNote {
  studentId: string;
  date: string;
  period: number;
  subject: string;
  knowledge: string;
  feeling: string;
}

export interface GratitudeLog {
  senderId: string;
  receiverId: string;
  date: string;
  category: PraiseCategory;
  action: string;
}

export interface RelationshipEdge {
  from: string;
  to: string;
  round: string;
  prompt: "함께활동" | "도움요청";
}

export interface TeacherObservation {
  studentId: string;
  date: string;
  text: string;
  category: "관계" | "자기관리" | "협력" | "기타";
  situation?: "수업" | "모둠" | "쉬는 시간" | "급식" | "행사" | "기타";
}

export type TeacherTaskStatus = "확인함" | "대화함" | "추후 확인";

export interface TeacherTaskUpdate {
  taskKey: string;
  studentId: string;
  status: TeacherTaskStatus;
  updatedAt: string;
}

export interface CounselingRecord {
  id: string;
  studentId: string;
  date: string;
  summary: string;
  nextAction: string;
  followUpDate: string;
  status: "예정" | "완료";
}

export type BehaviorDraftStatus = "초안" | "검토 완료";

export interface BehaviorDraft {
  id: string;
  studentId: string;
  term: string;
  text: string;
  status: BehaviorDraftStatus;
  updatedAt: string;
}

export interface StudentRosterEntry {
  id: string;
  displayName: string;
  pin?: string;
  active: boolean;
}

export type SafetyFeatureKey =
  | "emotionTab"
  | "diaryTab"
  | "gratitudeTab"
  | "relationshipTab"
  | "learningTab"
  | "privacyReminder"
  | "concretePraisePrompts"
  | "emotionPauseGuide"
  | "relationshipPrivacyGuide";

export type SafetyFeatureSettings = Record<SafetyFeatureKey, boolean>;

export type RelationshipConcernStatus = "확인 필요" | "대화 중" | "해소 관찰";

export interface RelationshipConcern {
  id: string;
  studentIdA: string;
  studentIdB?: string;
  date: string;
  round: string;
  situation: "수업" | "모둠" | "쉬는 시간" | "급식" | "행사" | "온라인" | "기타";
  observation: string;
  severity: "낮음" | "중간" | "높음";
  status: RelationshipConcernStatus;
}

export interface ClassroomData {
  className: string;
  students: Student[];
  emotions: EmotionLog[];
  diaries: DiaryLog[];
  learningNotes: LearningNote[];
  gratitude: GratitudeLog[];
  relationships: RelationshipEdge[];
  observations: TeacherObservation[];
  counseling: CounselingRecord[];
  taskUpdates: TeacherTaskUpdate[];
  behaviorDrafts: BehaviorDraft[];
  relationshipConcerns: RelationshipConcern[];
  safetyFeatures: SafetyFeatureSettings;
}

export interface StudentMetrics {
  studentId: string;
  incoming: number;
  outgoing: number;
  reciprocated: number;
  degreeCentrality: number;
  betweennessCentrality: number;
  closenessCentrality: number;
  gratitudeReceived: number;
  recentLowMoodCount: number;
  signal: "안정" | "살펴보기" | "관찰 필요";
  reasons: string[];
}

export interface GasResponse<T> {
  ok: boolean;
  data?: T;
  error?: string;
}
