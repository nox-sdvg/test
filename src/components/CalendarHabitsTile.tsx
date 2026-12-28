"use client";

import { useEffect, useState } from "react";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Flame,
  Plus,
  Trash2,
  Check,
  Lock,
} from "lucide-react";
import {
  formatMonthTitle,
  formatRuDate,
  getMonthGrid,
  parseDateKey,
} from "@/domain/date";
import {
  calculateHabitStreak,
  getDayCompletionStats,
  getRolling7DayProgress,
} from "@/domain/habits";
import type { Habit } from "@/domain/types";

interface CalendarHabitsTileProps {
  selectedDate: string;
  today: string;
  habits: Habit[];
  habitLogs: Record<string, string[]>;
  onSelectDate: (dateKey: string) => void;
  onAddHabit: (title: string) => { ok: true } | { ok: false; error: string };
  onDeleteHabit: (id: string) => void;
  onToggleHabit: (id: string) => { ok: true } | { ok: false; error: string };
}

const WEEKDAYS = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];

export function CalendarHabitsTile({
  selectedDate,
  today,
  habits,
  habitLogs,
  onSelectDate,
  onAddHabit,
  onDeleteHabit,
  onToggleHabit,
}: CalendarHabitsTileProps) {
  const parsed = parseDateKey(selectedDate) ?? parseDateKey(today) ?? { year: 2026, month: 12, day: 1 };
  const [viewYear, setViewYear] = useState(parsed.year);
  const [viewMonth, setViewMonth] = useState(parsed.month);
  const [newTitle, setNewTitle] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    const p = parseDateKey(selectedDate);
    if (p) {
      setViewYear(p.year);
      setViewMonth(p.month);
    }
  }, [selectedDate]);

  const cells = getMonthGrid(viewYear, viewMonth);
  const isFutureDay = selectedDate > today;
  const selectedDoneSet = new Set(habitLogs[selectedDate] ?? []);
  const dayStats = getDayCompletionStats(habits, habitLogs, selectedDate);
  const weekStats = getRolling7DayProgress(habits, habitLogs, today);

  const shiftMonth = (delta: number) => {
    let m = viewMonth + delta;
    let y = viewYear;
    if (m < 1) {
      m = 12;
      y -= 1;
    } else if (m > 12) {
      m = 1;
      y += 1;
    }
    setViewYear(y);
    setViewMonth(m);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = onAddHabit(newTitle);
    if (!res.ok) {
      setFormError(res.error);
      return;
    }
    setFormError(null);
    setNewTitle("");
  };

  return (
    <section className="rounded-2xl border border-[#E6E1D6] bg-white p-5 shadow-xs">
      <div className="mb-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
            <CalendarDays className="h-4 w-4" />
          </div>
          <div>
            <h2 className="font-editorial text-lg font-bold text-[#18181B]">Календарь и привычки</h2>
            <p className="text-xs text-[#64605A]">Отметки привязаны к выбранному дню</p>
          </div>
        </div>
        {habits.length > 0 && (
          <div
            className="rounded-lg bg-emerald-50 px-2.5 py-1 text-right"
            title="Выполнение за последние 7 дней"
          >
            <div className="text-xs font-bold text-emerald-800">{weekStats.percent}%</div>
            <div className="text-[10px] text-emerald-700">за 7 дней</div>
          </div>
        )}
      </div>

      <div className="rounded-xl border border-[#E6E1D6] bg-[#F7F5F0]/50 p-3">
        <div className="mb-2 flex items-center justify-between">
          <button
            type="button"
            onClick={() => shiftMonth(-1)}
            aria-label="Предыдущий месяц"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#64605A] transition hover:bg-white hover:text-[#18181B]"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="text-sm font-semibold text-[#18181B]">
            {formatMonthTitle(viewYear, viewMonth)}
          </span>
          <button
            type="button"
            onClick={() => shiftMonth(1)}
            aria-label="Следующий месяц"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#64605A] transition hover:bg-white hover:text-[#18181B]"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-medium text-[#64605A]">
          {WEEKDAYS.map((w) => (
            <div key={w} className="py-1">
              {w}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1">
          {cells.map((dateKey, idx) => {
            if (!dateKey) {
              return <div key={`pad-${idx}`} className="h-9" />;
            }
            const dayNum = Number(dateKey.slice(8, 10));
            const isSelected = dateKey === selectedDate;
            const isToday = dateKey === today;
            const stats = getDayCompletionStats(habits, habitLogs, dateKey);

            return (
              <button
                key={dateKey}
                type="button"
                onClick={() => onSelectDate(dateKey)}
                aria-pressed={isSelected}
                aria-label={formatRuDate(dateKey)}
                className={`relative flex h-9 flex-col items-center justify-center rounded-lg text-xs font-medium transition ${
                  isSelected
                    ? "bg-[#18181B] text-white shadow-xs"
                    : isToday
                      ? "border border-emerald-600 bg-emerald-50/70 text-emerald-900 hover:bg-emerald-100/70"
                      : "text-[#18181B] hover:bg-white"
                }`}
              >
                <span>{dayNum}</span>
                {stats.completed > 0 && (
                  <span
                    className={`mt-0.5 h-1.5 w-1.5 rounded-full ${
                      stats.ratio >= 1
                        ? isSelected
                          ? "bg-emerald-400"
                          : "bg-emerald-600"
                        : isSelected
                          ? "bg-amber-300"
                          : "bg-amber-500"
                    }`}
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between text-xs">
        <span className="font-semibold text-[#18181B]">{formatRuDate(selectedDate)}</span>
        <span className="text-[#64605A]">
          Выполнено: {dayStats.completed} из {dayStats.total}
        </span>
      </div>

      {isFutureDay && habits.length > 0 && (
        <div className="mt-2 flex items-center gap-1.5 rounded-lg bg-[#F7F5F0] px-3 py-2 text-xs text-[#64605A]">
          <Lock className="h-3.5 w-3.5 shrink-0" />
          <span>Отмечать можно только сегодняшний и прошедшие дни.</span>
        </div>
      )}

      <div className="mt-3 space-y-2">
        {habits.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#E6E1D6] px-4 py-5 text-center">
            <p className="text-sm font-medium text-[#18181B]">Привычек пока нет</p>
            <p className="mt-1 text-xs text-[#64605A]">
              Добавьте первую привычку ниже — её выполнение сохранится по дням календаря.
            </p>
          </div>
        ) : (
          habits.map((habit) => {
            const checked = selectedDoneSet.has(habit.id);
            const streak = calculateHabitStreak(habit.id, habitLogs, today);
            return (
              <div
                key={habit.id}
                className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 transition ${
                  checked
                    ? "border-emerald-200 bg-emerald-50/60"
                    : "border-[#E6E1D6] bg-white hover:border-[#d5cec0]"
                }`}
              >
                <button
                  type="button"
                  disabled={isFutureDay}
                  onClick={() => onToggleHabit(habit.id)}
                  className="flex min-h-[32px] flex-1 items-center gap-2.5 text-left disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition ${
                      checked
                        ? "border-emerald-600 bg-emerald-600 text-white"
                        : "border-[#c7bfb0] bg-white"
                    }`}
                  >
                    {checked && <Check className="h-3.5 w-3.5" />}
                  </span>
                  <span
                    className={`text-sm ${
                      checked ? "text-emerald-950 line-through decoration-emerald-600/50" : "text-[#18181B]"
                    }`}
                  >
                    {habit.title}
                  </span>
                </button>

                <div className="flex items-center gap-2">
                  {streak > 0 && (
                    <span
                      className="inline-flex items-center gap-0.5 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800"
                      title="Текущая серия дней подряд"
                    >
                      <Flame className="h-3 w-3 text-amber-600" />
                      {streak}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => onDeleteHabit(habit.id)}
                    aria-label={`Удалить привычку ${habit.title}`}
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-[#64605A] transition hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      <form onSubmit={handleSubmit} className="mt-4 flex gap-2">
        <input
          type="text"
          maxLength={60}
          value={newTitle}
          onChange={(e) => {
            setNewTitle(e.target.value);
            if (formError) setFormError(null);
          }}
          placeholder="Новая привычка (например, 20 мин чтения)"
          className="h-10 flex-1 rounded-lg border border-[#E6E1D6] bg-[#F7F5F0]/60 px-3 text-sm text-[#18181B] outline-none transition focus:border-emerald-700 focus:bg-white"
        />
        <button
          type="submit"
          className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 text-xs font-semibold text-white transition hover:bg-emerald-800"
        >
          <Plus className="h-4 w-4" />
          <span>Добавить</span>
        </button>
      </form>
      {formError && (
        <p role="alert" className="mt-1.5 text-xs text-red-600">
          {formError}
        </p>
      )}
    </section>
  );
}
