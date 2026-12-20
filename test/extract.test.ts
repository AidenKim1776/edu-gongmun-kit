import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { extractFromText, NEEDS_CHECK } from "../src/extract.js";

const fixture = (name: string) => readFileSync(join(__dirname, "fixtures", name), "utf8");

describe("extractFromText — synthetic 공문", () => {
  it("reads header fields and a dated deadline with a time", () => {
    const doc = extractFromText(fixture("submit-request.txt"));
    expect(doc.title).toBe("2027학년도 독서교육 운영 계획 제출 요청");
    expect(doc.issuedOn).toBe("2026-12-18");
    expect(doc.docNumber).toBe("학교도서관지원과-5678");
    expect(doc.recipient).toBe("가상초등학교장, 가상중학교장, 가상시립도서관장");
    expect(doc.items).toHaveLength(1);
    const [item] = doc.items;
    expect(item).toMatchObject({ date: "2027-01-15", time: "18:00", status: "ok", flags: [] });
    expect(item?.actions).toContain("제출");
    expect(item?.evidence).toContain("2027. 1. 15.(금) 18:00까지 제출");
  });

  it("ignores dates in 관련 references and the 시행 line", () => {
    const doc = extractFromText(fixture("submit-request.txt"));
    expect(doc.items.map((i) => i.date)).not.toContain("2026-12-10");
    expect(doc.items.map((i) => i.date)).not.toContain("2026-12-18");
  });

  it("takes the end of a period and flags inferred years", () => {
    const doc = extractFromText(fixture("library-programme.txt"));
    const dates = doc.items.map((i) => i.date).sort();
    expect(dates).toEqual(["2027-01-29", "2027-02-12"]);
    for (const item of doc.items) {
      expect(item.status).toBe(NEEDS_CHECK);
      expect(item.flags).toContain("연도 추정(시행일 기준)");
    }
    const reply = doc.items.find((i) => i.date === "2027-01-29");
    expect(reply?.actions).toContain("회신");
  });

  it("flags a weekday that does not match the calendar", () => {
    const doc = extractFromText(fixture("weekday-mismatch.txt"));
    const [item] = doc.items;
    expect(item?.date).toBe("2027-03-05");
    expect(item?.time).toBe("17:00");
    expect(item?.status).toBe(NEEDS_CHECK);
    expect(item?.flags.join()).toContain("요일 불일치: 문서 (목), 달력 (금)");
  });

  it("never invents a deadline", () => {
    const doc = extractFromText(fixture("notice-only.txt"));
    expect(doc.items).toEqual([
      { date: null, time: null, actions: [], evidence: "", flags: ["기한을 찾지 못함"], status: NEEDS_CHECK },
    ]);
  });

  it("reads deadlines inside Markdown tables from kordoc", () => {
    const md = "| 구분 | 내용 |\n| --- | --- |\n| 제출 기한 | 2027. 1. 22.(금) |\n";
    const doc = extractFromText(md);
    expect(doc.items[0]).toMatchObject({ date: "2027-01-22", status: "ok" });
  });

  it("flags a deadline earlier than the issue date", () => {
    const text = "제목 테스트\n1. 2026. 12. 1.(화)까지 제출하여 주시기 바랍니다.\n시행 가상과-1 (2026. 12. 18.)";
    const doc = extractFromText(text);
    expect(doc.items[0]?.flags).toContain("기한이 시행일보다 이름");
  });
});
