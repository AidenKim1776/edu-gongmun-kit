import { describe, expect, it } from "vitest";
import { extractFromText, NEEDS_CHECK } from "../src/extract.js";

const ISSUE = "\n시행 가상과-1 (2026. 12. 18.)";
const one = (body: string) => extractFromText(`제목 테스트\n${body}${ISSUE}`).items;

describe("deadline wording variants", () => {
  it("reads '…한' as a deadline", () => {
    expect(one("1. 2027. 1. 15.(금)한 제출하여 주시기 바랍니다.")[0]).toMatchObject({ date: "2027-01-15", status: "ok" });
  });

  it("reads '… 마감' as a deadline", () => {
    expect(one("1. 접수는 2027. 1. 15.(금) 18:00 마감입니다.")[0]).toMatchObject({ date: "2027-01-15", time: "18:00" });
  });

  it("keeps the written date for '전까지' but asks for a check", () => {
    const [item] = one("1. 2027. 1. 15.(금) 전까지 회신하여 주시기 바랍니다.");
    expect(item?.date).toBe("2027-01-15");
    expect(item?.status).toBe(NEEDS_CHECK);
    expect(item?.flags.join()).toContain("전까지");
  });

  it("moves '익일까지' to the next day and says so", () => {
    const [item] = one("1. 행사 종료일인 2027. 1. 15.(금) 익일까지 결과를 보고하여 주시기 바랍니다.");
    expect(item?.date).toBe("2027-01-16");
    expect(item?.flags.join()).toContain("다음 날로 계산함");
  });

  it("does not double-count a range whose end also says 까지", () => {
    const items = one("1. 신청 기간: 2027. 2. 1.(월) ~ 2. 12.(금)까지 신청하여 주시기 바랍니다.");
    expect(items.map((i) => i.date)).toEqual(["2027-02-12"]);
  });

  it("reports undated deadline wording without inventing a date", () => {
    const items = one("1. 붙임 서식을 작성하여 기한 내 제출하여 주시기 바랍니다.");
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ date: null, status: NEEDS_CHECK, actions: ["제출", "작성"] });
    expect(items[0]?.flags).toEqual(['날짜 없는 기한 표현: "기한 내"']);
  });

  it("reads full-width digits and punctuation", () => {
    expect(one("１. ２０２７．１．１５．(금)까지 제출하여 주시기 바랍니다.")[0]?.date).toBe("2027-01-15");
  });

  it("ignores dates that are not deadlines", () => {
    const items = one("1. 2027. 1. 15.(금) 개최된 회의 결과를 붙임과 같이 알려 드립니다.");
    expect(items[0]?.flags).toEqual(["기한을 찾지 못함"]);
  });
});
