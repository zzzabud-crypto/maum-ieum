import type {
  ClassroomData,
  EmotionLog,
  RelationshipEdge,
  StudentMetrics,
  TeacherObservation,
} from "./domain";
import { learningBehaviorDraft } from "./learning-note-analytics";

const emotionBaseScore: Record<EmotionLog["emotion"], number> = {
  기쁨: 88,
  평온: 82,
  기대: 78,
  피곤함: 56,
  걱정: 46,
  속상함: 36,
  화남: 32,
};

export function emotionComfortScore(log: EmotionLog) {
  const positive = ["기쁨", "평온", "기대"].includes(log.emotion);
  const adjustment = (log.intensity - 3) * (positive ? 3 : -5);
  return Math.max(10, Math.min(95, emotionBaseScore[log.emotion] + adjustment));
}

export interface ClassEmotionSnapshot {
  date: string;
  average: number;
  recorded: number;
  logs: Array<EmotionLog & { score: number }>;
}

export function classEmotionSnapshots(data: ClassroomData): ClassEmotionSnapshot[] {
  const activeIds = new Set(data.students.filter((student) => student.active).map((student) => student.id));
  const dates = [...new Set(data.emotions.map((entry) => entry.date))].sort();
  return dates.map((date) => {
    const latestByStudent = new Map<string, EmotionLog>();
    data.emotions
      .filter((entry) => entry.date === date && activeIds.has(entry.studentId))
      .forEach((entry) => latestByStudent.set(entry.studentId, entry));
    const logs = [...latestByStudent.values()].map((entry) => ({ ...entry, score: emotionComfortScore(entry) }));
    return {
      date,
      average: logs.length ? Math.round(logs.reduce((sum, entry) => sum + entry.score, 0) / logs.length) : 0,
      recorded: logs.length,
      logs,
    };
  });
}

function buildUndirectedAdjacency(studentIds: string[], edges: RelationshipEdge[]) {
  const adjacency = new Map(studentIds.map((id) => [id, new Set<string>()]));
  for (const edge of edges) {
    if (edge.from === edge.to) continue;
    adjacency.get(edge.from)?.add(edge.to);
    adjacency.get(edge.to)?.add(edge.from);
  }
  return adjacency;
}

function betweennessCentrality(studentIds: string[], edges: RelationshipEdge[]) {
  const adjacency = buildUndirectedAdjacency(studentIds, edges);
  const scores = new Map(studentIds.map((id) => [id, 0]));

  for (const source of studentIds) {
    const stack: string[] = [];
    const predecessors = new Map(studentIds.map((id) => [id, [] as string[]]));
    const pathCount = new Map(studentIds.map((id) => [id, 0]));
    const distance = new Map(studentIds.map((id) => [id, -1]));
    pathCount.set(source, 1);
    distance.set(source, 0);

    const queue = [source];
    while (queue.length) {
      const vertex = queue.shift()!;
      stack.push(vertex);
      for (const neighbor of adjacency.get(vertex) ?? []) {
        if (distance.get(neighbor) === -1) {
          queue.push(neighbor);
          distance.set(neighbor, (distance.get(vertex) ?? 0) + 1);
        }
        if (distance.get(neighbor) === (distance.get(vertex) ?? 0) + 1) {
          pathCount.set(neighbor, (pathCount.get(neighbor) ?? 0) + (pathCount.get(vertex) ?? 0));
          predecessors.get(neighbor)?.push(vertex);
        }
      }
    }

    const dependency = new Map(studentIds.map((id) => [id, 0]));
    while (stack.length) {
      const vertex = stack.pop()!;
      for (const predecessor of predecessors.get(vertex) ?? []) {
        const vertexPaths = pathCount.get(vertex) ?? 1;
        const contribution = ((pathCount.get(predecessor) ?? 0) / vertexPaths) * (1 + (dependency.get(vertex) ?? 0));
        dependency.set(predecessor, (dependency.get(predecessor) ?? 0) + contribution);
      }
      if (vertex !== source) scores.set(vertex, (scores.get(vertex) ?? 0) + (dependency.get(vertex) ?? 0));
    }
  }

  const size = studentIds.length;
  const normalization = size > 2 ? 1 / ((size - 1) * (size - 2)) : 0;
  for (const id of studentIds) scores.set(id, (scores.get(id) ?? 0) * normalization);
  return scores;
}

function closenessCentrality(studentIds: string[], edges: RelationshipEdge[]) {
  const adjacency = buildUndirectedAdjacency(studentIds, edges);
  const scores = new Map<string, number>();

  for (const source of studentIds) {
    const distance = new Map([[source, 0]]);
    const queue = [source];
    while (queue.length) {
      const vertex = queue.shift()!;
      for (const neighbor of adjacency.get(vertex) ?? []) {
        if (!distance.has(neighbor)) {
          distance.set(neighbor, (distance.get(vertex) ?? 0) + 1);
          queue.push(neighbor);
        }
      }
    }
    const reachable = distance.size - 1;
    const totalDistance = [...distance.values()].reduce((sum, value) => sum + value, 0);
    const score = reachable && totalDistance
      ? (reachable / totalDistance) * (reachable / Math.max(1, studentIds.length - 1))
      : 0;
    scores.set(source, score);
  }
  return scores;
}

export function calculateMetrics(data: ClassroomData): StudentMetrics[] {
  const studentIds = data.students.filter((student) => student.active).map((student) => student.id);
  const rounds = [...new Set(data.relationships.map((edge) => edge.round))].sort();
  const latestRound = rounds.at(-1);
  const validEdges = data.relationships.filter(
    (edge) => (!latestRound || edge.round === latestRound)
      && studentIds.includes(edge.from)
      && studentIds.includes(edge.to)
      && edge.from !== edge.to,
  );
  const between = betweennessCentrality(studentIds, validEdges);
  const close = closenessCentrality(studentIds, validEdges);

  return studentIds.map((studentId) => {
    const incoming = validEdges.filter((edge) => edge.to === studentId).length;
    const outgoingEdges = validEdges.filter((edge) => edge.from === studentId);
    const outgoing = outgoingEdges.length;
    const reciprocated = outgoingEdges.filter((edge) =>
      validEdges.some((candidate) => candidate.from === edge.to && candidate.to === studentId),
    ).length;
    const gratitudeReceived = data.gratitude.filter((entry) => entry.receiverId === studentId).length;
    const recentEmotionLogs = data.emotions
      .filter((entry) => entry.studentId === studentId)
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 3);
    const recentLowMoodCount = recentEmotionLogs.filter(
      (entry) => ["걱정", "속상함", "화남"].includes(entry.emotion) && entry.intensity >= 4,
    ).length;
    const reasons: string[] = [];
    if (incoming === 0) reasons.push("최근 긍정 관계 설문에서 선택받은 기록이 없음");
    else if (incoming === 1) reasons.push("최근 긍정 관계 설문의 연결이 적음");
    if (recentLowMoodCount >= 2) reasons.push("최근 3회 중 강한 불편 정서가 2회 이상 기록됨");
    if (outgoing === 0) reasons.push("최근 관계 설문 참여 기록을 확인할 필요가 있음");

    const signal = incoming === 0 && recentLowMoodCount >= 2
      ? "관찰 필요"
      : reasons.length
        ? "살펴보기"
        : "안정";

    return {
      studentId,
      incoming,
      outgoing,
      reciprocated,
      degreeCentrality: incoming / Math.max(1, studentIds.length - 1),
      betweennessCentrality: between.get(studentId) ?? 0,
      closenessCentrality: close.get(studentId) ?? 0,
      gratitudeReceived,
      recentLowMoodCount,
      signal,
      reasons,
    };
  });
}

export interface RelationshipRoundSnapshot {
  round: string;
  incoming: number;
  outgoing: number;
  reciprocated: number;
  uniqueConnections: number;
  comfortableMoodRate: number | null;
  uncomfortableMoodRate: number | null;
  moodRecordCount: number;
}

export function relationshipRoundSnapshots(data: ClassroomData, studentId: string): RelationshipRoundSnapshot[] {
  const rounds = [...new Set(data.relationships.map((edge) => edge.round))].sort();
  return rounds.map((round) => {
    const edges = data.relationships.filter((edge) => edge.round === round);
    const outgoingEdges = edges.filter((edge) => edge.from === studentId);
    const incomingEdges = edges.filter((edge) => edge.to === studentId);
    const connected = new Set([
      ...outgoingEdges.map((edge) => edge.to),
      ...incomingEdges.map((edge) => edge.from),
    ]);
    const moods = data.emotions.filter((entry) => entry.studentId === studentId && entry.date.startsWith(round));
    const comfortable = moods.filter((entry) => ["기쁨", "평온", "기대"].includes(entry.emotion)).length;
    const uncomfortable = moods.filter((entry) => ["걱정", "속상함", "화남"].includes(entry.emotion) && entry.intensity >= 4).length;
    return {
      round,
      incoming: incomingEdges.length,
      outgoing: outgoingEdges.length,
      reciprocated: outgoingEdges.filter((edge) => edges.some((candidate) => candidate.from === edge.to && candidate.to === studentId)).length,
      uniqueConnections: connected.size,
      comfortableMoodRate: moods.length ? comfortable / moods.length : null,
      uncomfortableMoodRate: moods.length ? uncomfortable / moods.length : null,
      moodRecordCount: moods.length,
    };
  });
}

export function relationshipChangeNotes(data: ClassroomData, studentId: string) {
  const snapshots = relationshipRoundSnapshots(data, studentId);
  if (snapshots.length < 2) return ["두 회차 이상 기록이 쌓이면 관계와 마음 기록의 변화를 비교할 수 있습니다."];
  const previous = snapshots.at(-2)!;
  const latest = snapshots.at(-1)!;
  const incomingDelta = latest.incoming - previous.incoming;
  const reciprocalDelta = latest.reciprocated - previous.reciprocated;
  const notes = [
    incomingDelta > 0
      ? `긍정 선택을 받은 연결이 ${previous.incoming}건에서 ${latest.incoming}건으로 늘었습니다.`
      : incomingDelta < 0
        ? `긍정 선택을 받은 연결이 ${previous.incoming}건에서 ${latest.incoming}건으로 줄어 참여·결석·모둠 변화의 영향을 확인할 필요가 있습니다.`
        : `긍정 선택을 받은 연결은 ${latest.incoming}건으로 이전 회차와 같습니다.`,
    reciprocalDelta > 0
      ? `서로 선택한 관계가 ${previous.reciprocated}건에서 ${latest.reciprocated}건으로 늘었습니다.`
      : reciprocalDelta < 0
        ? `서로 선택한 관계가 ${previous.reciprocated}건에서 ${latest.reciprocated}건으로 줄어 실제 생활 장면을 추가로 살펴보세요.`
        : `서로 선택한 관계는 ${latest.reciprocated}건으로 유지되었습니다.`,
  ];
  if (latest.uncomfortableMoodRate !== null && previous.uncomfortableMoodRate !== null) {
    const moodDelta = latest.uncomfortableMoodRate - previous.uncomfortableMoodRate;
    notes.push(
      Math.abs(moodDelta) < 0.15
        ? "강한 불편 정서 기록 비율은 이전 회차와 비슷합니다."
        : moodDelta > 0
          ? `강한 불편 정서 기록 비율이 ${Math.round(previous.uncomfortableMoodRate * 100)}%에서 ${Math.round(latest.uncomfortableMoodRate * 100)}%로 늘었습니다. 관계 변화와 같은 시기에 나타났는지 대화로 확인하세요.`
          : `강한 불편 정서 기록 비율이 ${Math.round(previous.uncomfortableMoodRate * 100)}%에서 ${Math.round(latest.uncomfortableMoodRate * 100)}%로 줄었습니다.`,
    );
  } else {
    notes.push("같은 회차의 마음 기록이 부족해 관계 변화와 함께 해석할 수 없습니다.");
  }
  return notes;
}

export function getObservationEvidence(data: ClassroomData, studentId: string) {
  const observations = data.observations.filter((entry) => entry.studentId === studentId);
  const diaries = data.diaries.filter((entry) => entry.studentId === studentId);
  const received = data.gratitude.filter((entry) => entry.receiverId === studentId);
  const learningNotes = (data.learningNotes ?? []).filter((entry) => entry.studentId === studentId);
  const metrics = calculateMetrics(data).find((entry) => entry.studentId === studentId);
  return { observations, diaries, received, learningNotes, metrics };
}

function latestObservation(observations: TeacherObservation[]) {
  return [...observations].sort((a, b) => b.date.localeCompare(a.date))[0];
}

export function generateNeisDraft(data: ClassroomData, studentId: string) {
  const { observations, diaries, received, learningNotes } = getObservationEvidence(data, studentId);
  const latest = latestObservation(observations);
  const evidenceCount = observations.length + diaries.length + received.length;
  if (!latest || evidenceCount < 2) {
    return "자동 초안 생성에 필요한 교사 관찰 근거가 부족합니다. 학생 일기와 또래 칭찬 기록은 참고하되, 실제 수업·생활 장면을 교사가 확인하여 관찰 메모를 먼저 추가해 주세요.";
  }

  const gratitudePhrase = received.length
    ? `또래 칭찬 활동에서 배려와 협력 행동이 ${received.length}회 기록되었고, `
    : "학급 활동에 꾸준히 참여하며, ";
  const diaryPhrase = diaries[0]
    ? `자신의 경험과 감정을 ${diaries[0].type} 기록으로 구체화함. `
    : "자신의 경험을 돌아보려는 태도를 보임. ";
  const learningPhrase = learningNotes.length ? `${learningBehaviorDraft(learningNotes, studentId)} ` : "";
  return `${gratitudePhrase}${diaryPhrase}${learningPhrase}${latest.text} 교사의 지속적인 관찰과 학생의 실제 참여 장면을 바탕으로 공동체 안에서 자신의 역할을 책임 있게 수행하려는 태도가 돋보임.`;
}

export function generateParentComment(data: ClassroomData, studentId: string) {
  const { observations, diaries, received } = getObservationEvidence(data, studentId);
  const latest = latestObservation(observations);
  const student = data.students.find((entry) => entry.id === studentId);
  const name = student?.displayName ?? "자녀";
  const strength = received[0]?.action;
  const reflection = diaries[0]?.text;
  const parts = [
    `${name}는 학교에서 자신의 마음과 경험을 차분히 표현하는 연습을 이어가고 있습니다.`,
    strength ? `친구들은 “${strength}”와 같은 구체적인 행동에 고마움을 전했습니다.` : "친구와 함께하는 활동 속에서 작은 강점을 찾아가고 있습니다.",
    reflection ? `최근 기록에서는 “${reflection}”라고 스스로 하루를 돌아보았습니다.` : "일상 기록이 더 쌓이면 변화 과정을 함께 살펴보겠습니다.",
    latest ? `담임교사는 ${latest.text}` : "담임교사는 수업과 쉬는 시간의 실제 모습을 계속 관찰하고 있습니다.",
  ];
  return parts.join(" ");
}

export function classroomSummary(data: ClassroomData) {
  const metrics = calculateMetrics(data);
  const stable = metrics.filter((entry) => entry.signal === "안정").length;
  const watch = metrics.filter((entry) => entry.signal === "살펴보기").length;
  const observe = metrics.filter((entry) => entry.signal === "관찰 필요").length;
  const today = [...data.emotions].sort((a, b) => b.date.localeCompare(a.date))[0]?.date;
  const todayLogs = data.emotions.filter((entry) => entry.date === today);
  const positive = todayLogs.filter((entry) => ["기쁨", "평온", "기대"].includes(entry.emotion)).length;
  return {
    stable,
    watch,
    observe,
    checkInRate: todayLogs.length / Math.max(1, data.students.length),
    positiveRate: positive / Math.max(1, todayLogs.length),
  };
}
