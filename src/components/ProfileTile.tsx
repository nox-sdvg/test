"use client";

import { useEffect, useState } from "react";
import { User, Sparkles, AlertCircle, Check } from "lucide-react";
import { INTERESTS } from "@/data/catalog";
import {
  calculateAge,
  formatRuYears,
  getAgeGroup,
  getZodiacSign,
  validateBirthDate,
} from "@/domain/profile";
import type { InterestId, UserProfile } from "@/domain/types";

interface ProfileTileProps {
  profile: UserProfile;
  today: string;
  onUpdateProfile: (patch: Partial<UserProfile>) => void;
  onToggleInterest: (id: InterestId) => void;
}

export function ProfileTile({
  profile,
  today,
  onUpdateProfile,
  onToggleInterest,
}: ProfileTileProps) {
  const [dateInput, setDateInput] = useState(profile.birthDate);
  const [dateError, setDateError] = useState<string | null>(null);

  useEffect(() => {
    setDateInput(profile.birthDate);
  }, [profile.birthDate]);

  const handleDateChange = (value: string) => {
    setDateInput(value);
    if (!value) {
      setDateError(null);
      onUpdateProfile({ birthDate: "" });
      return;
    }
    const check = validateBirthDate(value, today);
    if (!check.valid) {
      setDateError(check.error);
      return;
    }
    setDateError(null);
    onUpdateProfile({ birthDate: value });
  };

  const age = profile.birthDate ? calculateAge(profile.birthDate, today) : null;
  const zodiac = profile.birthDate ? getZodiacSign(profile.birthDate) : null;
  const ageGroup = age !== null && age >= 5 && age <= 120 ? getAgeGroup(age) : null;

  return (
    <section className="rounded-2xl border border-[#E6E1D6] bg-white p-5 shadow-xs">
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#F7F5F0] text-[#18181B]">
            <User className="h-4 w-4" />
          </div>
          <div>
            <h2 className="font-editorial text-lg font-bold text-[#18181B]">Профиль и интересы</h2>
            <p className="text-xs text-[#64605A]">Влияет на знак зодиака, гороскоп и подборку новостей</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1">
          <span className="text-xs font-medium text-[#64605A]">Имя</span>
          <input
            type="text"
            maxLength={60}
            value={profile.name}
            onChange={(e) => onUpdateProfile({ name: e.target.value })}
            placeholder="Например, Алексей"
            className="h-10 rounded-lg border border-[#E6E1D6] bg-[#F7F5F0]/60 px-3 text-sm text-[#18181B] outline-none transition focus:border-[#18181B] focus:bg-white"
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-xs font-medium text-[#64605A]">Дата рождения</span>
          <input
            type="date"
            value={dateInput}
            max={today || undefined}
            onChange={(e) => handleDateChange(e.target.value)}
            aria-invalid={Boolean(dateError)}
            className={`h-10 rounded-lg border px-3 text-sm text-[#18181B] outline-none transition ${
              dateError
                ? "border-red-400 bg-red-50/50 focus:border-red-600"
                : "border-[#E6E1D6] bg-[#F7F5F0]/60 focus:border-[#18181B] focus:bg-white"
            }`}
          />
        </label>
      </div>

      {dateError && (
        <div
          role="alert"
          className="mt-2 flex items-center gap-1.5 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700"
        >
          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          <span>{dateError}</span>
        </div>
      )}

      {zodiac && age !== null && ageGroup ? (
        <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-[#E6E1D6] bg-[#F7F5F0] px-3.5 py-2.5 text-xs">
          <span className="font-semibold text-[#18181B]">{formatRuYears(age)}</span>
          <span className="text-[#E6E1D6]">•</span>
          <span className="inline-flex items-center gap-1 font-semibold text-indigo-700">
            <Sparkles className="h-3.5 w-3.5" />
            {zodiac.symbol} {zodiac.name} ({zodiac.element})
          </span>
          <span className="text-[#64605A]">{zodiac.dateRange}</span>
          <span className="ml-auto text-[11px] text-[#64605A]">
            Контекст ленты: группа {ageGroup.label} (+0.4)
          </span>
        </div>
      ) : (
        <p className="mt-3 rounded-xl border border-dashed border-[#E6E1D6] px-3.5 py-2 text-xs text-[#64605A]">
          Укажите дату рождения, чтобы рассчитать возраст, знак зодиака, гороскоп и возрастной контекст новостей.
        </p>
      )}

      <div className="mt-4">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-[#64605A]">
            Интересы для новостей ({profile.interests.length})
          </span>
          {profile.interests.length === 0 && (
            <span className="text-[11px] text-[#C2410C]">Выберите хотя бы один</span>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {INTERESTS.map((item) => {
            const active = profile.interests.includes(item.id);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onToggleInterest(item.id)}
                aria-pressed={active}
                title={item.shortDesc}
                className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                  active
                    ? "border-[#C2410C] bg-[#C2410C] text-white shadow-xs"
                    : "border-[#E6E1D6] bg-white text-[#18181B] hover:border-[#C2410C]/50 hover:bg-orange-50/40"
                }`}
              >
                {active && <Check className="h-3.5 w-3.5" />}
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
