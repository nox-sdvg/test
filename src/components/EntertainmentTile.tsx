"use client";

import { useState } from "react";
import { Dices, RefreshCw, Sparkles, Stars } from "lucide-react";
import {
  getDailyAffirmation,
  getDailyHoroscope,
  getDiceTip,
  getTarotCardById,
} from "@/domain/entertainment";
import { formatRuDate } from "@/domain/date";
import { getZodiacSign } from "@/domain/profile";
import type { DayEntertainment } from "@/domain/types";

interface EntertainmentTileProps {
  selectedDate: string;
  birthDate: string;
  dayEntertainment: DayEntertainment;
  onDrawTarot: () => void;
  onRollDice: () => void;
}

const DICE_FACES: Record<number, string> = {
  1: "⚀",
  2: "⚁",
  3: "⚂",
  4: "⚃",
  5: "⚄",
  6: "⚅",
};

export function EntertainmentTile({
  selectedDate,
  birthDate,
  dayEntertainment,
  onDrawTarot,
  onRollDice,
}: EntertainmentTileProps) {
  const [rolling, setRolling] = useState(false);

  const zodiac = birthDate ? getZodiacSign(birthDate) : null;
  const affirmation = getDailyAffirmation(selectedDate, zodiac?.id ?? null);
  const horoscope = zodiac ? getDailyHoroscope(selectedDate, zodiac.id) : null;

  const tarotDraw = dayEntertainment.tarot;
  const tarotCard = tarotDraw ? getTarotCardById(tarotDraw.cardId) : undefined;
  const latestRoll = dayEntertainment.diceRolls[0];

  const handleDiceClick = () => {
    setRolling(true);
    onRollDice();
    window.setTimeout(() => setRolling(false), 420);
  };

  return (
    <section className="rounded-2xl border border-indigo-200/80 bg-white p-5 shadow-xs">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-700">
            <Stars className="h-4 w-4" />
          </div>
          <div>
            <h2 className="font-editorial text-lg font-bold text-[#18181B]">
              Настрой дня и развлечения
            </h2>
            <p className="text-xs text-[#64605A]">Для даты: {formatRuDate(selectedDate)}</p>
          </div>
        </div>
        <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-700">
          Развлечение · не прогноз
        </span>
      </div>

      <div className="space-y-3 rounded-xl border border-[#E6E1D6] bg-[#F7F5F0]/70 p-3.5">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-wider text-indigo-700">
            Установка дня
          </div>
          <p className="mt-1 font-editorial text-sm italic text-[#18181B]">«{affirmation}»</p>
        </div>

        <div className="border-t border-[#E6E1D6] pt-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-indigo-700">
              Гороскоп
            </span>
            {zodiac && horoscope && (
              <span className="text-xs font-medium text-[#64605A]">
                {zodiac.symbol} {zodiac.name} · Фокус: {horoscope.focus}
              </span>
            )}
          </div>
          {horoscope ? (
            <p className="mt-1 text-xs leading-relaxed text-[#18181B]">{horoscope.text}</p>
          ) : (
            <p className="mt-1 text-xs text-[#64605A]">
              Укажите дату рождения в блоке «Профиль», чтобы открыть развлекательный гороскоп по знаку зодиака.
            </p>
          )}
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">

        <div className="flex flex-col justify-between rounded-xl border border-[#E6E1D6] bg-white p-3.5">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-semibold text-[#18181B]">Карта Таро</span>
            {tarotDraw && (
              <span className="text-[11px] text-[#64605A]">
                {tarotDraw.drawCount === 1
                  ? "Карта дня"
                  : `Попытка №${tarotDraw.drawCount}`}
              </span>
            )}
          </div>

          <div className="tarot-perspective">
            <div className={`tarot-inner ${tarotCard ? "is-flipped" : ""}`}>

              <div className="tarot-face flex flex-col items-center justify-center rounded-xl border border-indigo-200 bg-gradient-to-br from-indigo-950 via-indigo-900 to-slate-900 p-4 text-center text-indigo-100">
                <Sparkles className="mb-2 h-6 w-6 text-amber-300" />
                <div className="font-editorial text-sm font-semibold">Колода Старших Арканов</div>
                <p className="mt-1 text-[11px] text-indigo-200/80">
                  Нажмите кнопку ниже, чтобы вытянуть карту для выбранного дня
                </p>
              </div>

              <div className="tarot-face tarot-front flex flex-col justify-between rounded-xl border border-indigo-200 bg-indigo-50/60 p-3.5">
                {tarotCard && tarotDraw && (
                  <>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-700">
                          Аркан {tarotCard.numeral}
                        </span>
                        <h3 className="font-editorial text-base font-bold text-[#18181B]">
                          {tarotCard.name}
                        </h3>
                      </div>
                      <span
                        className={`text-xl text-indigo-700 ${
                          tarotDraw.isReversed ? "inline-block rotate-180" : ""
                        }`}
                        title={tarotDraw.isReversed ? "Перевёрнутое положение" : "Прямое положение"}
                      >
                        {tarotCard.symbol}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] font-medium text-indigo-800">
                      {tarotDraw.isReversed ? "Перевёрнутое положение" : "Прямое положение"}
                    </p>
                    <p className="mt-1 text-xs leading-snug text-[#18181B]">
                      {tarotDraw.isReversed ? tarotCard.reversed : tarotCard.upright}
                    </p>
                  </>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onDrawTarot}
            className="mt-3 inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-lg bg-indigo-700 px-3 text-xs font-semibold text-white transition hover:bg-indigo-800"
          >
            {tarotCard ? <RefreshCw className="h-3.5 w-3.5" /> : <Sparkles className="h-3.5 w-3.5" />}
            <span>{tarotCard ? "Перетянуть карту" : "Вытянуть карту"}</span>
          </button>
          <p className="mt-1.5 text-[10px] leading-tight text-[#64605A]">
            Правило: 1-я карта фиксируется за выбранным днём; перетягивание гарантированно выдаёт новую карту со счётчиком попыток.
          </p>
        </div>

        <div className="flex flex-col justify-between rounded-xl border border-[#E6E1D6] bg-white p-3.5">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-semibold text-[#18181B]">Виртуальный кубик D6</span>
            {dayEntertainment.diceRolls.length > 0 && (
              <span className="text-[11px] text-[#64605A]">
                Бросков: {dayEntertainment.diceRolls.length}
              </span>
            )}
          </div>

          <div className="flex min-h-[184px] flex-col items-center justify-center rounded-xl border border-[#E6E1D6] bg-[#F7F5F0]/60 p-4 text-center">
            {latestRoll ? (
              <>
                <div
                  className={`text-6xl leading-none text-[#18181B] select-none ${
                    rolling ? "animate-dice" : ""
                  }`}
                  aria-live="polite"
                >
                  {DICE_FACES[latestRoll.value]}
                </div>
                <div className="mt-1 text-xs font-bold text-indigo-700">
                  Выпало: {latestRoll.value}
                </div>
                <p className="mt-1.5 text-xs leading-snug text-[#18181B]">
                  {getDiceTip(latestRoll.value)}
                </p>
                {dayEntertainment.diceRolls.length > 1 && (
                  <div className="mt-2.5 flex items-center gap-1.5 text-[11px] text-[#64605A]">
                    <span>История:</span>
                    {dayEntertainment.diceRolls.map((r, i) => (
                      <span
                        key={`${r.rolledAt}-${i}`}
                        className={`rounded px-1.5 py-0.5 font-mono text-[11px] ${
                          i === 0
                            ? "bg-indigo-100 font-bold text-indigo-800"
                            : "bg-white text-[#64605A] border border-[#E6E1D6]"
                        }`}
                      >
                        {r.value}
                      </span>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <>
                <Dices className="mb-2 h-8 w-8 text-[#64605A]" />
                <div className="text-sm font-medium text-[#18181B]">Кубик ещё не брошен</div>
                <p className="mt-1 text-xs text-[#64605A]">
                  Нажмите кнопку, чтобы получить случайное число от 1 до 6 и мини-идею для дня
                </p>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={handleDiceClick}
            className="mt-3 inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-lg border border-[#18181B] bg-[#18181B] px-3 text-xs font-semibold text-white transition hover:bg-zinc-800"
          >
            <Dices className="h-3.5 w-3.5" />
            <span>{latestRoll ? "Бросить ещё раз" : "Бросить кубик"}</span>
          </button>
          <p className="mt-1.5 text-[10px] leading-tight text-[#64605A]">
            Правило: бросать можно свободно; за выбранным днём сохраняются до 5 последних бросков.
          </p>
        </div>
      </div>
    </section>
  );
}
