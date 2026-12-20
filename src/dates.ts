// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Aiden Kim
/**
 * Date and time recognition for Korean official documents (공문).
 *
 * The parser only reports what is written. When a year has to be inferred
 * from the issue date, the result says so, so that callers can mark it
 * for human review instead of presenting it as certain.
 */

export interface DateHit {
  /** ISO date, YYYY-MM-DD. */
  iso: string;
  year: number;
  month: number;
  day: number;
  /** True when the text gave no year and it was taken from a reference date. */
  yearInferred: boolean;
  /** Weekday written in the text (e.g. "금"), if any. */
  writtenWeekday: string | null;
  /** True when the written weekday does not match the calendar. */
  weekdayMismatch: boolean;
  /** Character offsets of the match in the source string. */
  start: number;
  end: number;
  /** The exact source text that matched. */
  raw: string;
}

export interface TimeHit {
  /** 24-hour clock, HH:MM. */
  hhmm: string;
  start: number;
  end: number;
  raw: string;
}

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"] as const;

const WD = "(?:\\s*\\(\\s*([월화수목금토일])(?:요일)?\\s*\\))?";

// 2027. 1. 15.(금) / 2027.1.15 / 2027-01-15 / 2027/1/15
const FULL_DOT = new RegExp(
  `(\\d{4})\\s*[.\\-/]\\s*(\\d{1,2})\\s*[.\\-/]\\s*(\\d{1,2})\\.?${WD}`,
  "g",
);
// 2027년 1월 15일(금)
const FULL_KO = new RegExp(`(\\d{4})\\s*년\\s*(\\d{1,2})\\s*월\\s*(\\d{1,2})\\s*일${WD}`, "g");
// 1월 15일(금)
const SHORT_KO = new RegExp(`(?<!년\\s*)(?<!\\d)(\\d{1,2})\\s*월\\s*(\\d{1,2})\\s*일${WD}`, "g");
// 1. 15.(금) — only accepted with a weekday or directly before 까지, because
// "1. 15." alone is easily confused with list numbering.
const SHORT_DOT = new RegExp(
  `(?<![\\d.])(\\d{1,2})\\s*\\.\\s*(\\d{1,2})\\s*\\.(?:\\s*\\(\\s*([월화수목금토일])(?:요일)?\\s*\\)|(?=\\s*(?:\\d{1,2}\\s*[:시]\\s*\\d{0,2}\\s*분?\\s*)?까지))`,
  "g",
);

export function isValidDate(y: number, m: number, d: number): boolean {
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export function weekdayOf(y: number, m: number, d: number): string {
  return WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()] as string;
}

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

function build(
  y: number,
  m: number,
  d: number,
  wd: string | undefined,
  yearInferred: boolean,
  start: number,
  raw: string,
): DateHit | null {
  if (!isValidDate(y, m, d)) return null;
  const writtenWeekday = wd ?? null;
  return {
    iso: `${y}-${pad(m)}-${pad(d)}`,
    year: y,
    month: m,
    day: d,
    yearInferred,
    writtenWeekday,
    weekdayMismatch: writtenWeekday !== null && writtenWeekday !== weekdayOf(y, m, d),
    start,
    end: start + raw.length,
    raw,
  };
}

/**
 * Infer the year of a month/day written without a year.
 * Documents ask for things after they are issued, so a month/day earlier
 * than the reference date by more than a month is read as next year.
 */
export function inferYear(month: number, day: number, ref: { year: number; month: number; day: number }): number {
  const refOrdinal = ref.month * 31 + ref.day;
  const ordinal = month * 31 + day;
  return ordinal + 31 < refOrdinal ? ref.year + 1 : ref.year;
}

/** Find every date in a string, in order of appearance, without overlaps. */
export function findDates(
  text: string,
  ref?: { year: number; month: number; day: number } | null,
): DateHit[] {
  const hits: DateHit[] = [];
  const taken: Array<[number, number]> = [];
  const free = (s: number, e: number) => taken.every(([a, b]) => e <= a || s >= b);

  const push = (h: DateHit | null) => {
    if (h && free(h.start, h.end)) {
      hits.push(h);
      taken.push([h.start, h.end]);
    }
  };

  for (const m of text.matchAll(FULL_DOT)) {
    push(build(+m[1]!, +m[2]!, +m[3]!, m[4], false, m.index!, m[0]));
  }
  for (const m of text.matchAll(FULL_KO)) {
    push(build(+m[1]!, +m[2]!, +m[3]!, m[4], false, m.index!, m[0]));
  }
  if (ref) {
    for (const m of text.matchAll(SHORT_KO)) {
      const mo = +m[1]!;
      const d = +m[2]!;
      push(build(inferYear(mo, d, ref), mo, d, m[3], true, m.index!, m[0]));
    }
    for (const m of text.matchAll(SHORT_DOT)) {
      const mo = +m[1]!;
      const d = +m[2]!;
      push(build(inferYear(mo, d, ref), mo, d, m[3], true, m.index!, m[0]));
    }
  }
  return hits.sort((a, b) => a.start - b.start);
}

const TIME_COLON = /(?<!\d)([01]?\d|2[0-4])\s*:\s*([0-5]\d)(?!\d)/g;
const TIME_KO = /(오전|오후)?\s*(\d{1,2})\s*시(?:\s*(\d{1,2})\s*분|\s*(반))?/g;

/** Find clock times. 오후 6시 → 18:00, 18:00 → 18:00, 오전 10시 30분 → 10:30. */
export function findTimes(text: string): TimeHit[] {
  const hits: TimeHit[] = [];
  for (const m of text.matchAll(TIME_COLON)) {
    const h = +m[1]!;
    const mi = +m[2]!;
    if (h === 24 && mi !== 0) continue;
    hits.push({ hhmm: `${pad(h === 24 ? 23 : h)}:${pad(h === 24 ? 59 : mi)}`, start: m.index!, end: m.index! + m[0].length, raw: m[0] });
  }
  for (const m of text.matchAll(TIME_KO)) {
    let h = +m[2]!;
    const mi = m[3] ? +m[3] : m[4] ? 30 : 0;
    if (h > 24 || mi > 59) continue;
    if (m[1] === "오후" && h < 12) h += 12;
    if (m[1] === "오전" && h === 12) h = 0;
    const start = m.index! + (m[0].length - m[0].trimStart().length);
    if (hits.some((t) => start < t.end && start + m[0].trim().length > t.start)) continue;
    hits.push({ hhmm: `${pad(h)}:${pad(mi)}`, start, end: start + m[0].trim().length, raw: m[0].trim() });
  }
  return hits.sort((a, b) => a.start - b.start);
}
