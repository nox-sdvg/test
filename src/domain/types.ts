export type InterestId =
  | "tech"
  | "science"
  | "world"
  | "business"
  | "culture"
  | "sport";

export interface UserProfile {
  name: string;
  birthDate: string;
  interests: InterestId[];
}

export type ZodiacId =
  | "capricorn"
  | "aquarius"
  | "pisces"
  | "aries"
  | "taurus"
  | "gemini"
  | "cancer"
  | "leo"
  | "virgo"
  | "libra"
  | "scorpio"
  | "sagittarius";

export interface ZodiacSign {
  id: ZodiacId;
  name: string;
  symbol: string;
  element: "Огонь" | "Земля" | "Воздух" | "Вода";
  dateRange: string;
}

export type AgeGroupId = "under25" | "25to40" | "41to59" | "60plus";

export interface AgeGroupInfo {
  id: AgeGroupId;
  label: string;
  boostCategories: InterestId[];
}

export interface Habit {
  id: string;
  title: string;
  createdAt: string;
}

export interface TarotDraw {
  cardId: string;
  isReversed: boolean;
  drawCount: number;
  drawnAt: string;
}

export interface DiceRoll {
  value: 1 | 2 | 3 | 4 | 5 | 6;
  rolledAt: string;
}

export interface DayEntertainment {
  tarot?: TarotDraw;
  diceRolls: DiceRoll[];
}

export type FeedbackVote = "up" | "down";

export interface FeedbackEntry {
  articleId: string;
  articleTitle: string;
  vote: FeedbackVote;
  category: InterestId;
  sourceId: string;
  sourceName: string;
  timestamp: string;
}

export interface PortalState {
  version: 1;
  selectedDate: string;
  profile: UserProfile;
  habits: Habit[];
  habitLogs: Record<string, string[]>;
  entertainmentLogs: Record<string, DayEntertainment>;
  feedback: Record<string, FeedbackEntry>;
}

export interface RawNewsArticle {
  id: string;
  title: string;
  summary: string;
  url: string;
  publishedAt: string;
  sourceId: string;
  sourceName: string;
  category: InterestId;
}

export interface SourceStatus {
  sourceId: string;
  sourceName: string;
  category: InterestId;
  ok: boolean;
  count: number;
  error?: string;
}

export type NewsFeedMode = "live" | "cache" | "snapshot";

export interface NewsApiResponse {
  mode: NewsFeedMode;
  fetchedAt: string;
  articles: RawNewsArticle[];
  sourcesStatus: SourceStatus[];
}

export interface AdaptationWeights {
  categories: Partial<Record<InterestId, number>>;
  sources: Record<string, number>;
}

export interface ScoreFactor {
  key: "interest" | "profile" | "freshness" | "adaptation" | "directVote";
  label: string;
  detail: string;
  delta: number;
}

export interface ScoredArticle extends RawNewsArticle {
  totalScore: number;
  baseScore: number;
  rank: number;
  baseRank: number;
  adaptationRankDelta: number;
  factors: ScoreFactor[];
  primaryReason: string;
}
