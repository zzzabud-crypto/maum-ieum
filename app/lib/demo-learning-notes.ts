import type { LearningNote } from "./domain";

export const DEMO_LEARNING_NOTES_STORAGE_KEY = "maum-ieum-demo-learning-notes";
export const DEMO_LEARNING_NOTES_CHANGE_EVENT = "maum-ieum-demo-learning-notes-changed";

export function readDemoLearningNotes(fallback: LearningNote[]): LearningNote[] {
  if (typeof window === "undefined") return fallback;
  const raw = window.localStorage.getItem(DEMO_LEARNING_NOTES_STORAGE_KEY);
  if (!raw) return fallback;
  try {
    const parsed = JSON.parse(raw) as LearningNote[];
    return Array.isArray(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

export function writeDemoLearningNotes(notes: LearningNote[]) {
  window.localStorage.setItem(DEMO_LEARNING_NOTES_STORAGE_KEY, JSON.stringify(notes));
  window.dispatchEvent(new CustomEvent(DEMO_LEARNING_NOTES_CHANGE_EVENT));
}
