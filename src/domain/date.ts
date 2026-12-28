export interface DateParts {
  year: number;
  month: number;
  day: number;
}

const DATE_KEY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

const RU_MONTHS_GENITIVE = [
  "января", "февраля", "марта", "апреля", "мая", "июня",
  "июля", "августа", "сентября", "октября", "ноября", "декабря",
];

const RU_MONTHS_NOMINATIVE = [
  "Январь", "Февраль", "Март", "Апрель", "Май", "Июнь",
  "Июль", "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь",
];

const RU_WEEKDAYS = ["Вс", "Пн", "Вт", "Ср", "Чт", "Пт", "Сб"];

export function pad2(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

export function toLocalDateKey(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function daysInMonth(year: number, month: number): number {
  if (month === 2) return isLeapYear(year) ? 29 : 28;
  if ([4, 6, 9, 11].includes(month)) return 30;
  return 31;
}

export function parseDateKey(key: string): DateParts | null {
  const match = DATE_KEY_RE.exec(key);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12) return null;
  if (day < 1 || day > daysInMonth(year, month)) return null;
  return { year, month, day };
}

export function isValidDateKey(key: string): boolean {
  return parseDateKey(key) !== null;
}

export function formatDateParts(p: DateParts): string {
  return `${p.year}-${pad2(p.month)}-${pad2(p.day)}`;
}

export function shiftDateKey(key: string, deltaDays: number): string {
  const p = parseDateKey(key);
  if (!p) return key;
  const d = new Date(p.year, p.month - 1, p.day + deltaDays);
  return toLocalDateKey(d);
}

export function getMonthGrid(year: number, month: number): Array<string | null> {
  const firstDow = new Date(year, month - 1, 1).getDay();
  const leadingNulls = (firstDow + 6) % 7;
  const totalDays = daysInMonth(year, month);
  const cells: Array<string | null> = [];
  for (let i = 0; i < leadingNulls; i++) cells.push(null);
  for (let day = 1; day <= totalDays; day++) {
    cells.push(`${year}-${pad2(month)}-${pad2(day)}`);
  }
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

export function formatRuDate(key: string): string {
  const p = parseDateKey(key);
  if (!p) return key;
  const dow = RU_WEEKDAYS[new Date(p.year, p.month - 1, p.day).getDay()];
  return `${dow}, ${p.day} ${RU_MONTHS_GENITIVE[p.month - 1]} ${p.year}`;
}

export function formatMonthTitle(year: number, month: number): string {
  return `${RU_MONTHS_NOMINATIVE[month - 1]} ${year}`;
}
