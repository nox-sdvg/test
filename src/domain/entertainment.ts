import {
  DAILY_AFFIRMATIONS,
  DICE_TIPS,
  HOROSCOPE_TEMPLATES,
  TAROT_DECK,
  type TarotCard,
} from "@/data/catalog";
import type { DiceRoll, TarotDraw, ZodiacId } from "./types";

export function fnv1a32(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export function getDailyAffirmation(
  selectedDate: string,
  zodiacId: ZodiacId | null
): string {
  const key = `${zodiacId ?? "none"}:${selectedDate}:affirmation`;
  const idx = fnv1a32(key) % DAILY_AFFIRMATIONS.length;
  return DAILY_AFFIRMATIONS[idx];
}

export function getDailyHoroscope(
  selectedDate: string,
  zodiacId: ZodiacId
): { focus: string; text: string } {
  const pool = HOROSCOPE_TEMPLATES[zodiacId];
  const idx = fnv1a32(`${zodiacId}:${selectedDate}:horoscope`) % pool.length;
  return pool[idx];
}

export function getTarotCardById(cardId: string): TarotCard | undefined {
  return TAROT_DECK.find((c) => c.id === cardId);
}

export function createTarotDraw(
  prev: TarotDraw | undefined,
  nowIso: string,
  randomFn: () => number = Math.random
): TarotDraw {
  const candidates = prev
    ? TAROT_DECK.filter((c) => c.id !== prev.cardId)
    : TAROT_DECK;
  const picked = candidates[Math.floor(randomFn() * candidates.length) % candidates.length];
  const isReversed = randomFn() < 0.35;
  return {
    cardId: picked.id,
    isReversed,
    drawCount: prev ? prev.drawCount + 1 : 1,
    drawnAt: nowIso,
  };
}

export function appendDiceRoll(
  prevRolls: DiceRoll[],
  nowIso: string,
  randomFn: () => number = Math.random
): { roll: DiceRoll; diceRolls: DiceRoll[] } {
  const value = (Math.floor(randomFn() * 6) + 1) as DiceRoll["value"];
  const roll: DiceRoll = { value, rolledAt: nowIso };
  return {
    roll,
    diceRolls: [roll, ...prevRolls].slice(0, 5),
  };
}

export function getDiceTip(value: DiceRoll["value"]): string {
  return DICE_TIPS[value];
}
