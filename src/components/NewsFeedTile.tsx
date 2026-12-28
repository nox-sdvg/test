"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Archive,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Info,
  Newspaper,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
  ThumbsDown,
  ThumbsUp,
} from "lucide-react";
import { INTEREST_LABELS, RSS_SOURCES } from "@/data/catalog";
import { scoreAndRankNews } from "@/domain/news";
import type {
  AdaptationWeights,
  FeedbackEntry,
  FeedbackVote,
  InterestId,
  NewsApiResponse,
  RawNewsArticle,
  UserProfile,
} from "@/domain/types";

interface NewsFeedTileProps {
  profile: UserProfile;
  today: string;
  feedback: Record<string, FeedbackEntry>;
  adaptationWeights: AdaptationWeights;
  newsData: NewsApiResponse | null;
  loading: boolean;
  error: string | null;
  onRefresh: () => void;
  onLoadSnapshot: () => void;
  onVote: (article: RawNewsArticle, vote: FeedbackVote) => void;
  onResetAdaptation: () => void;
}

const SOURCE_NAME_MAP = Object.fromEntries(RSS_SOURCES.map((s) => [s.id, s.name]));

function formatRelativeTime(iso: string, nowMs: number): string {
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return "";
  const diffMin = Math.max(0, Math.round((nowMs - ms) / 60_000));
  if (diffMin < 1) return "только что";
  if (diffMin < 60) return `${diffMin} мин назад`;
  const diffH = Math.round(diffMin / 60);
  if (diffH < 24) return `${diffH} ч назад`;
  return new Date(ms).toLocaleDateString("ru-RU", { day: "numeric", month: "short" });
}

export function NewsFeedTile({
  profile,
  today,
  feedback,
  adaptationWeights,
  newsData,
  loading,
  error,
  onRefresh,
  onLoadSnapshot,
  onVote,
  onResetAdaptation,
}: NewsFeedTileProps) {
  const [showAdaptation, setShowAdaptation] = useState(false);
  const [ignoreAdaptation, setIgnoreAdaptation] = useState(false);
  const [expandedWhyId, setExpandedWhyId] = useState<string | null>(null);
  const [visibleCount, setVisibleCount] = useState(15);
  const [transientShifts, setTransientShifts] = useState<Record<string, number>>({});
  const prevRankMapRef = useRef<Map<string, number> | null>(null);

  const referenceNowMs = useMemo(() => {
    if (!newsData) return 0;
    const parsed = Date.parse(newsData.fetchedAt);
    return Number.isNaN(parsed) ? 0 : parsed;
  }, [newsData]);

  const scoredArticles = useMemo(() => {
    if (!newsData) return [];
    return scoreAndRankNews({
      articles: newsData.articles,
      profile,
      feedback,
      today,
      referenceNowMs,
      ignoreAdaptation,
    });
  }, [newsData, profile, feedback, today, referenceNowMs, ignoreAdaptation]);

  useEffect(() => {
    if (scoredArticles.length === 0) return;
    const nextMap = new Map<string, number>();
    scoredArticles.forEach((a) => nextMap.set(a.id, a.rank));

    if (prevRankMapRef.current) {
      const shifts: Record<string, number> = {};
      for (const a of scoredArticles) {
        const prevRank = prevRankMapRef.current.get(a.id);
        if (prevRank !== undefined && prevRank !== a.rank) {
          shifts[a.id] = prevRank - a.rank;
        }
      }
      if (Object.keys(shifts).length > 0) {
        setTransientShifts(shifts);
        const timer = window.setTimeout(() => setTransientShifts({}), 6000);
        prevRankMapRef.current = nextMap;
        return () => window.clearTimeout(timer);
      }
    }
    prevRankMapRef.current = nextMap;
  }, [scoredArticles]);

  const feedbackList = useMemo(
    () =>
      Object.values(feedback).sort((a, b) => b.timestamp.localeCompare(a.timestamp)),
    [feedback]
  );

  const failedSources = newsData?.sourcesStatus.filter((s) => !s.ok) ?? [];
  const okSourcesCount = newsData?.sourcesStatus.filter((s) => s.ok).length ?? 0;
  const totalSourcesCount = newsData?.sourcesStatus.length ?? 0;

  const activeCategoryWeights = Object.entries(adaptationWeights.categories).filter(
    ([, v]) => v !== 0
  ) as Array<[InterestId, number]>;
  const activeSourceWeights = Object.entries(adaptationWeights.sources).filter(
    ([, v]) => v !== 0
  );

  return (
    <section className="rounded-2xl border border-[#E6E1D6] bg-white p-5 shadow-xs">

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-orange-50 text-[#C2410C]">
            <Newspaper className="h-4.5 w-4.5" />
          </div>
          <div>
            <h2 className="font-editorial text-xl font-bold text-[#18181B]">
              Персональная лента новостей
            </h2>
            <p className="text-xs text-[#64605A]">
              Реальные RSS-источники · ранжирование по профилю, интересам и вашим оценкам
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowAdaptation((v) => !v)}
            aria-expanded={showAdaptation}
            className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition ${
              showAdaptation || feedbackList.length > 0
                ? "border-[#C2410C]/40 bg-orange-50 text-[#C2410C]"
                : "border-[#E6E1D6] bg-[#F7F5F0] text-[#18181B] hover:bg-white"
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>Адаптация ({feedbackList.length})</span>
          </button>

          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#E6E1D6] bg-white px-3 text-xs font-semibold text-[#18181B] transition hover:bg-[#F7F5F0] disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>Обновить</span>
          </button>
        </div>
      </div>

      {newsData && (
        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
          {newsData.mode === "live" && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 font-medium text-emerald-800">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
              Живая загрузка · {okSourcesCount}/{totalSourcesCount} источников
            </span>
          )}
          {newsData.mode === "cache" && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-50 px-2.5 py-1 font-medium text-sky-800">
              <span className="h-1.5 w-1.5 rounded-full bg-sky-600" />
              Кэш сервера ({new Date(newsData.fetchedAt).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" })}) · {okSourcesCount}/{totalSourcesCount} источников
            </span>
          )}
          {newsData.mode === "snapshot" && (
            <div className="flex w-full flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-amber-950">
              <div className="flex items-center gap-2">
                <Archive className="h-4 w-4 shrink-0 text-amber-700" />
                <span>
                  <strong>Офлайн-снимок от {new Date(newsData.fetchedAt).toLocaleDateString("ru-RU")}</strong> — это сохранённый пример статей для проверки ранжирования, а не живая выдача.
                </span>
              </div>
              <button
                type="button"
                onClick={onRefresh}
                className="rounded-lg bg-amber-800 px-2.5 py-1 text-xs font-semibold text-white hover:bg-amber-900"
              >
                Повторить живой запрос
              </button>
            </div>
          )}

          {newsData.mode !== "snapshot" && failedSources.length > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-amber-800">
              <AlertTriangle className="h-3 w-3" />
              Недоступны: {failedSources.map((s) => `${s.sourceName} (${s.error})`).join(", ")}
            </span>
          )}
        </div>
      )}

      {showAdaptation && (
        <div className="mt-4 rounded-xl border border-[#E6E1D6] bg-[#F7F5F0]/80 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-[#18181B]">Как работает адаптация ленты</h3>
              <p className="text-xs text-[#64605A]">
                👍 «Интересно»: тема +0.6, источник +0.4 · 👎 «Не интересно»: тема −0.7, источник −0.5, статья −2.5. Веса ограничены ±2.5 (вклад ±3.0). Хранится в localStorage.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#E6E1D6] bg-white px-2.5 py-1.5 text-xs font-medium text-[#18181B]">
                <input
                  type="checkbox"
                  checked={ignoreAdaptation}
                  onChange={(e) => setIgnoreAdaptation(e.target.checked)}
                  className="accent-[#C2410C]"
                />
                <span>Показать без адаптации</span>
              </label>

              <button
                type="button"
                disabled={feedbackList.length === 0}
                onClick={() => {
                  setIgnoreAdaptation(false);
                  onResetAdaptation();
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-red-700 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Сбросить адаптацию</span>
              </button>
            </div>
          </div>

          {feedbackList.length === 0 ? (
            <p className="mt-3 rounded-lg border border-dashed border-[#d5cec0] bg-white/70 px-3 py-2 text-xs text-[#64605A]">
              Все веса адаптации равны 0. Отметьте любую новость кнопками «Интересно» или «Не интересно», чтобы увидеть перерасчёт весов и изменение порядка.
            </p>
          ) : (
            <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
              <div className="rounded-lg border border-[#E6E1D6] bg-white p-3">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#64605A]">
                  Текущие веса (темы и источники)
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {activeCategoryWeights.map(([cat, w]) => (
                    <span
                      key={cat}
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        w > 0 ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700"
                      }`}
                    >
                      {INTEREST_LABELS[cat]}: {w > 0 ? `+${w}` : w}
                    </span>
                  ))}
                  {activeSourceWeights.map(([srcId, w]) => (
                    <span
                      key={srcId}
                      className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                        w > 0
                          ? "border-emerald-200 bg-white text-emerald-800"
                          : "border-red-200 bg-white text-red-700"
                      }`}
                    >
                      {SOURCE_NAME_MAP[srcId] ?? srcId}: {w > 0 ? `+${w}` : w}
                    </span>
                  ))}
                </div>
              </div>

              <div className="rounded-lg border border-[#E6E1D6] bg-white p-3">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#64605A]">
                  Последние оценки ({feedbackList.length})
                </div>
                <ul className="mt-1.5 max-h-28 space-y-1 overflow-y-auto text-xs">
                  {feedbackList.slice(0, 6).map((f) => (
                    <li key={f.articleId} className="flex items-center gap-1.5 text-[#18181B]">
                      <span>{f.vote === "up" ? "👍" : "👎"}</span>
                      <span className="truncate flex-1">{f.articleTitle}</span>
                      <span className="shrink-0 text-[11px] text-[#64605A]">{f.sourceName}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </div>
      )}

      {profile.interests.length === 0 && !loading && !error && (
        <div className="mt-4 flex items-center gap-2 rounded-xl border border-orange-200/80 bg-orange-50/60 px-3.5 py-2.5 text-xs text-orange-950">
          <Info className="h-4 w-4 shrink-0 text-[#C2410C]" />
          <span>
            Интересы пока не выбраны — сейчас новости показаны по свежести. Выберите темы в плитке «Профиль и интересы», чтобы увидеть персональный подбор.
          </span>
        </div>
      )}

      {loading && !newsData && (
        <div className="mt-4 space-y-3" aria-busy="true">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="animate-pulse rounded-xl border border-[#E6E1D6] bg-[#F7F5F0]/60 p-4"
            >
              <div className="h-3 w-36 rounded bg-[#E6E1D6]" />
              <div className="mt-2.5 h-5 w-4/5 rounded bg-[#E6E1D6]" />
              <div className="mt-2 h-3.5 w-full rounded bg-[#E6E1D6]/70" />
            </div>
          ))}
        </div>
      )}

      {error && !newsData && (
        <div
          role="alert"
          className="mt-4 rounded-xl border border-red-200 bg-red-50/60 p-5 text-center"
        >
          <AlertTriangle className="mx-auto h-7 w-7 text-red-600" />
          <h3 className="mt-2 font-editorial text-base font-bold text-red-950">
            Источники новостей сейчас недоступны
          </h3>
          <p className="mx-auto mt-1 max-w-md text-xs text-red-900/80">
            {error}. Мы не подменяем реальные новости вымышленными — вы можете повторить живой запрос или явно открыть сохранённый офлайн-снимок для проверки ранжирования.
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={onRefresh}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#18181B] px-4 text-xs font-semibold text-white hover:bg-zinc-800"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Повторить запрос</span>
            </button>
            <button
              type="button"
              onClick={onLoadSnapshot}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-amber-400 bg-amber-50 px-4 text-xs font-semibold text-amber-950 hover:bg-amber-100"
            >
              <Archive className="h-3.5 w-3.5" />
              <span>Открыть офлайн-снимок для проверки</span>
            </button>
          </div>
        </div>
      )}

      {scoredArticles.length > 0 && (
        <div className="mt-4 space-y-3">
          {scoredArticles.slice(0, visibleCount).map((article) => {
            const currentVote = feedback[article.id]?.vote;
            const shift = transientShifts[article.id];
            const isWhyOpen = expandedWhyId === article.id;

            return (
              <article
                key={article.id}
                className={`rounded-xl border p-4 transition ${
                  currentVote === "down"
                    ? "border-[#E6E1D6] bg-[#F7F5F0]/50 opacity-80"
                    : "border-[#E6E1D6] bg-white hover:border-[#cfc7b8]"
                }`}
              >
                <div className="flex flex-wrap items-center gap-2 text-[11px]">
                  <span className="rounded-md bg-[#F7F5F0] px-2 py-0.5 font-semibold text-[#18181B]">
                    {INTEREST_LABELS[article.category]}
                  </span>
                  <span className="font-medium text-[#64605A]">{article.sourceName}</span>
                  <span className="text-[#d5cec0]">•</span>
                  <span className="text-[#64605A]">
                    {formatRelativeTime(article.publishedAt, referenceNowMs)}
                  </span>

                  <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-orange-50 px-2 py-0.5 font-medium text-[#C2410C]">
                    {article.primaryReason}
                  </span>

                  {shift !== undefined && shift !== 0 && (
                    <span
                      className={`rounded-full px-2 py-0.5 font-bold ${
                        shift > 0
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-red-100 text-red-700"
                      }`}
                    >
                      {shift > 0 ? `↑${shift}` : `↓${Math.abs(shift)}`}
                    </span>
                  )}
                </div>

                <h3 className="mt-2 font-editorial text-base font-bold leading-snug text-[#18181B]">
                  <a
                    href={article.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-baseline gap-1.5 hover:text-[#C2410C] hover:underline"
                  >
                    <span>{article.title}</span>
                    <ExternalLink className="inline h-3.5 w-3.5 shrink-0 translate-y-0.5 opacity-60" />
                  </a>
                </h3>

                {article.summary && (
                  <p className="mt-1.5 text-xs leading-relaxed text-[#64605A]">
                    {article.summary}
                  </p>
                )}

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#F1EDE4] pt-2.5">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onVote(article, "up")}
                      aria-pressed={currentVote === "up"}
                      className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                        currentVote === "up"
                          ? "border-emerald-600 bg-emerald-600 text-white"
                          : "border-[#E6E1D6] bg-white text-[#18181B] hover:border-emerald-500 hover:bg-emerald-50"
                      }`}
                    >
                      <ThumbsUp className="h-3.5 w-3.5" />
                      <span>Интересно</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onVote(article, "down")}
                      aria-pressed={currentVote === "down"}
                      className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                        currentVote === "down"
                          ? "border-red-600 bg-red-600 text-white"
                          : "border-[#E6E1D6] bg-white text-[#18181B] hover:border-red-400 hover:bg-red-50"
                      }`}
                    >
                      <ThumbsDown className="h-3.5 w-3.5" />
                      <span>Не интересно</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setExpandedWhyId(isWhyOpen ? null : article.id)}
                    aria-expanded={isWhyOpen}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#64605A] transition hover:text-[#18181B]"
                  >
                    <span>Почему здесь? (балл {article.totalScore.toFixed(1)})</span>
                    {isWhyOpen ? (
                      <ChevronUp className="h-3.5 w-3.5" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>

                {isWhyOpen && (
                  <div className="mt-2.5 rounded-lg border border-[#E6E1D6] bg-[#F7F5F0]/70 p-3 text-xs">
                    <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#64605A]">
                      <span>Позиция в ленте: #{article.rank}</span>
                      {!ignoreAdaptation && article.adaptationRankDelta !== 0 && (
                        <span
                          className={
                            article.adaptationRankDelta > 0
                              ? "font-semibold text-emerald-700"
                              : "font-semibold text-red-700"
                          }
                        >
                          Сдвиг от адаптации:{" "}
                          {article.adaptationRankDelta > 0
                            ? `выше на ${article.adaptationRankDelta} поз.`
                            : `ниже на ${Math.abs(article.adaptationRankDelta)} поз.`}{" "}
                          (базовая #{article.baseRank})
                        </span>
                      )}
                    </div>
                    {article.factors.length === 0 ? (
                      <p className="text-[#64605A]">
                        Базовая хронологическая выдача (интересы и оценки не заданы).
                      </p>
                    ) : (
                      <ul className="space-y-1">
                        {article.factors.map((f) => (
                          <li
                            key={f.key}
                            className="flex items-baseline justify-between gap-3"
                          >
                            <div>
                              <span className="font-semibold text-[#18181B]">{f.label}</span>
                              <span className="ml-1.5 text-[#64605A]">— {f.detail}</span>
                            </div>
                            <span
                              className={`shrink-0 font-mono font-semibold ${
                                f.delta >= 0 ? "text-emerald-700" : "text-red-700"
                              }`}
                            >
                              {f.delta > 0 ? `+${f.delta.toFixed(2)}` : f.delta.toFixed(2)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </article>
            );
          })}

          {visibleCount < scoredArticles.length && (
            <button
              type="button"
              onClick={() => setVisibleCount((c) => c + 15)}
              className="w-full rounded-xl border border-[#E6E1D6] bg-[#F7F5F0] py-2.5 text-xs font-semibold text-[#18181B] transition hover:bg-white"
            >
              Показать ещё ({scoredArticles.length - visibleCount} осталось)
            </button>
          )}
        </div>
      )}
    </section>
  );
}
