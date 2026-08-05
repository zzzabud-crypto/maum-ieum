import type {
  BehaviorDraft,
  ClassroomData,
  CounselingRecord,
  GasResponse,
  RelationshipConcern,
  SafetyFeatureKey,
  SafetyFeatureSettings,
  Student,
  LearningNote,
  StudentRosterEntry,
  TeacherObservation,
  TeacherTaskStatus,
} from "./domain";

export const gasConfig = {
  endpoint: process.env.NEXT_PUBLIC_GAS_WEBHOOK_URL?.trim() ?? "",
  defaultClassCode: process.env.NEXT_PUBLIC_CLASS_CODE?.trim() ?? "",
};

export const isDemoMode = !gasConfig.endpoint;

async function postGas<T>(payload: Record<string, unknown>): Promise<T> {
  if (!gasConfig.endpoint) throw new Error("Google Apps Script 주소가 설정되지 않았습니다.");
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetch(gasConfig.endpoint, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload),
      signal: controller.signal,
      redirect: "follow",
    });
    if (!response.ok) throw new Error("연동 서버가 요청을 처리하지 못했습니다.");
    const result = await response.json() as GasResponse<T>;
    if (!result.ok || result.data === undefined) throw new Error(result.error || "연동 중 오류가 발생했습니다.");
    return result.data;
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw new Error("연동 시간이 초과되었습니다. 네트워크 상태를 확인해 주세요.");
    }
    throw error;
  } finally {
    window.clearTimeout(timeout);
  }
}

export interface StudentSession {
  token: string;
  student: Student;
  classmates: Student[];
  className: string;
  safetyFeatures: SafetyFeatureSettings;
  learningNotes: LearningNote[];
}

export interface TeacherSession {
  token: string;
  className: string;
}

export function loginStudent(classCode: string, studentId: string, pin: string) {
  return postGas<StudentSession>({ action: "loginStudent", classCode, studentId, pin });
}

export function submitStudentRecord(token: string, category: string, payload: Record<string, unknown>) {
  return postGas<{ savedAt: string }>({ action: "submitStudentRecord", token, category, payload });
}

export function getStudentSafetyFeatures(token: string) {
  return postGas<{ safetyFeatures: SafetyFeatureSettings }>({ action: "getStudentSafetyFeatures", token });
}

export function loginTeacher(classCode: string, password: string) {
  return postGas<TeacherSession>({ action: "loginTeacher", classCode, password });
}

export function loadDashboard(token: string) {
  return postGas<ClassroomData>({ action: "loadDashboard", token });
}

export function addTeacherObservation(token: string, payload: TeacherObservation) {
  return postGas<{ savedAt: string }>({ action: "addTeacherObservation", token, payload });
}

export function saveCounselingRecord(token: string, payload: CounselingRecord) {
  return postGas<{ savedAt: string }>({ action: "saveCounselingRecord", token, payload });
}

export function updateTeacherTask(token: string, payload: { taskKey: string; studentId: string; status: TeacherTaskStatus }) {
  return postGas<{ savedAt: string }>({ action: "updateTeacherTask", token, payload });
}

export function saveBehaviorDraft(token: string, payload: BehaviorDraft) {
  return postGas<{ savedAt: string }>({ action: "saveBehaviorDraft", token, payload });
}

export function saveStudentRoster(token: string, students: StudentRosterEntry[]) {
  return postGas<{ students: Student[] }>({ action: "saveStudentRoster", token, payload: { students } });
}

export function saveRelationshipConcern(token: string, payload: RelationshipConcern) {
  return postGas<{ savedAt: string }>({ action: "saveRelationshipConcern", token, payload });
}

export function updateSafetyFeature(token: string, key: SafetyFeatureKey, enabled: boolean) {
  return postGas<{ safetyFeatures: SafetyFeatureSettings }>({ action: "updateSafetyFeature", token, key, enabled });
}
