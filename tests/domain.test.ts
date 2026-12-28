import { describe, expect, it } from "vitest";
import { parseDateKey, shiftDateKey } from "@/domain/date";
import {
  appendDiceRoll,
  createTarotDraw,
  getDailyAffirmation,
  getDailyHoroscope,
} from "@/domain/entertainment";
import {
  calculateHabitStreak,
  getDayCompletionStats,
  getRolling7DayProgress,
  removeHabitAndCleanLogs,
  toggleHabitForDate,
  validateHabitTitle,
} from "@/domain/habits";
import {
  ADAPTATION_SCORE_LIMIT,
  applyArticleFeedback,
  computeAdaptationWeights,
  scoreAndRankNews,
  WEIGHT_LIMIT,
} from "@/domain/news";
import {
  calculateAge,
  getAgeGroup,
  getZodiacSign,
  validateBirthDate,
} from "@/domain/profile";
import type { Habit, RawNewsArticle, UserProfile } from "@/domain/types";

describe("date utilities", () => {
  it("rejects impossible calendar dates and handles leap years", () => {
    expect(parseDateKey("2024-02-29")).toEqual({ year: 2024, month: 2, day: 29 });
    expect(parseDateKey("2025-02-29")).toBeNull();
    expect(parseDateKey("2024-04-31")).toBeNull();
    expect(shiftDateKey("2026-01-01", -1)).toBe("2025-12-31");
  });
});

describe("profile: age, validation & zodiac", () => {
  it("calculates exact age including Feb 29 leap birthday", () => {
    expect(calculateAge("1996-02-29", "2026-02-28")).toBe(29);
    expect(calculateAge("1996-02-29", "2026-03-01")).toBe(30);
    expect(calculateAge("1990-12-29", "2026-12-28")).toBe(35);
    expect(calculateAge("1990-12-28", "2026-12-28")).toBe(36);
  });

  it("validates birthDate bounds and future dates", () => {
    expect(validateBirthDate("2027-01-01", "2026-12-28").valid).toBe(false);
    expect(validateBirthDate("2024-01-01", "2026-12-28").valid).toBe(false);
    expect(validateBirthDate("1890-01-01", "2026-12-28").valid).toBe(false);
    expect(validateBirthDate("1995-05-15", "2026-12-28")).toEqual({ valid: true, age: 31 });
  });

  it("resolves zodiac boundary dates and non-overlapping age groups", () => {
    expect(getZodiacSign("1995-12-22")?.id).toBe("capricorn");
    expect(getZodiacSign("1995-01-19")?.id).toBe("capricorn");
    expect(getZodiacSign("1995-01-20")?.id).toBe("aquarius");
    expect(getZodiacSign("1995-03-21")?.id).toBe("aries");
    expect(getAgeGroup(24).id).toBe("under25");
    expect(getAgeGroup(25).id).toBe("25to40");
    expect(getAgeGroup(40).id).toBe("25to40");
    expect(getAgeGroup(59).id).toBe("41to59");
    expect(getAgeGroup(60).id).toBe("60plus");
  });
});

describe("habits: logs, cleanup, future guard & streak", () => {
  const habits: Habit[] = [
    { id: "h1", title: "Вода", createdAt: "2026-12-01T00:00:00Z" },
    { id: "h2", title: "Чтение", createdAt: "2026-12-01T00:00:00Z" },
  ];

  it("blocks duplicate titles and future date toggles", () => {
    expect(validateHabitTitle(" вода ", habits).valid).toBe(false);
    expect(toggleHabitForDate({}, "2026-12-29", "2026-12-28", "h1").ok).toBe(false);
    const ok = toggleHabitForDate({}, "2026-12-28", "2026-12-28", "h1");
    expect(ok.ok).toBe(true);
  });

  it("cleans habitLogs when deleting a habit and computes streak from yesterday if today unchecked", () => {
    const logs = {
      "2026-12-27": ["h1", "h2"],
      "2026-12-26": ["h1"],
    };
    expect(calculateHabitStreak("h1", logs, "2026-12-28")).toBe(2);

    const cleaned = removeHabitAndCleanLogs(habits, logs, "h1");
    expect(cleaned.habits.map((h) => h.id)).toEqual(["h2"]);
    expect(cleaned.habitLogs["2026-12-27"]).toEqual(["h2"]);
    expect(cleaned.habitLogs["2026-12-26"]).toBeUndefined();
    expect(getDayCompletionStats(cleaned.habits, cleaned.habitLogs, "2026-12-27").ratio).toBe(1);
    expect(getRolling7DayProgress([], logs, "2026-12-28").percent).toBe(0);
  });
});

describe("entertainment: deterministic horoscope, tarot & dice", () => {
  it("returns deterministic daily horoscope & affirmation for same zodiac and date", () => {
    expect(getDailyHoroscope("2026-12-28", "capricorn")).toEqual(
      getDailyHoroscope("2026-12-28", "capricorn")
    );
    expect(getDailyAffirmation("2026-12-28", null)).toBe(
      getDailyAffirmation("2026-12-28", null)
    );
  });

  it("guarantees a different tarot card on re-draw and caps dice history at 5", () => {
    const first = createTarotDraw(undefined, "2026-12-28T10:00:00Z", () => 0.0);
    const second = createTarotDraw(first, "2026-12-28T10:01:00Z", () => 0.0);
    expect(first.drawCount).toBe(1);
    expect(second.drawCount).toBe(2);
    expect(second.cardId).not.toBe(first.cardId);

    let rolls: ReturnType<typeof appendDiceRoll>["diceRolls"] = [];
    for (let i = 0; i < 7; i++) {
      rolls = appendDiceRoll(rolls, `2026-12-28T10:0${i}:00Z`, () => i / 7).diceRolls;
    }
    expect(rolls).toHaveLength(5);
  });
});

describe("news scoring & adaptation", () => {
  const nowMs = Date.parse("2026-12-28T15:00:00.000Z");
  const articles: RawNewsArticle[] = [
    {
      id: "a-tech",
      title: "Tech news",
      summary: "",
      url: "https://habr.com/1",
      publishedAt: "2026-12-28T14:00:00.000Z",
      sourceId: "habr",
      sourceName: "Хабр",
      category: "tech",
    },
    {
      id: "a-sport",
      title: "Sport news",
      summary: "",
      url: "https://sports.ru/1",
      publishedAt: "2026-12-28T14:30:00.000Z",
      sourceId: "sports",
      sourceName: "Sports.ru",
      category: "sport",
    },
  ];

  const profile: UserProfile = {
    name: "Test",
    birthDate: "1995-05-10",
    interests: ["tech"],
  };

  it("ranks selected interests higher and drops disliked article cleanly", () => {
    const base = scoreAndRankNews({
      articles,
      profile,
      feedback: {},
      today: "2026-12-28",
      referenceNowMs: nowMs,
    });
    expect(base[0].id).toBe("a-tech");

    const fbDown = applyArticleFeedback({}, articles[0], "down", "2026-12-28T15:01:00Z");
    const adapted = scoreAndRankNews({
      articles,
      profile,
      feedback: fbDown,
      today: "2026-12-28",
      referenceNowMs: nowMs,
    });
    expect(adapted[0].id).toBe("a-sport");
    expect(adapted[1].id).toBe("a-tech");
    expect(adapted[1].adaptationRankDelta).toBe(-1);

    const toggledOff = applyArticleFeedback(fbDown, articles[0], "down", "2026-12-28T15:02:00Z");
    expect(Object.keys(toggledOff)).toHaveLength(0);
  });

  it("clamps weights within limits under repeated votes", () => {
    let fb = {};
    for (let i = 0; i < 10; i++) {
      fb = applyArticleFeedback(
        fb,
        { ...articles[0], id: `tech-${i}` },
        "up",
        `2026-12-28T15:0${i}:00Z`
      );
    }
    const w = computeAdaptationWeights(fb);
    expect(w.categories.tech).toBe(WEIGHT_LIMIT);
    expect(w.sources.habr).toBe(WEIGHT_LIMIT);

    const ranked = scoreAndRankNews({
      articles,
      profile,
      feedback: fb,
      today: "2026-12-28",
      referenceNowMs: nowMs,
    });
    const adaptFactor = ranked[0].factors.find((f) => f.key === "adaptation");
    expect(adaptFactor?.delta).toBe(ADAPTATION_SCORE_LIMIT);
  });
});
