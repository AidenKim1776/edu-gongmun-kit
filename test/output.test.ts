import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { extractFromText } from "../src/extract.js";
import { foldLine, toCsv, toIcs, type SourcedDocument } from "../src/output.js";

const load = (name: string): SourcedDocument => ({
  source: name,
  ...extractFromText(readFileSync(join(__dirname, "fixtures", name), "utf8")),
});

const docs = [load("library-programme.txt"), load("submit-request.txt"), load("notice-only.txt")];

describe("toCsv", () => {
  const csv = toCsv(docs);
  const rows = csv.replace(/^\uFEFF/, "").trimEnd().split("\r\n");

  it("starts with a BOM and a Korean header", () => {
    expect(csv.startsWith("\uFEFF파일,제목,시행일")).toBe(true);
  });

  it("sorts by date and puts unknown dates last", () => {
    const dates = rows.slice(1).map((r) => r.split(",")[4]);
    expect(dates).toEqual(["2027-01-15", "2027-01-29", "2027-02-12", ""]);
  });

  it("keeps ten columns per row even when cells contain commas", () => {
    for (const r of rows.slice(1)) {
      expect(r.split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/)).toHaveLength(10);
    }
  });
});

describe("toIcs", () => {
  const ics = toIcs(docs);

  it("is a valid-looking calendar with CRLF lines", () => {
    expect(ics.startsWith("BEGIN:VCALENDAR\r\nVERSION:2.0\r\n")).toBe(true);
    expect(ics.trimEnd().endsWith("END:VCALENDAR")).toBe(true);
    expect(ics.replace(/\r\n/g, "")).not.toContain("\n");
  });

  it("writes one event per dated item and skips undated ones", () => {
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(3);
  });

  it("uses a timed event in Asia/Seoul when a time is known", () => {
    expect(ics).toContain("DTEND;TZID=Asia/Seoul:20270115T180000");
    expect(ics).toContain("DTSTART;TZID=Asia/Seoul:20270115T173000");
  });

  it("uses an all-day event otherwise and marks items to check", () => {
    expect(ics).toContain("DTSTART;VALUE=DATE:20270212");
    expect(ics).toContain("DTEND;VALUE=DATE:20270213");
    expect(ics.replace(/\r\n /g, "")).toContain("SUMMARY:[확인 필요] 신청: 2027년 겨울방학");
  });

  it("is reproducible", () => {
    expect(toIcs(docs)).toBe(ics);
  });

  it("folds long lines at 75 octets without breaking characters", () => {
    for (const line of ics.split("\r\n")) {
      expect(Buffer.byteLength(line, "utf8")).toBeLessThanOrEqual(75);
    }
    const long = "DESCRIPTION:" + "가".repeat(60);
    expect(foldLine(long).replace(/\r\n /g, "")).toBe(long);
  });
});
