import { INTEREST_LABELS } from "@/data/catalog";
import { calculateAge, getAgeGroup } from "./profile";
import type {
  AdaptationWeights,
  FeedbackEntry,
  FeedbackVote,
  InterestId,
  RawNewsArticle,
  ScoredArticle,
  ScoreFactor,
  UserProfile,
} from "./types";

export const WEIGHT_LIMIT = 2.5;
export const ADAPTATION_SCORE_LIMIT = 3.0;
export const MAX_FEEDBACK_ENTRIES = 200;

export const ADAPTATION_DELTAS = {
  up: { category: 0.6, source: 0.4, direct: 0.5 },
  down: { category: -0.7, source: -0.5, direct: -2.5 },
} as const;

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function computeAdaptationWeights(
  feedback: Record<string, FeedbackEntry>
): AdaptationWeights {
  const categories: Partial<Record<InterestId, number>> = {};
  const sources: Record<string, number> = {};

  for (const entry of Object.values(feedback)) {
    const delta = ADAPTATION_DELTAS[entry.vote];
    categories[entry.category] = round2(
      clamp((categories[entry.category] ?? 0) + delta.category, -WEIGHT_LIMIT, WEIGHT_LIMIT)
    );
    sources[entry.sourceId] = round2(
      clamp((sources[entry.sourceId] ?? 0) + delta.source, -WEIGHT_LIMIT, WEIGHT_LIMIT)
    );
  }

  return { categories, sources };
}

export function applyArticleFeedback(
  feedback: Record<string, FeedbackEntry>,
  article: RawNewsArticle,
  vote: FeedbackVote,
  nowIso: string
): Record<string, FeedbackEntry> {
  const next = { ...feedback };
  const existing = next[article.id];
  if (existing && existing.vote === vote) {
    delete next[article.id];
    return next;
  }

  next[article.id] = {
    articleId: article.id,
    articleTitle: article.title,
    vote,
    category: article.category,
    sourceId: article.sourceId,
    sourceName: article.sourceName,
    timestamp: nowIso,
  };

  const keys = Object.keys(next);
  if (keys.length > MAX_FEEDBACK_ENTRIES) {
    const sorted = Object.values(next).sort((a, b) =>
      b.timestamp.localeCompare(a.timestamp)
    );
    const trimmed: Record<string, FeedbackEntry> = {};
    for (const item of sorted.slice(0, MAX_FEEDBACK_ENTRIES)) {
      trimmed[item.articleId] = item;
    }
    return trimmed;
  }
  return next;
}

function compareByScore(
  a: { score: number; publishedAt: string; id: string },
  b: { score: number; publishedAt: string; id: string }
): number {
  if (b.score !== a.score) return b.score - a.score;
  const timeDiff = Date.parse(b.publishedAt) - Date.parse(a.publishedAt);
  if (!Number.isNaN(timeDiff) && timeDiff !== 0) return timeDiff;
  return a.id.localeCompare(b.id);
}

export function scoreAndRankNews(params: {
  articles: RawNewsArticle[];
  profile: UserProfile;
  feedback: Record<string, FeedbackEntry>;
  today: string;
  referenceNowMs: number;
  ignoreAdaptation?: boolean;
}): ScoredArticle[] {
  const { articles, profile, feedback, today, referenceNowMs, ignoreAdaptation = false } = params;
  const weights = computeAdaptationWeights(feedback);
  const age = profile.birthDate ? calculateAge(profile.birthDate, today) : null;
  const ageGroup = age !== null && age >= 5 && age <= 120 ? getAgeGroup(age) : null;
  const interestSet = new Set(profile.interests);

  const rawScored = articles.map((article) => {
    const factors: ScoreFactor[] = [];

    const interestScore = interestSet.has(article.category) ? 3.0 : 0;
    if (interestScore > 0) {
      factors.push({
        key: "interest",
        label: `Интерес: ${INTEREST_LABELS[article.category]}`,
        detail: "Совпадает с выбранной темой в вашем профиле",
        delta: interestScore,
      });
    }

    const profileScore =
      ageGroup && ageGroup.boostCategories.includes(article.category) ? 0.4 : 0;
    if (profileScore > 0 && ageGroup) {
      factors.push({
        key: "profile",
        label: `Профиль (${ageGroup.label})`,
        detail: `Мягкий контекстный приоритет для возрастной группы ${ageGroup.label}`,
        delta: profileScore,
      });
    }

    const pubMs = Date.parse(article.publishedAt);
    const ageHours = Number.isNaN(pubMs)
      ? 72
      : Math.max(0, (referenceNowMs - pubMs) / 3_600_000);
    const freshnessScore = round2(1.5 * Math.max(0, 1 - ageHours / 72));
    if (freshnessScore > 0) {
      factors.push({
        key: "freshness",
        label: "Свежесть",
        detail:
          ageHours < 1
            ? "Опубликовано меньше часа назад"
            : `Опубликовано ~${Math.round(ageHours)} ч назад`,
        delta: freshnessScore,
      });
    }

    const baseScore = round2(interestScore + profileScore + freshnessScore);

    const catW = weights.categories[article.category] ?? 0;
    const srcW = weights.sources[article.sourceId] ?? 0;
    const adaptationScore = round2(
      clamp(catW + srcW, -ADAPTATION_SCORE_LIMIT, ADAPTATION_SCORE_LIMIT)
    );
    if (!ignoreAdaptation && adaptationScore !== 0) {
      const parts: string[] = [];
      if (catW !== 0) parts.push(`тема ${catW > 0 ? "+" : ""}${catW}`);
      if (srcW !== 0) parts.push(`источник ${article.sourceName} ${srcW > 0 ? "+" : ""}${srcW}`);
      factors.push({
        key: "adaptation",
        label: adaptationScore > 0 ? "Адаптация повысила" : "Адаптация понизила",
        detail: `Накопленный вес по вашим оценкам (${parts.join(", ")})`,
        delta: adaptationScore,
      });
    }

    const entry = feedback[article.id];
    const directVoteScore =
      !ignoreAdaptation && entry ? ADAPTATION_DELTAS[entry.vote].direct : 0;
    if (directVoteScore !== 0 && entry) {
      factors.push({
        key: "directVote",
        label: entry.vote === "up" ? "Вы отметили «Интересно»" : "Вы отметили «Не интересно»",
        detail:
          entry.vote === "up"
            ? "Прямое повышение этой публикации"
            : "Прямое понижение этой публикации в ленте",
        delta: directVoteScore,
      });
    }

    const totalScore = ignoreAdaptation
      ? baseScore
      : round2(baseScore + adaptationScore + directVoteScore);

    const sortedFactors = [...factors].sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));
    const top = sortedFactors[0];
    const primaryReason = top
      ? top.label
      : "Общая хронология (укажите интересы в профиле)";

    return {
      article,
      baseScore,
      totalScore,
      factors,
      primaryReason,
    };
  });

  const baseOrder = [...rawScored].sort((a, b) =>
    compareByScore(
      { score: a.baseScore, publishedAt: a.article.publishedAt, id: a.article.id },
      { score: b.baseScore, publishedAt: b.article.publishedAt, id: b.article.id }
    )
  );
  const baseRankMap = new Map<string, number>();
  baseOrder.forEach((item, idx) => baseRankMap.set(item.article.id, idx + 1));

  const finalOrder = [...rawScored].sort((a, b) =>
    compareByScore(
      { score: a.totalScore, publishedAt: a.article.publishedAt, id: a.article.id },
      { score: b.totalScore, publishedAt: b.article.publishedAt, id: b.article.id }
    )
  );

  return finalOrder.map((item, idx) => {
    const rank = idx + 1;
    const baseRank = baseRankMap.get(item.article.id) ?? rank;
    return {
      ...item.article,
      totalScore: item.totalScore,
      baseScore: item.baseScore,
      rank,
      baseRank,
      adaptationRankDelta: baseRank - rank,
      factors: item.factors,
      primaryReason: item.primaryReason,
    };
  });
}
