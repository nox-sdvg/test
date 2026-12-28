"use client";

import { useCallback, useEffect, useState } from "react";
import { CalendarHabitsTile } from "@/components/CalendarHabitsTile";
import { EntertainmentTile } from "@/components/EntertainmentTile";
import { HeaderBar } from "@/components/HeaderBar";
import { NewsFeedTile } from "@/components/NewsFeedTile";
import { ProfileTile } from "@/components/ProfileTile";
import type { NewsApiResponse, RawNewsArticle, FeedbackVote } from "@/domain/types";
import { usePortalStore } from "@/store/usePortalStore";

export default function HomePage() {
  const store = usePortalStore();
  const [newsData, setNewsData] = useState<NewsApiResponse | null>(null);
  const [newsLoading, setNewsLoading] = useState(true);
  const [newsError, setNewsError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 2800);
    return () => window.clearTimeout(id);
  }, [toast]);

  const fetchNews = useCallback(async (opts?: { refresh?: boolean; fallback?: boolean }) => {
    setNewsLoading(true);
    setNewsError(null);
    try {
      const query = opts?.fallback
        ? "?fallback=1"
        : opts?.refresh
          ? "?refresh=1"
          : "";
      const res = await fetch(`/api/news${query}`, { cache: "no-store" });
      const data = (await res.json()) as NewsApiResponse;
      if (!res.ok) {
        setNewsData(null);
        setNewsError("Не удалось получить данные ни от одного из RSS-источников");
      } else {
        setNewsData(data);
      }
    } catch {
      setNewsData(null);
      setNewsError("Сетевая ошибка при обращении к серверу новостей");
    } finally {
      setNewsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchNews();
  }, [fetchNews]);

  const handleVote = useCallback(
    (article: RawNewsArticle, vote: FeedbackVote) => {
      const prevVote = store.state.feedback[article.id]?.vote;
      store.voteArticle(article, vote);
      if (prevVote === vote) {
        showToast("Оценка снята — веса адаптации пересчитаны");
      } else {
        showToast(
          vote === "up"
            ? "Отмечено «Интересно» — лента перестроена"
            : "Отмечено «Не интересно» — статья и тема понижены"
        );
      }
    },
    [store, showToast]
  );

  const handleResetAdaptation = useCallback(() => {
    store.resetAdaptation();
    showToast("Параметры адаптации сброшены к начальным значениям");
  }, [store, showToast]);

  if (!store.isHydrated) {
    return (
      <div className="min-h-screen bg-[#F7F5F0]">
        <div className="h-18 border-b border-[#E6E1D6] bg-white" />
        <main className="mx-auto grid max-w-7xl grid-cols-1 gap-5 px-4 py-6 sm:px-6 xl:grid-cols-12">
          <div className="space-y-5 xl:col-span-5">
            <div className="h-56 animate-pulse rounded-2xl border border-[#E6E1D6] bg-white" />
            <div className="h-80 animate-pulse rounded-2xl border border-[#E6E1D6] bg-white" />
          </div>
          <div className="xl:col-span-7">
            <div className="h-[540px] animate-pulse rounded-2xl border border-[#E6E1D6] bg-white" />
          </div>
        </main>
      </div>
    );
  }

  const dayEntertainment = store.state.entertainmentLogs[store.state.selectedDate] ?? {
    diceRolls: [],
  };

  return (
    <div className="min-h-screen bg-[#F7F5F0] pb-12">
      <HeaderBar
        profile={store.state.profile}
        selectedDate={store.state.selectedDate}
        today={store.today}
        storageWarning={store.storageWarning}
        onJumpToday={() => store.setSelectedDate(store.today)}
      />

      <main className="mx-auto grid max-w-7xl grid-cols-1 gap-5 px-4 py-6 sm:px-6 xl:grid-cols-12">

        <div className="space-y-5 xl:col-span-5">
          <ProfileTile
            profile={store.state.profile}
            today={store.today}
            onUpdateProfile={store.updateProfile}
            onToggleInterest={(id) => {
              store.toggleInterest(id);
              showToast("Интересы обновлены — подборка новостей пересчитана");
            }}
          />

          <CalendarHabitsTile
            selectedDate={store.state.selectedDate}
            today={store.today}
            habits={store.state.habits}
            habitLogs={store.state.habitLogs}
            onSelectDate={store.setSelectedDate}
            onAddHabit={(title) => {
              const res = store.addHabit(title);
              if (res.ok) showToast("Привычка добавлена");
              return res;
            }}
            onDeleteHabit={(id) => {
              store.deleteHabit(id);
              showToast("Привычка удалена");
            }}
            onToggleHabit={store.toggleHabit}
          />

          <EntertainmentTile
            selectedDate={store.state.selectedDate}
            birthDate={store.state.profile.birthDate}
            dayEntertainment={dayEntertainment}
            onDrawTarot={store.drawTarot}
            onRollDice={store.rollDice}
          />
        </div>

        <div className="xl:col-span-7">
          <NewsFeedTile
            profile={store.state.profile}
            today={store.today}
            feedback={store.state.feedback}
            adaptationWeights={store.adaptationWeights}
            newsData={newsData}
            loading={newsLoading}
            error={newsError}
            onRefresh={() => fetchNews({ refresh: true })}
            onLoadSnapshot={() => fetchNews({ fallback: true })}
            onVote={handleVote}
            onResetAdaptation={handleResetAdaptation}
          />
        </div>
      </main>

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed right-4 bottom-4 z-50 rounded-xl bg-[#18181B] px-4 py-2.5 text-xs font-medium text-white shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
