import { parseDateKey } from "./date";
import type { AgeGroupInfo, ZodiacSign } from "./types";

const ZODIAC_SIGNS: Array<ZodiacSign & { start: [number, number]; end: [number, number] }> = [
  { id: "capricorn", name: "Козерог", symbol: "♑", element: "Земля", dateRange: "22 дек — 19 янв", start: [12, 22], end: [1, 19] },
  { id: "aquarius", name: "Водолей", symbol: "♒", element: "Воздух", dateRange: "20 янв — 18 фев", start: [1, 20], end: [2, 18] },
  { id: "pisces", name: "Рыбы", symbol: "♓", element: "Вода", dateRange: "19 фев — 20 мар", start: [2, 19], end: [3, 20] },
  { id: "aries", name: "Овен", symbol: "♈", element: "Огонь", dateRange: "21 мар — 19 апр", start: [3, 21], end: [4, 19] },
  { id: "taurus", name: "Телец", symbol: "♉", element: "Земля", dateRange: "20 апр — 20 май", start: [4, 20], end: [5, 20] },
  { id: "gemini", name: "Близнецы", symbol: "♊", element: "Воздух", dateRange: "21 май — 20 июн", start: [5, 21], end: [6, 20] },
  { id: "cancer", name: "Рак", symbol: "♋", element: "Вода", dateRange: "21 июн — 22 июл", start: [6, 21], end: [7, 22] },
  { id: "leo", name: "Лев", symbol: "♌", element: "Огонь", dateRange: "23 июл — 22 авг", start: [7, 23], end: [8, 22] },
  { id: "virgo", name: "Дева", symbol: "♍", element: "Земля", dateRange: "23 авг — 22 сен", start: [8, 23], end: [9, 22] },
  { id: "libra", name: "Весы", symbol: "♎", element: "Воздух", dateRange: "23 сен — 22 окт", start: [9, 23], end: [10, 22] },
  { id: "scorpio", name: "Скорпион", symbol: "♏", element: "Вода", dateRange: "23 окт — 21 ноя", start: [10, 23], end: [11, 21] },
  { id: "sagittarius", name: "Стрелец", symbol: "♐", element: "Огонь", dateRange: "22 ноя — 21 дек", start: [11, 22], end: [12, 21] },
];

export const AGE_GROUPS: AgeGroupInfo[] = [
  { id: "under25", label: "до 25 лет", boostCategories: ["tech", "culture"] },
  { id: "25to40", label: "25–40 лет", boostCategories: ["tech", "business"] },
  { id: "41to59", label: "41–59 лет", boostCategories: ["business", "science"] },
  { id: "60plus", label: "60+ лет", boostCategories: ["world", "science"] },
];

export function calculateAge(birthDate: string, today: string): number | null {
  const b = parseDateKey(birthDate);
  const t = parseDateKey(today);
  if (!b || !t) return null;
  let age = t.year - b.year;
  const birthdayReached =
    t.month > b.month || (t.month === b.month && t.day >= b.day);
  if (!birthdayReached) age -= 1;
  return age;
}

export function validateBirthDate(
  birthDate: string,
  today: string
): { valid: true; age: number } | { valid: false; error: string } {
  if (!birthDate) {
    return { valid: false, error: "Укажите дату рождения" };
  }
  const parsed = parseDateKey(birthDate);
  if (!parsed) {
    return { valid: false, error: "Некорректная календарная дата (нужен формат ГГГГ-ММ-ДД)" };
  }
  if (birthDate > today) {
    return { valid: false, error: "Дата рождения не может быть в будущем" };
  }
  const age = calculateAge(birthDate, today);
  if (age === null || age < 5) {
    return { valid: false, error: "Минимальный возраст для профиля — 5 лет" };
  }
  if (age > 120) {
    return { valid: false, error: "Проверьте год рождения (возраст больше 120 лет)" };
  }
  return { valid: true, age };
}

export function getZodiacSign(birthDate: string): ZodiacSign | null {
  const p = parseDateKey(birthDate);
  if (!p) return null;
  const md = p.month * 100 + p.day;
  for (const z of ZODIAC_SIGNS) {
    const startMd = z.start[0] * 100 + z.start[1];
    const endMd = z.end[0] * 100 + z.end[1];
    if (startMd <= endMd) {
      if (md >= startMd && md <= endMd) return z;
    } else {

      if (md >= startMd || md <= endMd) return z;
    }
  }
  return null;
}

export function getAgeGroup(age: number): AgeGroupInfo {
  if (age < 25) return AGE_GROUPS[0];
  if (age <= 40) return AGE_GROUPS[1];
  if (age <= 59) return AGE_GROUPS[2];
  return AGE_GROUPS[3];
}

export function formatRuYears(age: number): string {
  const mod100 = age % 100;
  const mod10 = age % 10;
  if (mod100 >= 11 && mod100 <= 14) return `${age} лет`;
  if (mod10 === 1) return `${age} год`;
  if (mod10 >= 2 && mod10 <= 4) return `${age} года`;
  return `${age} лет`;
}
