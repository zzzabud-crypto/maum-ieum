import type {
  BehaviorDraft,
  ClassroomData,
  CounselingRecord,
  DiaryLog,
  EmotionLog,
  EmotionName,
  GratitudeLog,
  LearningNote,
  PraiseCategory,
  RelationshipConcern,
  RelationshipEdge,
  Student,
  TeacherObservation,
  TeacherTaskUpdate,
} from "./domain";
import { defaultSafetyFeatures } from "./safety-features";

const students: Student[] = Array.from({ length: 20 }, (_, index) => ({
  id: `S${String(index + 1).padStart(2, "0")}`,
  displayName: `학생 ${String(index + 1).padStart(2, "0")}`,
  active: true,
}));

const days = [
  "2026-06-10",
  "2026-06-24",
  "2026-07-08",
  "2026-07-22",
  "2026-07-29",
  "2026-08-01",
  "2026-08-04",
];

const emotionProfiles: EmotionName[][] = [
  ["평온", "기대", "기쁨", "평온", "기쁨", "피곤함", "기쁨"],
  ["기쁨", "평온", "기대", "평온", "피곤함", "평온", "평온"],
  ["기대", "기쁨", "평온", "기쁨", "평온", "걱정", "기대"],
  ["평온", "걱정", "평온", "피곤함", "걱정", "속상함", "속상함"],
  ["평온", "기쁨", "피곤함", "평온", "기대", "평온", "기쁨"],
  ["기쁨", "기대", "평온", "기쁨", "평온", "피곤함", "평온"],
  ["기대", "평온", "걱정", "평온", "피곤함", "평온", "걱정"],
  ["평온", "기쁨", "평온", "기대", "기쁨", "평온", "기쁨"],
  ["속상함", "걱정", "피곤함", "평온", "걱정", "걱정", "피곤함"],
  ["걱정", "평온", "속상함", "평온", "기대", "평온", "걱정"],
  ["평온", "기대", "평온", "기쁨", "기대", "기쁨", "기쁨"],
  ["기대", "기쁨", "평온", "기쁨", "평온", "기쁨", "평온"],
  ["평온", "피곤함", "평온", "기대", "평온", "기쁨", "평온"],
  ["기쁨", "평온", "기대", "기쁨", "평온", "피곤함", "기대"],
  ["평온", "기대", "평온", "걱정", "평온", "기쁨", "피곤함"],
  ["기대", "평온", "기쁨", "평온", "기대", "평온", "기쁨"],
  ["평온", "걱정", "평온", "기대", "피곤함", "평온", "평온"],
  ["기쁨", "평온", "기쁨", "피곤함", "평온", "기대", "기대"],
  ["평온", "기대", "평온", "기쁨", "평온", "피곤함", "평온"],
  ["기대", "평온", "기쁨", "평온", "기쁨", "평온", "기쁨"],
];

const emotions: EmotionLog[] = students.flatMap((student, studentIndex) => {
  const sequence = emotionProfiles[studentIndex];
  return days.map((date, dayIndex) => {
    const emotion = sequence[dayIndex];
    const lowMood = ["걱정", "속상함", "화남"].includes(emotion);
    const tired = emotion === "피곤함";
    return {
      studentId: student.id,
      date,
      emotion,
      intensity: lowMood ? (student.id === "S04" || student.id === "S07" ? 4 : 3) : tired ? 3 : ((dayIndex + studentIndex) % 3) + 2,
    };
  });
});

function weekdayDates(start: string, count: number) {
  const dates: string[] = [];
  const cursor = new Date(`${start}T00:00:00Z`);
  while (dates.length < count) {
    const day = cursor.getUTCDay();
    if (day >= 1 && day <= 5) dates.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return dates;
}

const learningSamples = [
  { subject: "국어", knowledge: "글의 중심 생각을 찾고 근거 문장을 표시하는 방법을 배움.", feeling: "친구의 설명을 들으니 헷갈렸던 부분이 이해되어 뿌듯했음." },
  { subject: "수학", knowledge: "분모가 같은 분수의 크기를 수직선에서 비교하는 방법을 배움.", feeling: "처음에는 어려웠지만 그림으로 나타내니 자신감이 생겼음." },
  { subject: "사회", knowledge: "우리 지역의 공공기관이 하는 일을 사례로 정리함.", feeling: "우리 생활과 연결된 일을 찾아보는 과정이 흥미로웠음." },
  { subject: "과학", knowledge: "물질이 물에 녹을 때 나타나는 변화를 관찰하고 기록함.", feeling: "예상과 다른 결과가 나와 이유를 더 알아보고 싶었음." },
  { subject: "도덕", knowledge: "갈등 상황에서 서로의 마음을 듣고 해결 방법을 찾는 순서를 배움.", feeling: "내 말뿐 아니라 친구의 이유도 들어야겠다고 느낌." },
  { subject: "체육", knowledge: "모둠이 안전하게 협력하려면 역할과 규칙을 먼저 정해야 함을 배움.", feeling: "친구와 패스를 주고받으며 함께 성공해서 즐거웠음." },
];

const learningNotes: LearningNote[] = students.flatMap((student, studentIndex) => {
  const participationDays = studentIndex === 0 ? 54 : 18 + ((studentIndex * 7) % 31);
  return weekdayDates("2026-05-13", participationDays).map((date, index) => {
    const sample = learningSamples[(index + studentIndex) % learningSamples.length];
    return { studentId: student.id, date, period: (index % 6) + 1, ...sample };
  });
});

const diaries: DiaryLog[] = [
  { studentId: "S01", date: "2026-08-04", type: "한 문장", text: "모둠 준비물을 함께 정리해서 뿌듯했다.", keywords: ["협력", "정리", "뿌듯함"] },
  { studentId: "S02", date: "2026-08-04", type: "세 줄", text: "쉬는 시간에 친구와 책을 읽었다. 차분하고 즐거웠다. 내일도 먼저 같이 읽자고 말해 보고 싶다.", keywords: ["독서", "친구", "제안"] },
  { studentId: "S03", date: "2026-08-04", type: "키워드", text: "축구, 패스, 응원", keywords: ["축구", "패스", "응원"] },
  { studentId: "S04", date: "2026-08-04", type: "세 줄", text: "급식실에 늦게 도착해 혼자 앉았다. 조금 속상했다. 다음에는 친구에게 자리를 물어보겠다.", keywords: ["급식", "속상함", "도움요청"] },
  { studentId: "S05", date: "2026-08-04", type: "한 문장", text: "짝과 함께 문제를 풀어서 재미있었다.", keywords: ["짝", "문제해결"] },
  { studentId: "S06", date: "2026-08-04", type: "한 문장", text: "친구의 설명을 듣고 어려운 문제를 이해했다.", keywords: ["경청", "학습"] },
  { studentId: "S07", date: "2026-08-04", type: "세 줄", text: "놀이에 들어가고 싶었지만 망설였다. 조금 걱정됐다. 다음에는 먼저 인사해 보려고 한다.", keywords: ["놀이", "걱정", "인사"] },
  { studentId: "S08", date: "2026-08-04", type: "한 문장", text: "체육 시간에 친구에게 응원받아 힘이 났다.", keywords: ["체육", "응원"] },
  { studentId: "S09", date: "2026-08-04", type: "세 줄", text: "쉬는 시간에 조용히 책을 읽었다. 친구들과 이야기하지 못해 아쉬웠다. 내일은 한 명에게 먼저 인사해 보고 싶다.", keywords: ["쉬는시간", "아쉬움", "인사"] },
  { studentId: "S10", date: "2026-08-04", type: "세 줄", text: "모둠을 정할 때 말을 꺼내기 어려웠다. 긴장됐다. 다음 활동에서는 내가 할 일을 먼저 말해 보겠다.", keywords: ["모둠", "긴장", "역할"] },
  { studentId: "S11", date: "2026-08-04", type: "세 줄", text: "새 모둠에서 친구들과 의견을 나눴다. 전보다 편안했다. 다음에도 친구의 말을 끝까지 듣고 싶다.", keywords: ["성장", "모둠", "경청"] },
  { studentId: "S12", date: "2026-08-04", type: "한 문장", text: "친구가 내 이야기를 들어줘서 고마웠다.", keywords: ["경청", "감사"] },
  ...students.slice(12).map((student, index) => ({
    studentId: student.id,
    date: "2026-08-04",
    type: "키워드" as const,
    text: ["평온, 독서", "놀이, 웃음", "과학, 호기심", "나눔, 간식", "수학, 도전", "피구, 협력", "독서, 집중", "배려, 도움"][index],
    keywords: ["평온", "참여"],
  })),
];

const praiseExamples: Array<{ category: PraiseCategory; action: string }> = [
  { category: "배려", action: "준비물이 없는 친구에게 먼저 빌려주었어요." },
  { category: "협력", action: "모둠 준비물을 끝까지 함께 정리했어요." },
  { category: "책임", action: "맡은 교실 역할을 잊지 않고 마무리했어요." },
  { category: "정직", action: "실수한 일을 솔직하게 말하고 다시 고쳤어요." },
  { category: "도전", action: "어려운 발표에도 용기 내어 먼저 참여했어요." },
  { category: "배려", action: "쉬는 시간에 혼자 있던 친구에게 먼저 말을 걸었어요." },
  { category: "협력", action: "친구의 설명을 끝까지 듣고 의견을 이어 주었어요." },
  { category: "책임", action: "급식 정리 시간에 자기 자리뿐 아니라 주변도 살폈어요." },
  { category: "정직", action: "주운 물건을 바로 선생님께 가져다드렸어요." },
  { category: "도전", action: "잘 안 풀리던 문제를 포기하지 않고 다시 시도했어요." },
  { category: "배려", action: "체육 시간에 친구가 참여할 때까지 기다려 주었어요." },
  { category: "협력", action: "과학 실험 순서를 친구들에게 차분히 알려 주었어요." },
];

const gratitude: GratitudeLog[] = Array.from({ length: 48 }, (_, index) => {
  const senderIndex = index % students.length;
  const cycle = Math.floor(index / students.length);
  let receiverIndex = (senderIndex * 7 + 3 + cycle * 5) % students.length;
  if (receiverIndex === senderIndex) receiverIndex = (receiverIndex + 1) % students.length;
  const example = praiseExamples[index % praiseExamples.length];
  return {
    senderId: students[senderIndex].id,
    receiverId: students[receiverIndex].id,
    action: example.action,
    date: days[(index + cycle) % days.length],
    category: example.category,
  };
});

const relationshipRoundEdges: Record<string, string[][]> = {
  "2026-06": [
    ["S01", "S02"], ["S02", "S01"], ["S01", "S04"], ["S04", "S01"], ["S03", "S08"], ["S08", "S03"],
    ["S04", "S07"], ["S07", "S04"], ["S05", "S06"], ["S06", "S05"], ["S09", "S10"], ["S10", "S09"],
    ["S11", "S12"], ["S12", "S11"], ["S13", "S14"], ["S14", "S13"], ["S15", "S17"], ["S17", "S15"],
    ["S16", "S18"], ["S18", "S16"], ["S19", "S20"], ["S20", "S19"], ["S04", "S02"], ["S09", "S03"],
  ],
  "2026-07": [
    ["S01", "S02"], ["S02", "S01"], ["S01", "S11"], ["S11", "S01"], ["S03", "S08"], ["S08", "S03"],
    ["S04", "S01"], ["S05", "S06"], ["S06", "S05"], ["S07", "S02"], ["S09", "S10"], ["S10", "S12"],
    ["S11", "S20"], ["S20", "S11"], ["S12", "S19"], ["S13", "S14"], ["S14", "S13"], ["S15", "S17"],
    ["S16", "S14"], ["S17", "S18"], ["S18", "S17"], ["S19", "S14"], ["S04", "S07"], ["S02", "S12"],
  ],
  "2026-08": [
    ["S01", "S02"], ["S02", "S01"], ["S01", "S11"], ["S11", "S01"], ["S01", "S20"], ["S20", "S01"],
    ["S02", "S12"], ["S12", "S02"], ["S03", "S08"], ["S08", "S03"], ["S03", "S15"], ["S05", "S06"],
    ["S06", "S05"], ["S04", "S01"], ["S07", "S02"], ["S08", "S14"], ["S10", "S12"], ["S11", "S20"],
    ["S12", "S19"], ["S13", "S14"], ["S14", "S13"], ["S15", "S17"], ["S16", "S14"], ["S17", "S18"],
    ["S18", "S17"], ["S19", "S14"], ["S20", "S11"],
  ],
};

const relationships: RelationshipEdge[] = Object.entries(relationshipRoundEdges).flatMap(([round, edges]) =>
  edges.map(([from, to], index) => ({ from, to, round, prompt: index % 4 === 0 ? "도움요청" as const : "함께활동" as const })),
);

const observations: TeacherObservation[] = [
  { studentId: "S01", date: "2026-08-01", category: "협력", situation: "모둠", text: "모둠 준비를 할 때 역할이 없는 친구에게 먼저 할 일을 제안함." },
  { studentId: "S04", date: "2026-08-04", category: "관계", situation: "급식", text: "급식 자리 상황을 확인함. 다음 활동에서 자연스럽게 참여할 수 있도록 역할을 연결할 예정." },
  { studentId: "S09", date: "2026-08-04", category: "관계", situation: "쉬는 시간", text: "활동 참여 여부를 추가로 관찰하고 짧은 개별 대화를 진행할 필요가 있음." },
  { studentId: "S10", date: "2026-08-03", category: "협력", situation: "모둠", text: "모둠 발표 준비에서 자료 정리 역할을 끝까지 수행함." },
  { studentId: "S11", date: "2026-08-02", category: "관계", situation: "모둠", text: "새 모둠에서 먼저 의견을 말하고 친구의 설명을 기다리는 모습이 관찰됨." },
  { studentId: "S20", date: "2026-08-01", category: "협력", situation: "행사", text: "이동 활동에서 필요한 도움을 친구에게 구체적으로 요청하고 함께 참여함." },
];

const counseling: CounselingRecord[] = [
  { id: "C-DEMO-01", studentId: "S01", date: "2026-08-02", summary: "모둠에서 친구를 도울 때 보람을 느끼며 발표 역할에도 도전해 보고 싶다고 이야기함.", nextAction: "다음 모둠 활동에서 발표 순서 한 부분을 맡고 교사가 구체적으로 칭찬하기.", followUpDate: "2026-08-09", status: "완료" },
  { id: "C-DEMO-04", studentId: "S04", date: "2026-08-04", summary: "급식시간에 자리를 정하는 순간이 부담스럽다고 이야기함. 편한 친구와 자연스럽게 참여할 기회를 원함.", nextAction: "협력 활동에서 선택 부담이 적은 역할을 연결하고 참여 모습을 다시 확인하기.", followUpDate: "2026-08-11", status: "예정" },
];

const taskUpdates: TeacherTaskUpdate[] = [
  { taskKey: "student-S01", studentId: "S01", status: "확인함", updatedAt: "2026-08-05T08:30:00.000Z" },
  { taskKey: "student-S04", studentId: "S04", status: "추후 확인", updatedAt: "2026-08-05T08:35:00.000Z" },
];

const behaviorDrafts: BehaviorDraft[] = [
  { id: "BD-DEMO-S01", studentId: "S01", term: "2026학년도 2학기", text: "모둠 준비를 할 때 역할이 없는 친구에게 먼저 할 일을 제안하고, 친구의 의견을 들으며 공동의 과제를 책임 있게 수행하는 태도가 돋보임.", status: "검토 완료", updatedAt: "2026-08-05T09:10:00.000Z" },
  { id: "BD-DEMO-S11", studentId: "S11", term: "2026학년도 2학기", text: "새로운 모둠에서도 자신의 의견을 차분히 말하고 친구의 설명을 기다리며 협력하려는 모습이 꾸준히 관찰됨.", status: "초안", updatedAt: "2026-08-05T09:15:00.000Z" },
];

const relationshipConcerns: RelationshipConcern[] = [
  { id: "RC-DEMO-01", studentIdA: "S04", studentIdB: "S07", date: "2026-07-23", round: "2026-07", situation: "급식", observation: "자리 선택 과정에서 두 학생이 서로의 말을 끊었고, 교사가 각각의 설명을 따로 확인함.", severity: "중간", status: "대화 중" },
  { id: "RC-DEMO-02", studentIdA: "S09", date: "2026-08-02", round: "2026-08", situation: "쉬는 시간", observation: "놀이 참여를 여러 차례 망설이는 모습이 보여 참여 의사와 불편한 장면이 있었는지 개별 확인이 필요함.", severity: "낮음", status: "확인 필요" },
  { id: "RC-DEMO-03", studentIdA: "S03", studentIdB: "S08", date: "2026-06-18", round: "2026-06", situation: "모둠", observation: "역할 분담 과정에서 의견 차이가 있었으나 대화 후 역할을 다시 정하고 활동을 마침.", severity: "낮음", status: "해소 관찰" },
];

export const demoClassroom: ClassroomData = {
  className: "마음이음 데모학급",
  students,
  emotions,
  diaries,
  learningNotes,
  gratitude,
  relationships,
  observations,
  counseling,
  taskUpdates,
  behaviorDrafts,
  relationshipConcerns,
  safetyFeatures: defaultSafetyFeatures,
};

export const DEMO_STUDENT = { classCode: "DEMO", studentId: "S01", pin: "1001" };
export const DEMO_TEACHER = { classCode: "DEMO", password: "teacher-demo" };
