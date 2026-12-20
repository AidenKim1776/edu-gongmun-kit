// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Aiden Kim
/**
 * Rule-based extraction of deadlines and tasks from the text of a Korean
 * official document (공문). No network, no model: the same input always
 * gives the same output, and every result carries the sentence it came from.
 */
import { findDates, findTimes, weekdayOf, type DateHit } from "./dates.js";

export const NEEDS_CHECK = "확인 필요";

export type ItemStatus = "ok" | typeof NEEDS_CHECK;

export interface DeadlineItem {
  /** ISO date YYYY-MM-DD, or null when no deadline could be found. */
  date: string | null;
  /** HH:MM, or null when no time was written. */
  time: string | null;
  /** Action words found in the sentence, e.g. ["제출"]. */
  actions: string[];
  /** The sentence the deadline came from, cleaned of markup. */
  evidence: string;
  /** Reasons a person should look again. Empty when nothing is in doubt. */
  flags: string[];
  status: ItemStatus;
}

export interface DocumentInfo {
  title: string | null;
  /** 시행일 (issue date) as YYYY-MM-DD. */
  issuedOn: string | null;
  /** 시행 문서번호, e.g. "학교도서관지원과-1234". */
  docNumber: string | null;
  /** 수신 (addressee) as written. */
  recipient: string | null;
  items: DeadlineItem[];
}

const ACTION_WORDS = [
  "제출", "회신", "신청", "보고", "등록", "입력", "참석", "응답", "탑재",
  "송부", "발송", "작성", "추천", "공모", "접수", "응모", "점검", "통보",
] as const;

const DEADLINE_LABEL = /(기한|마감|제출일|회신일|신청일|마감일|기\s*간)/;
const RANGE_SEP = /\s*[~∼～〜-]\s*/;

/** Remove Markdown markup that kordoc emits, keeping the words. */
export function cleanLine(line: string): string {
  return line
    .normalize("NFKC")
    .replace(/^\s{0,3}#{1,6}\s+/, "")
    .replace(/\*\*|__|`/g, "")
    .replace(/^\s*>\s?/, "")
    .replace(/\|/g, " ")
    .replace(/^\s*[-:| ]+$/, "")
    .replace(/[ \t\u00a0\u3000]+/g, " ")
    .trim();
}

/** Split cleaned lines into sentences. Korean 공문 sentences end in "다." */
export function toSentences(lines: string[]): string[] {
  const out: string[] = [];
  for (const line of lines) {
    if (!line) continue;
    for (const part of line.split(/(?<=다\.)\s+/)) {
      const s = part.trim();
      if (s) out.push(s);
    }
  }
  return out;
}

function headerValue(lines: string[], label: RegExp): string | null {
  for (const line of lines) {
    const m = line.match(label);
    if (m && m[1] && m[1].trim()) return m[1].trim();
  }
  return null;
}

interface IssueInfo {
  docNumber: string | null;
  date: DateHit | null;
}

function findIssue(lines: string[]): IssueInfo {
  for (const line of lines) {
    const m = line.match(/^시\s*행\s+(\S+?-\s*\d+)\s*\(([^)]*)\)/);
    if (m) {
      const date = findDates(m[2]!)[0] ?? null;
      return { docNumber: m[1]!.replace(/\s+/g, ""), date };
    }
  }
  return { docNumber: null, date: null };
}

function actionsIn(sentence: string): string[] {
  return ACTION_WORDS.filter((w) => sentence.includes(w));
}

type Role =
  | { kind: "deadline"; shiftDays: number; flags: string[] }
  | { kind: "range-start" };

// Optional clock time written between a date and its deadline marker.
const TIME_GAP = "(?:\\s*(?:오전|오후)?\\s*\\d{1,2}\\s*(?::\\s*\\d{2}|시(?:\\s*\\d{1,2}\\s*분|\\s*반)?))?";
const AFTER_DEADLINE = new RegExp(`^${TIME_GAP}\\s*(익일|다음\\s*날)?\\s*(전)?\\s*(까지|한(?=\\s|$)|마감)`);

/** Is this date written as the end point of a deadline? */
function deadlineRole(sentence: string, hit: DateHit, next: DateHit | undefined): Role | null {
  const m = sentence.slice(hit.end, hit.end + 30).match(AFTER_DEADLINE);
  if (m) {
    const flags: string[] = [];
    if (m[1]) flags.push(`"${m[1]}" 표현: 적힌 날짜의 다음 날로 계산함`);
    if (m[2]) flags.push(`"전까지" 표현: 적힌 날짜 전날이 마감일 수 있음`);
    return { kind: "deadline", shiftDays: m[1] ? 1 : 0, flags };
  }
  // "A ~ B" range: the end of a 신청/제출 기간 is the deadline.
  if (next && RANGE_SEP.test(sentence.slice(hit.end, next.start)) && sentence.slice(hit.end, next.start).trim().length <= 3) {
    return { kind: "range-start" };
  }
  const before = sentence.slice(Math.max(0, hit.start - 16), hit.start);
  if (DEADLINE_LABEL.test(before)) return { kind: "deadline", shiftDays: 0, flags: [] };
  return null;
}

/** Deadline wording with no date, e.g. "기한 내", "즉시", "조속히". */
const UNDATED_DEADLINE = /(기한\s*내|기간\s*내|즉시|조속히|지체\s*없이|기한\s*엄수)/;

function addDays(iso: string, days: number): string {
  if (!days) return iso;
  const [y, m, d] = iso.split("-").map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

function timeAfter(sentence: string, hit: DateHit): string | null {
  const window = sentence.slice(hit.end, hit.end + 20);
  const t = findTimes(window)[0];
  return t ? t.hhmm : null;
}

/** Extract document fields and deadline items from parsed text or Markdown. */
export function extractFromText(text: string): DocumentInfo {
  const lines = text.split(/\r?\n/).map(cleanLine).filter(Boolean);

  let title = headerValue(lines, /^제\s*목\s*[:：]?\s*(.+)$/);
  if (!title) {
    const h = text.split(/\r?\n/).find((l) => /^\s{0,3}#\s+\S/.test(l));
    title = h ? cleanLine(h) : null;
  }

  let recipient = headerValue(lines, /^수\s*신\s+(?!자\s)(.+)$/);
  if (recipient && /^수신자\s*참조/.test(recipient)) {
    recipient = headerValue(lines, /^수신자\s+(?!참조)(.+)$/) ?? recipient;
  }

  const issue = findIssue(lines);
  const ref = issue.date ? { year: issue.date.year, month: issue.date.month, day: issue.date.day } : null;

  const bodyLines = lines.filter((l) => !/^(시\s*행|접\s*수)\s/.test(l));
  const items: DeadlineItem[] = [];
  const seen = new Set<string>();

  for (const sentence of toSentences(bodyLines)) {
    if (/^(\d+\.\s*)?관\s*련\s*[:：]/.test(sentence)) continue;
    const dates = findDates(sentence, ref);
    let dated = false;
    dates.forEach((hit, i) => {
      const role = deadlineRole(sentence, hit, dates[i + 1]);
      if (!role) return;
      dated = true;
      const target = role.kind === "range-start" ? dates[i + 1]! : hit;
      const flags: string[] = role.kind === "deadline" ? [...role.flags] : [];
      if (target.yearInferred) flags.push("연도 추정(시행일 기준)");
      if (target.weekdayMismatch) {
        flags.push(
          `요일 불일치: 문서 (${target.writtenWeekday}), 달력 (${weekdayOf(target.year, target.month, target.day)})`,
        );
      }
      const date = addDays(target.iso, role.kind === "deadline" ? role.shiftDays : 0);
      if (issue.date && date < issue.date.iso) flags.push("기한이 시행일보다 이름");
      const time = timeAfter(sentence, target);
      const key = `${date}|${time}|${sentence}`;
      if (seen.has(key)) return;
      seen.add(key);
      items.push({
        date,
        time,
        actions: actionsIn(sentence),
        evidence: sentence,
        flags,
        status: flags.length ? NEEDS_CHECK : "ok",
      });
    });
    const undated = sentence.match(UNDATED_DEADLINE);
    if (!dated && undated && actionsIn(sentence).length) {
      items.push({
        date: null,
        time: null,
        actions: actionsIn(sentence),
        evidence: sentence,
        flags: [`날짜 없는 기한 표현: "${undated[1]}"`],
        status: NEEDS_CHECK,
      });
    }
  }

  if (items.length === 0) {
    items.push({
      date: null,
      time: null,
      actions: [],
      evidence: "",
      flags: ["기한을 찾지 못함"],
      status: NEEDS_CHECK,
    });
  }

  return {
    title,
    issuedOn: issue.date?.iso ?? null,
    docNumber: issue.docNumber,
    recipient,
    items,
  };
}
