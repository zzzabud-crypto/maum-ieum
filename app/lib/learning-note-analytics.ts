import type { LearningNote } from "./domain";

function cleanSentence(text: string) {
  return text.trim().replace(/[.!?]+$/g, "");
}

export function learningParticipationDays(notes: LearningNote[], studentId: string) {
  return new Set(notes.filter((entry) => entry.studentId === studentId).map((entry) => entry.date)).size;
}

export function subjectSpecialtyDraft(note: LearningNote) {
  const knowledge = cleanSentence(note.knowledge);
  let achievement = "";
  if (knowledge.endsWith("방법을 배움")) achievement = `${knowledge.slice(0, -2)} 자신의 말로 설명하고 활동에 적용할 수 있음.`;
  else if (knowledge.endsWith("정리함")) achievement = `${knowledge.slice(0, -1)}하여 핵심 내용을 설명할 수 있음.`;
  else if (knowledge.endsWith("기록함")) achievement = `${knowledge.slice(0, -1)}한 결과를 근거와 함께 설명할 수 있음.`;
  else if (knowledge.endsWith("배움")) achievement = `${knowledge.slice(0, -2).trim()} 이해하고 자신의 말로 설명할 수 있음.`;
  else achievement = `${knowledge}에 대해 이해한 내용을 자신의 말로 설명할 수 있음.`;
  return `(${note.subject}) ${achievement}`;
}

export function subjectSpecialtyDrafts(notes: LearningNote[], studentId: string) {
  const latestBySubject = new Map<string, LearningNote>();
  notes
    .filter((entry) => entry.studentId === studentId && entry.subject.trim())
    .sort((a, b) => a.date.localeCompare(b.date) || a.period - b.period)
    .forEach((entry) => latestBySubject.set(entry.subject.trim(), entry));
  return [...latestBySubject.values()].map((entry) => ({ subject: entry.subject, source: entry.knowledge, draft: subjectSpecialtyDraft(entry) }));
}

export function learningBehaviorDraft(notes: LearningNote[], studentId: string) {
  const recent = notes.filter((entry) => entry.studentId === studentId && entry.feeling.trim()).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8);
  if (!recent.length) return "배움노트의 마음·느낌 기록이 쌓이면 행동발달 추천 문구를 만들 수 있음.";
  const feelings = recent.map((entry) => entry.feeling).join(" ");
  const traits: string[] = [];
  if (/어렵|처음|다시|자신감|뿌듯/.test(feelings)) traits.push("어려운 과제에서도 방법을 바꾸어 끝까지 시도함");
  if (/친구|함께|설명|들으/.test(feelings)) traits.push("친구의 설명을 듣고 함께 해결하는 과정의 가치를 이해함");
  if (/궁금|알아보고|흥미|재미/.test(feelings)) traits.push("새롭게 알게 된 내용에 호기심을 갖고 더 알아보려는 태도를 보임");
  if (!traits.length) traits.push("학습 후 느낀 점을 구체적으로 표현하고 자신의 배움 과정을 성찰함");
  return `${traits.slice(0, 2).join(". ")}.`;
}
