"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { INTERESTS } from "@/data/catalog";
import { isValidDateKey, toLocalDateKey } from "@/domain/date";
import { appendDiceRoll, createTarotDraw } from "@/domain/entertainment";
import {
  removeHabitAndCleanLogs,
  toggleHabitForDate,
  validateHabitTitle,
} from "@/domain/habits";
import { applyArticleFeedback, computeAdaptationWeights } from "@/domain/news";
import type {
  FeedbackVote,
  InterestId,
  PortalState,
  RawNewsArticle,
  UserProfile,
} from "@/domain/types";

export const STORAGE_KEY = "personal_portal_state_v1";

const VALID_INTERESTS = new Set<string>(INTERESTS.map((i) => i.id));

export function createDefaultState(today: string): PortalState {
  return {
    version: 1,
    selectedDate: today,
    profile: {
      name: "",
      birthDate: "",
      interests: [],
    },
    habits: [],
    habitLogs: {},
    entertainmentLogs: {},
    feedback: {},
  };
}

function sanitizeLoadedState(raw: unknown, today: string): PortalState {
  const fallback = createDefaultState(today);
  if (!raw || typeof raw !== "object") return fallback;
  const obj = raw as Record<string, unknown>;

  const selectedDate =
    typeof obj.selectedDate === "string" && isValidDateKey(obj.selectedDate)
      ? obj.selectedDate
      : today;

  const rawProfile = (obj.profile && typeof obj.profile === "object"
    ? obj.profile
    : {}) as Record<string, unknown>;
  const interests = Array.isArray(rawProfile.interests)
    ? rawProfile.interests.filter(
        (id): id is InterestId => typeof id === "string" && VALID_INTERESTS.has(id)
      )
    : [];
  const profile: UserProfile = {
    name: typeof rawProfile.name === "string" ? rawProfile.name.slice(0, 60) : "",
    birthDate:
      typeof rawProfile.birthDate === "string" &&
      (rawProfile.birthDate === "" || isValidDateKey(rawProfile.birthDate))
        ? rawProfile.birthDate
        : "",
    interests: [...new Set(interests)],
  };

  const habits = Array.isArray(obj.habits)
    ? obj.habits.filter(
        (h): h is PortalState["habits"][number] =>
          Boolean(h && typeof h === "object" && typeof (h as Record<string, unknown>).id === "string" && typeof (h as Record<string, unknown>).title === "string")
      )
    : [];

  const habitLogs: Record<string, string[]> = {};
  if (obj.habitLogs && typeof obj.habitLogs === "object") {
    for (const [k, v] of Object.entries(obj.habitLogs as Record<string, unknown>)) {
      if (isValidDateKey(k) && Array.isArray(v)) {
        habitLogs[k] = v.filter((id): id is string => typeof id === "string");
      }
    }
  }

  const entertainmentLogs =
    obj.entertainmentLogs && typeof obj.entertainmentLogs === "object"
      ? (obj.entertainmentLogs as PortalState["entertainmentLogs"])
      : {};

  const feedback =
    obj.feedback && typeof obj.feedback === "object"
      ? (obj.feedback as PortalState["feedback"])
      : {};

  return {
    version: 1,
    selectedDate,
    profile,
    habits,
    habitLogs,
    entertainmentLogs,
    feedback,
  };
}

export function usePortalStore() {
  const [isHydrated, setIsHydrated] = useState(false);
  const [today, setToday] = useState("");
  const [state, setState] = useState<PortalState>(() => createDefaultState(""));
  const [storageWarning, setStorageWarning] = useState<string | null>(null);

  useEffect(() => {
    const localToday = toLocalDateKey(new Date());
    setToday(localToday);
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed: unknown = JSON.parse(saved);
        setState(sanitizeLoadedState(parsed, localToday));
      } else {
        setState(createDefaultState(localToday));
      }
    } catch {
      setState(createDefaultState(localToday));
      setStorageWarning("Хранилище браузера недоступно — изменения сохраняются только до перезагрузки.");
    }
    setIsHydrated(true);
  }, []);

  useEffect(() => {
    if (!isHydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      setStorageWarning("Не удалось записать данные в localStorage (возможно, режим инкогнито или заполнена квота).");
    }
  }, [isHydrated, state]);

  const adaptationWeights = useMemo(
    () => computeAdaptationWeights(state.feedback),
    [state.feedback]
  );

  const setSelectedDate = useCallback((dateKey: string) => {
    if (!isValidDateKey(dateKey)) return;
    setState((prev) => ({ ...prev, selectedDate: dateKey }));
  }, []);

  const updateProfile = useCallback((patch: Partial<UserProfile>) => {
    setState((prev) => ({
      ...prev,
      profile: { ...prev.profile, ...patch },
    }));
  }, []);

  const toggleInterest = useCallback((id: InterestId) => {
    setState((prev) => {
      const has = prev.profile.interests.includes(id);
      const interests = has
        ? prev.profile.interests.filter((item) => item !== id)
        : [...prev.profile.interests, id];
      return { ...prev, profile: { ...prev.profile, interests } };
    });
  }, []);

  const addHabit = useCallback((rawTitle: string): { ok: true } | { ok: false; error: string } => {
    let result: { ok: true } | { ok: false; error: string } = { ok: true };
    setState((prev) => {
      const check = validateHabitTitle(rawTitle, prev.habits);
      if (!check.valid) {
        result = { ok: false, error: check.error };
        return prev;
      }
      const id =
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : `h-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      return {
        ...prev,
        habits: [
          ...prev.habits,
          { id, title: check.title, createdAt: new Date().toISOString() },
        ],
      };
    });
    return result;
  }, []);

  const deleteHabit = useCallback((habitId: string) => {
    setState((prev) => {
      const cleaned = removeHabitAndCleanLogs(prev.habits, prev.habitLogs, habitId);
      return { ...prev, ...cleaned };
    });
  }, []);

  const toggleHabit = useCallback(
    (habitId: string): { ok: true } | { ok: false; error: string } => {
      let result: { ok: true } | { ok: false; error: string } = { ok: true };
      setState((prev) => {
        const res = toggleHabitForDate(prev.habitLogs, prev.selectedDate, today, habitId);
        if (!res.ok) {
          result = res;
          return prev;
        }
        return { ...prev, habitLogs: res.habitLogs };
      });
      return result;
    },
    [today]
  );

  const drawTarot = useCallback(() => {
    const nowIso = new Date().toISOString();
    setState((prev) => {
      const dayLog = prev.entertainmentLogs[prev.selectedDate] ?? { diceRolls: [] };
      const tarot = createTarotDraw(dayLog.tarot, nowIso);
      return {
        ...prev,
        entertainmentLogs: {
          ...prev.entertainmentLogs,
          [prev.selectedDate]: { ...dayLog, tarot },
        },
      };
    });
  }, []);

  const rollDice = useCallback(() => {
    const nowIso = new Date().toISOString();
    setState((prev) => {
      const dayLog = prev.entertainmentLogs[prev.selectedDate] ?? { diceRolls: [] };
      const { diceRolls } = appendDiceRoll(dayLog.diceRolls, nowIso);
      return {
        ...prev,
        entertainmentLogs: {
          ...prev.entertainmentLogs,
          [prev.selectedDate]: { ...dayLog, diceRolls },
        },
      };
    });
  }, []);

  const voteArticle = useCallback((article: RawNewsArticle, vote: FeedbackVote) => {
    const nowIso = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      feedback: applyArticleFeedback(prev.feedback, article, vote, nowIso),
    }));
  }, []);

  const resetAdaptation = useCallback(() => {
    setState((prev) => ({ ...prev, feedback: {} }));
  }, []);

  return {
    isHydrated,
    today,
    state,
    storageWarning,
    adaptationWeights,
    setSelectedDate,
    updateProfile,
    toggleInterest,
    addHabit,
    deleteHabit,
    toggleHabit,
    drawTarot,
    rollDice,
    voteArticle,
    resetAdaptation,
  };
}
