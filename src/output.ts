// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Aiden Kim
/**
 * CSV and iCalendar (RFC 5545) writers for extracted deadlines.
 */
import { createHash } from "node:crypto";
import type { DocumentInfo } from "./extract.js";

export interface SourcedDocument extends DocumentInfo {
  /** File name the document was read from (no directory). */
  source: string;
}

const CSV_HEADER = ["파일", "제목", "시행일", "문서번호", "기한", "시각", "할 일", "상태", "확인 사유", "근거 문장"];

function csvCell(value: string | null): string {
  const v = value ?? "";
  return /[",\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}

/**
 * One row per deadline, sorted by date (unknown dates last).
 * Starts with a UTF-8 BOM so that Excel opens Korean text correctly.
 */
export function toCsv(docs: SourcedDocument[]): string {
  const rows = docs.flatMap((d) =>
    d.items.map((it) => ({ d, it })),
  );
  rows.sort((a, b) => {
    const ka = a.it.date ?? "9999";
    const kb = b.it.date ?? "9999";
    return ka === kb ? (a.it.time ?? "99").localeCompare(b.it.time ?? "99") : ka.localeCompare(kb);
  });
  const lines = [CSV_HEADER.join(",")];
  for (const { d, it } of rows) {
    lines.push(
      [
        d.source,
        d.title,
        d.issuedOn,
        d.docNumber,
        it.date,
        it.time,
        it.actions.join(" "),
        it.status,
        it.flags.join("; "),
        it.evidence,
      ]
        .map(csvCell)
        .join(","),
    );
  }
  return "\uFEFF" + lines.join("\r\n") + "\r\n";
}

function icsEscape(s: string): string {
  return s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

/** Fold a content line at 75 octets without splitting a UTF-8 character. */
export function foldLine(line: string): string {
  const out: string[] = [];
  let current = "";
  let bytes = 0;
  for (const ch of line) {
    const n = Buffer.byteLength(ch, "utf8");
    const limit = out.length === 0 ? 75 : 74;
    if (bytes + n > limit) {
      out.push(current);
      current = "";
      bytes = 0;
    }
    current += ch;
    bytes += n;
  }
  out.push(current);
  return out.join("\r\n ");
}

function nextDay(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number) as [number, number, number];
  const dt = new Date(Date.UTC(y, m - 1, d + 1));
  return dt.toISOString().slice(0, 10).replace(/-/g, "");
}

/**
 * Calendar of deadlines. Items with a time become 30-minute events ending at
 * that time in Asia/Seoul; items without a time become all-day events.
 * Items with no date are left out, because a calendar cannot hold them.
 * `stamp` is fixed by the caller so that output is reproducible.
 */
export function toIcs(docs: SourcedDocument[], stamp = "20000101T000000Z"): string {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//edu-gongmun-kit//KO",
    "CALSCALE:GREGORIAN",
    "BEGIN:VTIMEZONE",
    "TZID:Asia/Seoul",
    "BEGIN:STANDARD",
    "DTSTART:19700101T000000",
    "TZOFFSETFROM:+0900",
    "TZOFFSETTO:+0900",
    "TZNAME:KST",
    "END:STANDARD",
    "END:VTIMEZONE",
  ];
  for (const d of docs) {
    for (const it of d.items) {
      if (!it.date) continue;
      const uid = createHash("sha256")
        .update([d.source, d.docNumber, it.date, it.time, it.evidence].join("|"))
        .digest("hex")
        .slice(0, 32);
      const what = it.actions.length ? it.actions.join("·") : "기한";
      const prefix = it.status === "ok" ? "" : `[${it.status}] `;
      const summary = `${prefix}${what}: ${d.title ?? d.source}`;
      const description = [
        it.evidence,
        it.flags.length ? `확인 사유: ${it.flags.join("; ")}` : "",
        d.docNumber ? `문서번호: ${d.docNumber}` : "",
        `파일: ${d.source}`,
      ]
        .filter(Boolean)
        .join("\n");
      lines.push("BEGIN:VEVENT", `UID:${uid}@edu-gongmun-kit`, `DTSTAMP:${stamp}`);
      const ymd = it.date.replace(/-/g, "");
      if (it.time) {
        const [h, m] = it.time.split(":").map(Number) as [number, number];
        const startMin = Math.max(0, h * 60 + m - 30);
        const sh = String(Math.floor(startMin / 60)).padStart(2, "0");
        const sm = String(startMin % 60).padStart(2, "0");
        lines.push(`DTSTART;TZID=Asia/Seoul:${ymd}T${sh}${sm}00`);
        lines.push(`DTEND;TZID=Asia/Seoul:${ymd}T${it.time.replace(":", "")}00`);
      } else {
        lines.push(`DTSTART;VALUE=DATE:${ymd}`, `DTEND;VALUE=DATE:${nextDay(it.date)}`);
      }
      lines.push(`SUMMARY:${icsEscape(summary)}`, `DESCRIPTION:${icsEscape(description)}`, "END:VEVENT");
    }
  }
  lines.push("END:VCALENDAR");
  return lines.map(foldLine).join("\r\n") + "\r\n";
}
