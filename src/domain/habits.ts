import { shiftDateKey } from "./date";
import type { Habit } from "./types";

export function validateHabitTitle(
  rawTitle: string,
  existing: Habit[]
): { valid: true; title: string } | { valid: false; error: string } {
  const title = rawTitle.trim();
  if (!title) return { valid: false, error: "Введите название привычки" };
  if (title.length > 60) return { valid: false, error: "Название не должно превышать 60 символов" };
  const normalized = title.toLowerCase();
  if (existing.some((h) => h.title.trim().toLowerCase() === normalized)) {
    return { valid: false, error: "Такая привычка уже есть в списке" };
  }
  return { valid: true, title };
}

export function removeHabitAndCleanLogs(
  habits: Habit[],
  habitLogs: Record<string, string[]>,
  habitId: string
): { habits: Habit[]; habitLogs: Record<string, string[]> } {
  const nextHabits = habits.filter((h) => h.id !== habitId);
  const nextLogs: Record<string, string[]> = {};
  for (const [dateKey, ids] of Object.entries(habitLogs)) {
    const filtered = ids.filter((id) => id !== habitId);
    if (filtered.length > 0) nextLogs[dateKey] = filtered;
  }
  return { habits: nextHabits, habitLogs: nextLogs };
}

export function toggleHabitForDate(
  habitLogs: Record<string, string[]>,
  dateKey: string,
  today: string,
  habitId: string
): { ok: true; habitLogs: Record<string, string[]> } | { ok: false; error: string } {
  if (dateKey > today) {
    return { ok: false, error: "Отмечать можно только сегодняшний и прошедшие дни" };
  }
  const current = habitLogs[dateKey] ?? [];
  const exists = current.includes(habitId);
  const updated = exists
    ? current.filter((id) => id !== habitId)
    : [...current, habitId];
  const nextLogs = { ...habitLogs };
  if (updated.length > 0) {
    nextLogs[dateKey] = updated;
  } else {
    delete nextLogs[dateKey];
  }
  return { ok: true, habitLogs: nextLogs };
}

export function getDayCompletionStats(
  habits: Habit[],
  habitLogs: Record<string, string[]>,
  dateKey: string
): { completed: number; total: number; ratio: number } {
  if (habits.length === 0) return { completed: 0, total: 0, ratio: 0 };
  const activeIds = new Set(habits.map((h) => h.id));
  const doneIds = (habitLogs[dateKey] ?? []).filter((id) => activeIds.has(id));
  const uniqueDone = new Set(doneIds).size;
  return {
    completed: uniqueDone,
    total: habits.length,
    ratio: uniqueDone / habits.length,
  };
}

export function calculateHabitStreak(
  habitId: string,
  habitLogs: Record<string, string[]>,
  today: string
): number {
  const isDone = (day: string) => (habitLogs[day] ?? []).includes(habitId);
  let cursor = isDone(today) ? today : shiftDateKey(today, -1);
  if (!isDone(cursor)) return 0;

  let streak = 0;
  while (isDone(cursor) && streak < 3650) {
    streak += 1;
    cursor = shiftDateKey(cursor, -1);
  }
  return streak;
}

export function getRolling7DayProgress(
  habits: Habit[],
  habitLogs: Record<string, string[]>,
  today: string
): { completed: number; possible: number; percent: number } {
  if (habits.length === 0) return { completed: 0, possible: 0, percent: 0 };
  const activeIds = new Set(habits.map((h) => h.id));
  let completed = 0;
  for (let offset = 0; offset < 7; offset++) {
    const day = shiftDateKey(today, -offset);
    const done = new Set((habitLogs[day] ?? []).filter((id) => activeIds.has(id)));
    completed += done.size;
  }
  const possible = habits.length * 7;
  return {
    completed,
    possible,
    percent: Math.round((completed / possible) * 100),
  };
}
