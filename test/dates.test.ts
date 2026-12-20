import { describe, expect, it } from "vitest";
import { findDates, findTimes, inferYear } from "../src/dates.js";

const REF = { year: 2026, month: 12, day: 18 };

describe("findDates", () => {
  it.each([
    ["2027. 1. 15.(금)", "2027-01-15"],
    ["2027.1.15.", "2027-01-15"],
    ["2027-01-15", "2027-01-15"],
    ["2027년 1월 15일(금요일)", "2027-01-15"],
  ])("reads %s", (text, iso) => {
    const [hit] = findDates(text);
    expect(hit?.iso).toBe(iso);
    expect(hit?.yearInferred).toBe(false);
  });

  it("rejects impossible dates", () => {
    expect(findDates("2027. 2. 30.")).toEqual([]);
    expect(findDates("2027. 13. 1.")).toEqual([]);
  });

  it("checks the written weekday against the calendar", () => {
    expect(findDates("2027. 1. 15.(금)")[0]?.weekdayMismatch).toBe(false);
    expect(findDates("2027. 1. 15.(목)")[0]?.weekdayMismatch).toBe(true);
  });

  it("reads month/day only with a reference date and marks the year as inferred", () => {
    expect(findDates("1월 29일(금)까지")).toEqual([]);
    const [hit] = findDates("1월 29일(금)까지", REF);
    expect(hit?.iso).toBe("2027-01-29");
    expect(hit?.yearInferred).toBe(true);
  });

  it("does not mistake list numbering for a date", () => {
    expect(findDates("1. 관련 공문 2. 제출 방법", REF)).toEqual([]);
  });

  it("accepts a short dot date before 까지 or with a weekday", () => {
    expect(findDates("2. 12.(금)", REF)[0]?.iso).toBe("2027-02-12");
    expect(findDates("1. 8. 까지", REF)[0]?.iso).toBe("2027-01-08");
  });
});

describe("inferYear", () => {
  it("keeps the year for later dates and rolls over for earlier ones", () => {
    expect(inferYear(12, 30, REF)).toBe(2026);
    expect(inferYear(1, 15, REF)).toBe(2027);
    expect(inferYear(11, 30, REF)).toBe(2026);
  });
});

describe("findTimes", () => {
  it.each([
    ["18:00까지", "18:00"],
    ["오후 6시까지", "18:00"],
    ["오전 10시 30분", "10:30"],
    ["오후 2시 반", "14:30"],
    ["오후 12시", "12:00"],
    ["오전 12시", "00:00"],
  ])("reads %s", (text, hhmm) => {
    expect(findTimes(text)[0]?.hhmm).toBe(hhmm);
  });
});
