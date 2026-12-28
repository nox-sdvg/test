"use client";

import { Calendar, CheckCircle2, Sparkles, AlertTriangle } from "lucide-react";
import { formatRuDate } from "@/domain/date";
import { calculateAge, formatRuYears, getZodiacSign } from "@/domain/profile";
import type { UserProfile } from "@/domain/types";

interface HeaderBarProps {
  profile: UserProfile;
  selectedDate: string;
  today: string;
  storageWarning: string | null;
  onJumpToday: () => void;
}

export function HeaderBar({
  profile,
  selectedDate,
  today,
  storageWarning,
  onJumpToday,
}: HeaderBarProps) {
  const age = profile.birthDate ? calculateAge(profile.birthDate, today) : null;
  const zodiac = profile.birthDate ? getZodiacSign(profile.birthDate) : null;
  const isToday = selectedDate === today;

  return (
    <header className="border-b border-[#E6E1D6] bg-white/90 backdrop-blur-sm">
      <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2.5">
            <h1 className="font-editorial text-2xl font-bold tracking-tight text-[#18181B]">
              Личный вестник
            </h1>
            {profile.name && (
              <span className="rounded-full bg-[#F7F5F0] px-2.5 py-0.5 text-xs font-medium text-[#64605A] border border-[#E6E1D6]">
                {profile.name}
              </span>
            )}
            {zodiac && age !== null && (
              <span className="hidden items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700 sm:inline-flex">
                <Sparkles className="h-3 w-3" />
                {zodiac.symbol} {zodiac.name} · {formatRuYears(age)}
              </span>
            )}
          </div>
          <p className="text-xs text-[#64605A]">
            Персональный календарь, привычки, развлечения и живая лента новостей
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-2 rounded-lg border border-[#E6E1D6] bg-[#F7F5F0] px-3 py-1.5 text-sm font-medium text-[#18181B]">
            <Calendar className="h-4 w-4 text-[#C2410C]" />
            <span>{formatRuDate(selectedDate)}</span>
          </div>
          {!isToday && (
            <button
              type="button"
              onClick={onJumpToday}
              className="rounded-lg border border-[#C2410C]/30 bg-orange-50 px-3 py-1.5 text-xs font-semibold text-[#C2410C] transition hover:bg-orange-100"
            >
              К сегодня
            </button>
          )}
          <span
            className="inline-flex items-center gap-1 text-xs text-emerald-700"
            title="Данные автоматически сохраняются в localStorage браузера"
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Сохранено локально</span>
          </span>
        </div>
      </div>

      {storageWarning && (
        <div className="border-t border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-900">
          <div className="mx-auto flex max-w-7xl items-center gap-2 sm:px-2">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
            <span>{storageWarning}</span>
          </div>
        </div>
      )}
    </header>
  );
}
